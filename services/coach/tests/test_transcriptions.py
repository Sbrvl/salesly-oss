import json
from typing import Any
from uuid import UUID

import httpx
import pytest
import structlog
from pydantic import SecretStr

from coach.audio import MAX_AUDIO_BYTES
from coach.domain import Scenario
from coach.stt import OpenAICompatibleTranscriber, Transcriber, transcription_client
from tests.conftest import ANSWER
from tests.fakes import FakeRepository
from tests.tokens import TokenFactory

OGG = b"OggS\x00\x02" + b"\x00" * 64
SPOKEN = "So um we save you time, you know."
METRICS = {
    "word_count": 3,
    "speaking_seconds": 1.2,
    "words_per_minute": 150.0,
    "filler_count": 1,
    "fillers_per_100_words": 33.3,
    "fillers": {"um": 1},
    "long_pauses": [],
    "longest_monologue_seconds": 1.2,
}


class FakeStt:
    """The transcription provider behind httpx.MockTransport."""

    def __init__(self) -> None:
        self.response = httpx.Response(200, json=self.verbose_json(duration=1.2))
        self.uploads: list[bytes] = []

    @staticmethod
    def verbose_json(duration: float) -> dict[str, Any]:
        words = [("So", 0.0, 0.3), ("um", 0.4, 0.6), ("we", 0.7, 1.2)]
        return {
            "text": f" {SPOKEN}",
            "duration": duration,
            "segments": [],
            "words": [{"word": w, "start": s, "end": e} for w, s, e in words],
        }

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.uploads.append(request.read())
        return self.response


@pytest.fixture
def stt() -> FakeStt:
    return FakeStt()


@pytest.fixture
def transcriber(stt: FakeStt) -> Transcriber:
    client = transcription_client(
        "https://stt.example/v1", SecretStr("stt-test-key"), httpx.MockTransport(stt.handle)
    )
    return OpenAICompatibleTranscriber(client, "whisper-large-v3-turbo")


def upload(audio: bytes) -> dict[str, tuple[str, bytes, str]]:
    return {"audio": ("answer.webm", audio, "audio/webm")}


async def transcribe(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, audio: bytes = OGG
) -> httpx.Response:
    headers = {"Authorization": f"Bearer {tokens.issue(user_id)}"}
    return await client.post("/v1/transcriptions", files=upload(audio), headers=headers)


async def test_voice_is_enabled_when_a_transcriber_is_configured(
    client: httpx.AsyncClient,
) -> None:
    assert (await client.get("/v1/config")).json()["voice_enabled"] is True


async def test_returns_transcript_words_and_delivery_metrics(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, stt: FakeStt
) -> None:
    with structlog.testing.capture_logs() as logs:
        response = await transcribe(client, tokens, user_id)

    assert response.status_code == 200
    result = response.json()
    assert result["transcript"] == SPOKEN
    assert result["duration_seconds"] == 1.2
    assert [w["word"] for w in result["words"]] == ["So", "um", "we"]
    expected_fillers = {"fillers": {"so": 1, "um": 1}, "filler_count": 2}
    assert result["metrics"] == {**METRICS, **expected_fillers, "fillers_per_100_words": 66.7}
    assert OGG in stt.uploads[0]
    assert SPOKEN not in json.dumps(logs)


async def test_requires_a_token(client: httpx.AsyncClient, stt: FakeStt) -> None:
    response = await client.post("/v1/transcriptions", files=upload(OGG))
    assert response.status_code == 401
    assert stt.uploads == []


@pytest.mark.parametrize(
    ("audio", "status"),
    [
        (b"%PDF-1.7 not audio", 415),
        (OGG + b"\x00" * MAX_AUDIO_BYTES, 413),
    ],
    ids=["not-audio", "over-10-mb"],
)
async def test_rejects_bad_uploads_before_transcription(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    stt: FakeStt,
    audio: bytes,
    status: int,
) -> None:
    assert (await transcribe(client, tokens, user_id, audio)).status_code == status
    assert stt.uploads == []


async def test_declared_oversize_body_is_refused_unread(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, stt: FakeStt
) -> None:
    headers = {
        "Authorization": f"Bearer {tokens.issue(user_id)}",
        "Content-Length": str(MAX_AUDIO_BYTES * 2),
        "Content-Type": "multipart/form-data; boundary=x",
    }
    response = await client.post("/v1/transcriptions", content=b"", headers=headers)
    assert response.status_code == 413
    assert stt.uploads == []


async def test_missing_audio_field_is_422(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID
) -> None:
    headers = {"Authorization": f"Bearer {tokens.issue(user_id)}"}
    files = {"file": ("answer.ogg", OGG, "audio/ogg")}
    response = await client.post("/v1/transcriptions", files=files, headers=headers)
    assert response.status_code == 422


async def test_audio_over_180_seconds_is_422(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, stt: FakeStt
) -> None:
    stt.response = httpx.Response(200, json=FakeStt.verbose_json(duration=180.5))
    response = await transcribe(client, tokens, user_id)
    assert response.status_code == 422
    assert "180 seconds" in response.json()["detail"]


async def test_provider_failure_is_502_without_details(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, stt: FakeStt
) -> None:
    stt.response = httpx.Response(500, json={"error": {"message": "upstream exploded"}})
    response = await transcribe(client, tokens, user_id)
    assert response.status_code == 502
    assert response.json() == {"detail": "transcription failed"}


def voice_body(scenario: Scenario, **overrides: Any) -> dict[str, Any]:
    voice = {"mode": "voice", "answer": ANSWER, "speech": METRICS}
    return {"scenario_id": str(scenario.id), **voice, **overrides}


async def test_voice_attempt_stores_speech_metrics(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    repository: FakeRepository,
) -> None:
    headers = {"Authorization": f"Bearer {tokens.issue(user_id)}"}
    response = await client.post("/v1/attempts", json=voice_body(scenario), headers=headers)
    assert response.status_code == 200
    (stored,) = repository.attempts.values()
    assert stored.attempt.mode == "voice"
    assert stored.attempt.speech is not None
    assert stored.attempt.speech.model_dump(mode="json") == METRICS


@pytest.mark.parametrize(
    "overrides",
    [
        {"speech": None},
        {"mode": "text"},
        {"speech": {**METRICS, "words_per_minute": -1}},
        {"speech": {**METRICS, "fillers": {"hmm": 1}}},
        {"speech": {**METRICS, "extra": "field"}},
    ],
    ids=["voice-without-speech", "text-with-speech", "negative", "unknown-filler", "extra-field"],
)
async def test_invalid_speech_is_422(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    overrides: dict[str, Any],
) -> None:
    headers = {"Authorization": f"Bearer {tokens.issue(user_id)}"}
    body = voice_body(scenario, **overrides)
    response = await client.post("/v1/attempts", json=body, headers=headers)
    assert response.status_code == 422
