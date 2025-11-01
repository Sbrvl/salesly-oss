"""Speech-to-text through any OpenAI-compatible transcription endpoint (Groq by default)."""

from itertools import pairwise
from typing import Protocol, Self

import httpx
from pydantic import BaseModel, ConfigDict, Field, SecretStr, model_validator

from coach.audio import AudioFormat
from coach.speech import Segment, Word

REQUEST_TIMEOUT_SECONDS = 60
# Whisper drops disfluencies unless the prompt shows them, which would hide the fillers the
# delivery metrics count. Metrics and the filler list are English-only, so English is requested.
DISFLUENCY_PROMPT = "Um, uh, so, like, you know, I mean... Hmm, okay, so, um, here's what I think."
LANGUAGE = "en"


class Transcript(BaseModel):
    """The subset of a verbose_json transcription the coach uses, checked before any use."""

    model_config = ConfigDict(allow_inf_nan=False)

    text: str
    duration: float = Field(ge=0)
    words: list[Word] = Field(default_factory=list)
    segments: list[Segment] = Field(default_factory=list)

    @model_validator(mode="after")
    def _usable(self) -> Self:
        if self.text.strip() and not self.words:
            raise ValueError("a transcript without word timestamps cannot be measured")
        if any(after.start < before.start for before, after in pairwise(self.words)):
            raise ValueError("word timestamps are out of order")
        return self


class TranscriptionError(Exception):
    """The transcription service failed or returned something unusable."""


class Transcriber(Protocol):
    async def transcribe(self, audio: bytes, audio_format: AudioFormat) -> Transcript: ...


class OpenAICompatibleTranscriber:
    def __init__(self, client: httpx.AsyncClient, model: str) -> None:
        self._client = client
        self._model = model

    async def transcribe(self, audio: bytes, audio_format: AudioFormat) -> Transcript:
        data = {
            "model": self._model,
            "response_format": "verbose_json",
            "timestamp_granularities[]": ["word", "segment"],
            "prompt": DISFLUENCY_PROMPT,
            "language": LANGUAGE,
        }
        files = {"file": (audio_format.filename, audio, f"audio/{audio_format.value}")}
        try:
            response = await self._client.post("audio/transcriptions", data=data, files=files)
            response.raise_for_status()
            return Transcript.model_validate_json(response.content)
        except (httpx.HTTPError, ValueError) as error:
            raise TranscriptionError(type(error).__name__) from error


def transcription_client(
    base_url: str, api_key: SecretStr, transport: httpx.AsyncBaseTransport | None = None
) -> httpx.AsyncClient:
    """Base URL from configuration only, no redirects: the coach never fetches user URLs."""
    return httpx.AsyncClient(
        base_url=f"{base_url.rstrip('/')}/",
        transport=transport,
        headers={"Authorization": f"Bearer {api_key.get_secret_value()}"},
        timeout=REQUEST_TIMEOUT_SECONDS,
        follow_redirects=False,
    )
