"""In-memory stand-ins for the database and the models, implementing the production protocols."""

import hashlib
import math
import re
from collections import deque
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID, uuid4

from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage, BaseMessage
from pydantic import BaseModel

from coach.domain import (
    Evaluation,
    NewAttempt,
    PracticeRound,
    Profile,
    RoundMomentTakenError,
    Scenario,
    Usage,
)
from coach.embeddings import EMBEDDING_DIMENSIONS, Vector
from coach.grading import FollowUpSet, GradeReport
from coach.llm import Completion, ModelRole
from coach.memory import PastAttempt


def text_attempt(user_id: UUID, scenario_id: UUID, answer: str = "An answer.") -> NewAttempt:
    return NewAttempt(
        user_id=user_id,
        scenario_id=scenario_id,
        parent_attempt_id=None,
        mode="text",
        prompt="The question.",
        answer=answer,
    )


@dataclass
class StoredAttempt:
    attempt: NewAttempt
    status: str = "pending"
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeRepository:
    scenarios: dict[UUID, Scenario] = field(default_factory=dict)
    profiles: dict[UUID, Profile] = field(default_factory=dict)
    attempts: dict[UUID, StoredAttempt] = field(default_factory=dict)
    evaluations: dict[UUID, Evaluation] = field(default_factory=dict)
    past_attempts: list[PastAttempt] = field(default_factory=list)
    retrieval_failure: Exception | None = None
    transcriptions: list[UUID] = field(default_factory=list)
    limit_resets_at: datetime = datetime(2030, 1, 1, tzinfo=UTC)
    # Round id to (owner, scenario ids, completed_at).
    rounds: dict[UUID, tuple[UUID, list[UUID], datetime | None]] = field(default_factory=dict)
    abandoned_rounds: set[UUID] = field(default_factory=set)
    pending_timeout: timedelta = timedelta(minutes=15)

    async def render_scenario_text(
        self, template: str, product_name: str | None, product_summary: str | None
    ) -> str:
        """Stand-in for public.render_scenario_text, which pgTAP and test_db_postgres test."""
        summary = (product_summary or "").strip() or "what we sell"
        inside = summary.rstrip(". ") or "what we sell"
        filled = template.replace("({product_summary})", f"({inside})")
        filled = filled.replace("{product_summary}", summary)
        return filled.replace("{product}", product_name or "our product")

    async def load_round(self, user_id: UUID, round_id: UUID) -> PracticeRound | None:
        stored = self.rounds.get(round_id)
        if stored is None or stored[0] != user_id:
            return None
        _, scenario_ids, completed_at = stored
        return PracticeRound(
            id=round_id,
            scenario_ids=scenario_ids,
            answered_scenario_ids=self._round_scenarios(round_id, {"pending", "evaluated"}),
            completed_at=completed_at,
            abandoned_at=datetime.now(UTC) if round_id in self.abandoned_rounds else None,
        )

    def _round_scenarios(self, round_id: UUID, statuses: set[str]) -> list[UUID]:
        stale_before = datetime.now(UTC) - self.pending_timeout
        for s in self.attempts.values():
            if s.status == "pending" and s.created_at <= stale_before:
                s.status = "failed"  # as _EXPIRE_STALE_PENDING and _ROUND treat it
        return [
            s.attempt.scenario_id
            for s in self.attempts.values()
            if s.attempt.round_id == round_id and s.status in statuses
        ]

    async def load_scenario(self, scenario_id: UUID) -> Scenario | None:
        return self.scenarios.get(scenario_id)

    async def load_profile(self, user_id: UUID) -> Profile | None:
        return self.profiles.get(user_id)

    async def parent_follow_ups(
        self, user_id: UUID, scenario_id: UUID, attempt_id: UUID
    ) -> list[str] | None:
        stored = self.attempts.get(attempt_id)
        if stored is None or (stored.attempt.user_id, stored.attempt.scenario_id) != (
            user_id,
            scenario_id,
        ):
            return None
        evaluation = self.evaluations.get(attempt_id)
        return [] if evaluation is None else evaluation.follow_ups

    async def count_recent_attempts(self) -> int:
        return len(self.attempts)

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        used = sum(1 for s in self.attempts.values() if s.attempt.user_id == attempt.user_id)
        if used >= daily_limit:
            return None
        round_id = attempt.round_id
        if round_id is not None and attempt.scenario_id in self._round_scenarios(
            round_id, {"pending", "evaluated"}
        ):
            raise RoundMomentTakenError
        attempt_id = uuid4()
        self.attempts[attempt_id] = StoredAttempt(attempt)
        return attempt_id

    async def reserve_transcription(self, user_id: UUID, daily_limit: int) -> datetime | None:
        if self.transcriptions.count(user_id) >= daily_limit:
            return self.limit_resets_at
        self.transcriptions.append(user_id)
        return None

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        return self.limit_resets_at

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        assert self.attempts[evaluation.attempt_id].attempt.user_id == user_id
        self.evaluations[evaluation.attempt_id] = evaluation
        self.attempts[evaluation.attempt_id].status = "evaluated"
        round_id = self.attempts[evaluation.attempt_id].attempt.round_id
        if round_id is not None:
            owner, ids, _ = self.rounds[round_id]
            # Retired moments (archived scenarios) are skipped, as in _COMPLETE_ROUND.
            live = {i for i in ids if (s := self.scenarios.get(i)) and s.archived_at is None}
            if live <= set(self._round_scenarios(round_id, {"evaluated"})):
                self.rounds[round_id] = (owner, ids, datetime.now(UTC))

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None:
        assert self.attempts[attempt_id].attempt.user_id == user_id
        if self.attempts[attempt_id].status == "pending":
            self.attempts[attempt_id].status = "failed"

    async def attempt_status(self, user_id: UUID, attempt_id: UUID) -> str | None:
        stored = self.attempts.get(attempt_id)
        return stored.status if stored and stored.attempt.user_id == user_id else None

    async def recent_evaluated_attempts(
        self, user_id: UUID, scenario_id: UUID, exclude_attempt_id: UUID, limit: int
    ) -> list[PastAttempt]:
        """Filtering by scenario similarity happens in SQL; see test_db_postgres.py."""
        if self.retrieval_failure is not None:
            raise self.retrieval_failure
        return self.past_attempts[:limit]


