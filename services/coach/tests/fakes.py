"""In-memory stand-ins for the database and the models, implementing the production protocols."""

from collections import deque
from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage, BaseMessage
from pydantic import BaseModel

from coach.domain import Evaluation, NewAttempt, Profile, Scenario, Usage
from coach.grading import FollowUpSet, GradeReport
from coach.llm import Completion, ModelRole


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


@dataclass
class FakeRepository:
    scenarios: dict[UUID, Scenario] = field(default_factory=dict)
    profiles: dict[UUID, Profile] = field(default_factory=dict)
    attempts: dict[UUID, StoredAttempt] = field(default_factory=dict)
    evaluations: dict[UUID, Evaluation] = field(default_factory=dict)
    limit_resets_at: datetime = datetime(2030, 1, 1, tzinfo=UTC)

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
        attempt_id = uuid4()
        self.attempts[attempt_id] = StoredAttempt(attempt)
        return attempt_id

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        return self.limit_resets_at

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        assert self.attempts[evaluation.attempt_id].attempt.user_id == user_id
        self.evaluations[evaluation.attempt_id] = evaluation
        self.attempts[evaluation.attempt_id].status = "evaluated"

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None:
        assert self.attempts[attempt_id].attempt.user_id == user_id
        if self.attempts[attempt_id].status == "pending":
            self.attempts[attempt_id].status = "failed"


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
