import json
from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from coach.audio import AudioFormat
from coach.stt import (
    DISFLUENCY_PROMPT,
    OpenAICompatibleTranscriber,
    TranscriptionError,
    transcription_client,
)

VERBOSE_JSON: dict[str, Any] = {
    "task": "transcribe",
    "language": "english",
    "duration": 4.2,
    "text": " I hear you, budget matters.",
    "segments": [{"id": 0, "start": 0.0, "end": 4.2, "text": " I hear you, budget matters."}],
    "words": [
        {"word": "I", "start": 0.0, "end": 0.2},
        {"word": "hear", "start": 0.2, "end": 0.5},
        {"word": "you", "start": 0.5, "end": 0.8},
    ],
}


def transcriber(transport: httpx.MockTransport) -> OpenAICompatibleTranscriber:
    client = transcription_client(
        "https://stt.example/openai/v1", SecretStr("stt-test-key"), transport
    )
    return OpenAICompatibleTranscriber(client, "whisper-large-v3-turbo")


async def test_sends_verbose_json_request_with_word_and_segment_timestamps() -> None:
    seen: list[httpx.Request] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=VERBOSE_JSON)

    transcript = await transcriber(httpx.MockTransport(handle)).transcribe(
        b"OggS-audio", AudioFormat.OGG
    )

    request = seen[0]
    assert str(request.url) == "https://stt.example/openai/v1/audio/transcriptions"
    assert request.headers["authorization"] == "Bearer stt-test-key"
    body = request.read().decode("latin-1")
    for field in (
        'name="model"',
        "whisper-large-v3-turbo",
        "verbose_json",
        'filename="answer.ogg"',
    ):
        assert field in body
    assert body.count('name="timestamp_granularities[]"') == 2
    assert DISFLUENCY_PROMPT in body
    assert 'name="language"\r\n\r\nen\r\n' in body
    assert (transcript.duration, [w.word for w in transcript.words]) == (4.2, ["I", "hear", "you"])


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(500, json={"error": "upstream"}),
        httpx.Response(401, json={"error": "bad key"}),
        httpx.Response(302, headers={"location": "http://169.254.169.254/"}),
        httpx.Response(200, text="not json"),
        httpx.Response(200, content=json.dumps({"words": []}).encode()),
        httpx.Response(200, json={**VERBOSE_JSON, "words": []}),
        httpx.Response(
            200, json={**VERBOSE_JSON, "words": [{"word": "I", "start": 1.5, "end": 1.0}]}
        ),
        httpx.Response(200, json={**VERBOSE_JSON, "words": list(reversed(VERBOSE_JSON["words"]))}),
        httpx.Response(200, content=b'{"text": "", "duration": NaN}'),
        httpx.Response(200, content=b'{"text": "", "duration": Infinity}'),
    ],
    ids=[
        "server-error",
        "unauthorised",
        "redirect-not-followed",
        "not-json",
        "missing-fields",
        "text-without-words",
        "word-ends-before-it-starts",
        "words-out-of-order",
        "nan-duration",
        "infinite-duration",
    ],
)
async def test_failures_raise_transcription_error(response: httpx.Response) -> None:
    with pytest.raises(TranscriptionError):
        await transcriber(httpx.MockTransport(lambda _: response)).transcribe(
            b"OggS", AudioFormat.OGG
        )


async def test_silence_without_words_is_a_valid_empty_transcript() -> None:
    silence = {"text": " ", "duration": 2.0, "words": [], "segments": []}
    transcript = await transcriber(
        httpx.MockTransport(lambda _: httpx.Response(200, json=silence))
    ).transcribe(b"OggS", AudioFormat.OGG)
    assert transcript.words == []
