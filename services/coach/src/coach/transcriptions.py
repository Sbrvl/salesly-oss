"""POST /v1/transcriptions: audio in, transcript and delivery metrics out. Nothing is stored."""

from typing import Annotated

import structlog
from fastapi import APIRouter, Header, HTTPException, Request, status
from pydantic import BaseModel
from starlette.datastructures import UploadFile

from coach.api import CurrentUser, ServicesDep
from coach.audio import MAX_AUDIO_BYTES, MAX_AUDIO_SECONDS, AudioFormat, detect_format
from coach.speech import DeliveryMetrics, Word, delivery_metrics
from coach.stt import TranscriptionError

# Room for multipart boundaries and headers around the audio part.
MULTIPART_OVERHEAD_BYTES = 64 * 1024
MAGIC_BYTES = 12

_log = structlog.get_logger()
router = APIRouter()


class TranscriptionResponse(BaseModel):
    transcript: str
    duration_seconds: float
    words: list[Word]
    metrics: DeliveryMetrics


def _check_declared_size(content_length: str | None) -> None:
    """Refuse oversized uploads before the body is read, so they never touch the disk."""
    if content_length is None or not content_length.isdigit():
        raise HTTPException(status.HTTP_411_LENGTH_REQUIRED, "Content-Length is required")
    if int(content_length) > MAX_AUDIO_BYTES + MULTIPART_OVERHEAD_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "audio is larger than 10 MB")


async def _read_audio(request: Request) -> bytes:
    """Read the single audio part; the form's spooled temporary file is deleted on exit."""
    async with request.form(max_files=1, max_fields=0) as form:
        upload = form.get("audio")
        if not isinstance(upload, UploadFile):
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, "multipart field audio is required"
            )
        audio = await upload.read(MAX_AUDIO_BYTES + 1)
    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "audio is larger than 10 MB")
    return audio


def _audio_format(audio: bytes) -> AudioFormat:
    audio_format = detect_format(audio[:MAGIC_BYTES])
    if audio_format is None:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "audio must be webm, ogg, mp4, wav or mpeg"
        )
    return audio_format


@router.post("/v1/transcriptions")
async def transcribe(
    request: Request,
    user: CurrentUser,
    services: ServicesDep,
    content_length: Annotated[str | None, Header()] = None,
) -> TranscriptionResponse:
    """Audio and transcripts are never logged or stored; only sizes and durations are."""
    transcriber = services.transcriber
    if transcriber is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "voice answers are not enabled")
    _check_declared_size(content_length)
    audio = await _read_audio(request)
    audio_format = _audio_format(audio)
    try:
        transcript = await transcriber.transcribe(audio, audio_format)
    except TranscriptionError as error:
        _log.warning("transcription_failed", error=str(error))
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "transcription failed") from None
    if transcript.duration > MAX_AUDIO_SECONDS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"audio is longer than {MAX_AUDIO_SECONDS} seconds",
        )
    _log.info(
        "audio_transcribed",
        audio_format=audio_format.value,
        audio_bytes=len(audio),
        duration_seconds=transcript.duration,
    )
    return TranscriptionResponse(
        transcript=transcript.text.strip(),
        duration_seconds=transcript.duration,
        words=transcript.words,
        metrics=delivery_metrics(transcript.words),
    )
