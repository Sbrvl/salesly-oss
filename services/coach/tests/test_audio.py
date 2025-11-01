import pytest

from coach.audio import AudioFormat, detect_format


@pytest.mark.parametrize(
    ("head", "expected"),
    [
        (b"\x1a\x45\xdf\xa3\x9f\x42\x86\x81", AudioFormat.WEBM),
        (b"OggS\x00\x02\x00\x00", AudioFormat.OGG),
        (b"\x00\x00\x00\x20ftypM4A ", AudioFormat.MP4),
        (b"RIFF\x24\x08\x00\x00WAVEfmt ", AudioFormat.WAV),
        (b"ID3\x04\x00\x00\x00\x00", AudioFormat.MPEG),
        (b"\xff\xfb\x90\x64\x00\x00", AudioFormat.MPEG),
    ],
)
def test_detects_supported_containers(head: bytes, expected: AudioFormat) -> None:
    assert detect_format(head) is expected


@pytest.mark.parametrize(
    "head",
    [
        b"%PDF-1.7\n",
        b"\x89PNG\r\n\x1a\n",
        b"RIFF\x24\x08\x00\x00AVI LIST",
        b"<html>",
        b"",
    ],
)
def test_rejects_everything_else(head: bytes) -> None:
    assert detect_format(head) is None


def test_filenames_carry_the_extension_decoders_expect() -> None:
    assert AudioFormat.MP4.filename == "answer.m4a"
    assert AudioFormat.MPEG.filename == "answer.mp3"
    assert AudioFormat.WEBM.filename == "answer.webm"
