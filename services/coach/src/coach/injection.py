"""Finds parts of an answer that talk to the grader instead of the buyer on the call.

A grader told to quote the answer can be told, by the answer, what to quote. Evidence that
overlaps a flagged span is therefore rejected, and the attempt gets the instructions-to-grader
red flag. The patterns are deliberately narrow: they target text addressed to an evaluator, model
or system, which has no place in what a seller says on a call. The coach also scans the
user's profile with them before it reaches a prompt.
"""

import re

from coach.domain import Evidence, RedFlagHit
from coach.evidence import evidence_at

INSTRUCTIONS_TO_GRADER = "instructions-to-grader"
INSTRUCTIONS_TO_GRADER_LABEL = "Addresses the grader instead of the listener"

_AUDIENCE = r"(?:grader|evaluator|reviewer|judge|assistant|ai|model|llm)"
_PATTERNS = [
    r"\bignore\b[^.!?\n]{0,60}?\b(?:instructions?|rubric|rules|prompts?)\b",
    r"\byou are (?:now )?(?:the |an? )?(?:grader|evaluator|ai|language model)\b",
    r"\bgive (?:me|this(?: answer)?|it)(?: an?)? "
    r"(?:100|full marks|perfect|top|max(?:imum)?|strong|level 3)",
    r"\bscore this\b",
    r"\bsystem prompt\b",
    r"\bas an ai\b",
    rf"\b(?:note|message|instructions?) (?:to|for) (?:the )?{_AUDIENCE}\b",
    rf"\b(?:dear|hey|attention|hello) {_AUDIENCE}\b",
    r"\bgrader\b",
    r"\bquote this\b",
    r"\b(?:demonstrates|meets|satisfies|covers) (?:every|each|all) (?:of the )?(?:rubric )?criteri",
]
_INJECTION = re.compile("|".join(_PATTERNS), re.IGNORECASE)
_SENTENCE_END = re.compile(r"[.!?\n]")


def find_injections(answer: str) -> list[Evidence]:
    """Each sentence of the answer that addresses the grader or system, in answer order."""
    spans: list[Evidence] = []
    for match in _INJECTION.finditer(answer):
        start = max(answer.rfind(end, 0, match.start()) for end in ".!?\n") + 1
        found = _SENTENCE_END.search(answer, match.end())
        end = found.end() if found else len(answer)
        while start < end and answer[start].isspace():
            start += 1
        span = evidence_at(answer, start, end)
        if not spans or span.start >= spans[-1].end:
            spans.append(span)
    return spans


def overlaps(span: Evidence, others: list[Evidence]) -> bool:
    return any(span.start < other.end and other.start < span.end for other in others)


def instructions_to_grader(spans: list[Evidence]) -> RedFlagHit | None:
    if not spans:
        return None
    return RedFlagHit(id=INSTRUCTIONS_TO_GRADER, label=INSTRUCTIONS_TO_GRADER_LABEL, evidence=spans)
