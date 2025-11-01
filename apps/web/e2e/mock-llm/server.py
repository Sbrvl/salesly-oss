"""A deterministic, OpenAI-compatible chat completions server for end-to-end tests.

It reads the rubric and the answer out of the coach's prompts and builds schema-valid replies
whose quotes are copied from the answer, so evidence verification passes without a real model.
Standard library only: python3 apps/web/e2e/mock-llm/server.py [--port 4010]
"""

import argparse
import json
import re
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LEVELS = (3, 2, 1, 2, 3, 1)
# The buyer's next line on the call, in persona.
FOLLOW_UPS = [
    "Okay, but the open-source option is half the price. Why would I pay more?",
    "Give me one number from a team our size that proves the bill stays predictable.",
]
# An answer containing this phrase trips the scenario's first red flag.
RED_FLAG_PHRASE = "just trust me"
# An answer containing this phrase gets one quote that is not in the answer on the first pass, so
# the coach's evidence check fails it and runs the regrade, which then quotes correctly.
REGRADE_PHRASE = "second look"
INVENTED_QUOTE = "words the user never said"
# The regrade answers slowly enough for the UI to show its stage.
REGRADE_DELAY_S = 1.5


def answer_of(messages: list[dict]) -> str:
    for message in messages:
        found = re.search(r"<answer-(\w+)>\n(.*)\n</answer-\1>", str(message.get("content")), re.S)
        if found:
            return found.group(2).strip()
    return ""


def section(system: str, title: str) -> list[str]:
    """Lines starting with '- ' in the block that follows 'Title:'."""
    found = re.search(rf"^{title}:\n((?:- .*\n?)+)", system, re.M)
    return [line[2:] for line in found.group(1).splitlines()] if found else []


def quotes_from(answer: str) -> list[str]:
    """Up to the first eight words of each sentence with at least three words."""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", answer) if s.strip()]
    quotes = []
    for sentence in sentences:
        words = sentence.split()
        if len(words) >= 3:
            quotes.append(" ".join(words[:8]))
    return quotes


def grade_report(system: str, answer: str) -> dict:
    quotes = quotes_from(answer)
    regrade = is_regrade(system)
    invent = REGRADE_PHRASE in answer.lower() and not regrade
    criteria = []
    for index, line in enumerate(section(system, "Criteria")):
        criterion_id = line.split(" ", 1)[0]
        level = LEVELS[index % len(LEVELS)] if quotes else 0
        criteria.append(
            {
                "criterion_id": criterion_id,
                "level": level,
                "quotes": (
                    [INVENTED_QUOTE if invent and index == 0 else quotes[index % len(quotes)]]
                    if level
                    else []
                ),
                "rationale": f"Mock grade {level} for {criterion_id}.",
            }
        )
    red_flags = []
    flags = section(system, "Red flags")
    if not regrade and RED_FLAG_PHRASE in answer.lower() and flags and flags[0] != "none":
        start = answer.lower().index(RED_FLAG_PHRASE)
        red_flags.append(
            {
                "red_flag_id": flags[0].split(":", 1)[0],
                "quotes": [answer[start : start + len(RED_FLAG_PHRASE)]],
            }
        )
    return {"criteria": criteria, "red_flags": red_flags}


def is_regrade(system: str) -> bool:
    return "This is a second pass." in system


def summary(answer: str) -> str:
    quotes = quotes_from(answer)
    strength = f'Your strongest line was "{quotes[0].rstrip(".!?")}".' if quotes else "Say more."
    return f"{strength} Next, back your claim with one concrete number from a similar customer."


USAGE = {"prompt_tokens": 1200, "completion_tokens": 300, "total_tokens": 1500}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: object) -> None:
        pass

    def do_GET(self) -> None:
        self._json(200, {"status": "ok"})

    def do_POST(self) -> None:
        if not self.path.endswith("/chat/completions"):
            self._json(404, {"error": {"message": "not found"}})
            return
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
        messages = body.get("messages", [])
        system = str(messages[0].get("content")) if messages else ""
        answer = answer_of(messages)
        schema = ((body.get("response_format") or {}).get("json_schema") or {}).get("name")
        if schema == "GradeReport":
            if is_regrade(system):
                time.sleep(REGRADE_DELAY_S)
            content = json.dumps(grade_report(system, answer))
        elif schema == "FollowUpSet":
            content = json.dumps({"questions": FOLLOW_UPS})
        else:
            content = summary(answer)
        if body.get("stream"):
            self._stream(body["model"], content)
        else:
            self._json(200, completion(body["model"], content))

    def _json(self, status: int, payload: dict) -> None:
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _stream(self, model: str, content: str) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Connection", "close")
        self.end_headers()
        words = content.split(" ")
        for index, word in enumerate(words):
            delta = {"content": word if index == 0 else " " + word}
            self._event(chunk(model, delta, None))
            time.sleep(0.02)
        self._event(chunk(model, {}, "stop"))
        self._event({**chunk(model, {}, None), "choices": [], "usage": USAGE})
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()
        self.close_connection = True

    def _event(self, payload: dict) -> None:
        self.wfile.write(f"data: {json.dumps(payload)}\n\n".encode())
        self.wfile.flush()


def completion(model: str, content: str) -> dict:
    return {
        "id": "mock",
        "object": "chat.completion",
        "created": int(time.time()),
        "model": model,
        "choices": [
            {
                "index": 0,
                "message": {"role": "assistant", "content": content},
                "finish_reason": "stop",
            }
        ],
        "usage": USAGE,
    }


def chunk(model: str, delta: dict, finish_reason: str | None) -> dict:
    return {
        "id": "mock",
        "object": "chat.completion.chunk",
        "created": int(time.time()),
        "model": model,
        "choices": [{"index": 0, "delta": delta, "finish_reason": finish_reason}],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4010)
    port = parser.parse_args().port
    print(f"mock LLM listening on http://127.0.0.1:{port}/v1", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