@dataclass
class HashingEmbedder:
    """Deterministic bag-of-words vectors: texts sharing words are similar, as with a real model."""

    calls: list[list[str]] = field(default_factory=list)

    async def embed(self, texts: Sequence[str]) -> list[Vector]:
        self.calls.append(list(texts))
        return [self._vector(text) for text in texts]

    @staticmethod
    def _vector(text: str) -> Vector:
        vector = [0.0] * EMBEDDING_DIMENSIONS
        for word in re.findall(r"\w+", text.lower()):
            vector[int(hashlib.sha256(word.encode()).hexdigest(), 16) % EMBEDDING_DIMENSIONS] += 1
        norm = math.sqrt(sum(x * x for x in vector)) or 1.0
        return [x / norm for x in vector]


@dataclass
class ScriptedModels:
    """Scripted grade reports, in order; the summary streams through a real fake chat model."""

    grade_reports: deque[GradeReport]
    follow_ups: FollowUpSet
    summary: str
    failure: Exception | None = None
    calls: list[tuple[ModelRole, str, list[BaseMessage]]] = field(default_factory=list)

    def _usage(self, role: ModelRole) -> Usage:
        return Usage(
            model=role.value, input_tokens=100, output_tokens=10, cost_usd=Decimal("0.001")
        )

    async def structured[S: BaseModel](
        self, role: ModelRole, messages: list[BaseMessage], schema: type[S]
    ) -> Completion[S]:
        self.calls.append((role, schema.__name__, messages))
        if self.failure is not None:
            raise self.failure
        scripted: BaseModel = (
            self.grade_reports.popleft() if schema is GradeReport else self.follow_ups
        )
        return Completion(value=schema.model_validate(scripted), usage=self._usage(role))

    async def text(self, role: ModelRole, messages: list[BaseMessage]) -> Completion[str]:
        self.calls.append((role, "text", messages))
        chat = GenericFakeChatModel(messages=iter([AIMessage(self.summary)]))
        message = await chat.ainvoke(messages)
        return Completion(value=message.text, usage=self._usage(role))
