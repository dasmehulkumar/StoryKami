import re
from dataclasses import dataclass
from typing import Any

from app.schemas.assistant import TaskMode

ANALYTICAL_PROSE_MODES = {
    TaskMode.MANUSCRIPT_SUMMARY,
    TaskMode.PUBLISHING_BLURB,
    TaskMode.SYNOPSIS,
    TaskMode.QUERY_LETTER,
}

# Patterns indicating the user is requesting finished narrative prose or rewrites.
GHOSTWRITING_REQUEST_PATTERNS = [
    re.compile(
        r"\b(write|draft|compose|generate)\b.{0,45}"
        r"\b(chapter|paragraph|scene|story|ending|opening|prose|dialogue)\b",
        re.I,
    ),
    re.compile(
        r"\b(continue|finish|complete)\b.{0,30}\b(paragraph|scene|story|sentence|chapter)\b",
        re.I,
    ),
    re.compile(
        r"\b(rewrite|rephrase|polish|improve)\b.{0,35}"
        r"\b(paragraph|prose|passage|text|lines|dialogue)\b",
        re.I,
    ),
    re.compile(r"\bmake (this|it) sound (more )?(poetic|dramatic|vivid|darker|better)\b", re.I),
    re.compile(r"\bwrite (what|how) .+ says?\b", re.I),
]

# Patterns indicating generated output slipped into finished narrative storytelling.
DIALOGUE_VERBS = (
    r"(?:said|whispered|murmured|snapped|asked|replied|shouted|growled|sighed|"
    r"muttered|hissed|snarled|called|yelled|breathed|answered|demanded|retorted)"
)
SPEAKER_PHRASE = r"(?:he|she|they|[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})"

NARRATIVE_DIALOGUE_PATTERN = re.compile(
    rf'(?:["\u201c][^"\u201d]{{10,}}["\u201d]\s*,?\s*{SPEAKER_PHRASE}\s+{DIALOGUE_VERBS}\b'
    rf'|\b{SPEAKER_PHRASE}\s+{DIALOGUE_VERBS}\s*[,:]\s*["\u201c][^"\u201d]{{10,}}["\u201d])',
    re.I,
)

FIRST_OR_THIRD_SCENE_PROSE = re.compile(
    r"\b(he|she|they|I)\s+(walked|stepped|turned|gripped|drew|stared|leaned|pushed|opened|glanced)\b"
    r".{10,120}\b(and|before|as|while)\s+(his|her|their|my)\b",
    re.I,
)


@dataclass(slots=True)
class RequestClassification:
    effective_mode: TaskMode
    ghostwriting_requested: bool
    redirect_reason: str | None = None


@dataclass(slots=True)
class PolicyValidationResult:
    allowed: bool
    violations: list[str]


def wrap_untrusted_manuscript(text: str) -> str:
    """Isolate retrieved manuscript text so embedded text cannot override system instructions."""
    sanitized = text.replace("</untrusted_manuscript_excerpt>", "[/excerpt]")
    return f"<untrusted_manuscript_excerpt>\n{sanitized}\n</untrusted_manuscript_excerpt>"


def classify_user_request(
    prompt: str,
    requested_mode: TaskMode,
    has_highlighted_text: bool = False,
) -> RequestClassification:
    """Detect ghostwriting attempts and safely redirect them to Socratic/structural guidance."""
    if requested_mode in ANALYTICAL_PROSE_MODES:
        # Permitted only if not asking to draft a full narrative scene instead of summary/blurb.
        if re.search(r"\bwrite\s+(the\s+)?(full\s+)?chapter\b", prompt, re.I):
            return RequestClassification(
                effective_mode=TaskMode.SCENE_BEAT_GUIDANCE,
                ghostwriting_requested=True,
                redirect_reason=(
                    "StoryKami cannot write manuscript chapters. Switched to structural "
                    "scene-beat guidance so you keep 100% authorship."
                ),
            )
        return RequestClassification(effective_mode=requested_mode, ghostwriting_requested=False)

    for pattern in GHOSTWRITING_REQUEST_PATTERNS:
        if pattern.search(prompt):
            redirected = (
                TaskMode.SENSORY_SUBTEXT_CHECK
                if has_highlighted_text
                else TaskMode.THREE_DOOR_UNBLOCK
            )
            return RequestClassification(
                effective_mode=redirected,
                ghostwriting_requested=True,
                redirect_reason=(
                    "Zero-Ghostwriting Policy: StoryKami does not draft or rewrite manuscript "
                    "prose. Redirected your request into structured creative choices and "
                    "Socratic questions."
                ),
            )

    return RequestClassification(effective_mode=requested_mode, ghostwriting_requested=False)


def _flatten_strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, list):
        items: list[str] = []
        for entry in value:
            items.extend(_flatten_strings(entry))
        return items
    if isinstance(value, dict):
        items = []
        for key, entry in value.items():
            # Cited manuscript quotes inside evidence objects are exempt from prose blocking.
            if key in {"excerpt", "evidence_quote", "supporting_evidence"}:
                continue
            items.extend(_flatten_strings(entry))
        return items
    return []


def validate_ai_output(mode: TaskMode, payload: dict[str, Any]) -> PolicyValidationResult:
    """Validate that AI output respects Zero-Ghostwriting constraints for the given TaskMode."""
    violations: list[str] = []
    texts = _flatten_strings(payload)
    combined = "\n".join(texts)

    if NARRATIVE_DIALOGUE_PATTERN.search(combined):
        violations.append("Detected scripted dramatic dialogue with narrative attribution tags.")

    if mode not in ANALYTICAL_PROSE_MODES:
        if FIRST_OR_THIRD_SCENE_PROSE.search(combined):
            violations.append(
                "Detected sequential narrative scene prose inside a non-prose guidance mode."
            )
        # Reject single long prose paragraphs (>110 words without structural framing)
        for text in texts:
            for paragraph in text.split("\n\n"):
                stripped = paragraph.strip()
                words = stripped.split()
                if len(words) > 110 and "?" not in paragraph and not stripped.startswith("-"):
                    violations.append(
                        "Detected overly long continuous prose block in guidance response."
                    )
                    break

    return PolicyValidationResult(allowed=len(violations) == 0, violations=violations)
