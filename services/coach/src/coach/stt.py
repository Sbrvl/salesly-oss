"""Speech-to-text through any OpenAI-compatible transcription endpoint (Groq by default)."""

from typing import Protocol

import httpx
from pydantic import BaseModel, Field, SecretStr

from coach.audio import AudioFormat
from coach.speech import Word

REQUEST_TIMEOUT_SECONDS = 60


class Transcript(BaseModel):
    """The subset of a verbose_json transcription the coach uses."""

    text: str
    duration: float = Field(ge=0)
    words: list[Word] = Field(default_factory=list)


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
