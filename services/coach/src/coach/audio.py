"""Upload limits and container detection from magic bytes; the declared content type is ignored."""

from enum import StrEnum

MAX_AUDIO_SECONDS = 180
# 180 s of browser MediaRecorder Opus at its highest common bitrate, 128 kbps, is
# 180 * 128000 / 8 = 2.88 MB; 3 MiB adds about 9% for WebM or Ogg container overhead. Lower
# bitrates fit far longer audio in the same bytes, which the per-user quota bounds.
MAX_AUDIO_BYTES = 3 * 1024 * 1024


class AudioFormat(StrEnum):
    WEBM = "webm"
    OGG = "ogg"
    MP4 = "mp4"
    WAV = "wav"
    MPEG = "mpeg"

    @property
    def filename(self) -> str:
        """Extension-bearing name, which transcription APIs use to pick a decoder."""
        extension = {AudioFormat.MP4: "m4a", AudioFormat.MPEG: "mp3"}.get(self, self.value)
        return f"answer.{extension}"


def _is_mpeg_frame(head: bytes) -> bool:
    return len(head) >= 2 and head[0] == 0xFF and head[1] & 0xE0 == 0xE0


def detect_format(head: bytes) -> AudioFormat | None:
    """Identify the container from its first bytes, or None if it is not a supported audio file."""
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        return AudioFormat.WEBM
    if head.startswith(b"OggS"):
        return AudioFormat.OGG
    if head[4:8] == b"ftyp":
        return AudioFormat.MP4
    if head.startswith(b"RIFF") and head[8:12] == b"WAVE":
        return AudioFormat.WAV
    if head.startswith(b"ID3") or _is_mpeg_frame(head):
        return AudioFormat.MPEG
    return None
