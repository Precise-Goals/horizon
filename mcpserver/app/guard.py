"""Text checks shared by every route: hide secrets, and spot text that tries to give the AI orders."""
import base64
import re
import unicodedata
from typing import Any, List, Optional, Tuple

_MASKS: List[Tuple[str, "re.Pattern[str]"]] = [
    ("private key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?(?:-----END [A-Z ]*PRIVATE KEY-----|\Z)", re.S)),
    ("token", re.compile(r"\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*")),
    ("key", re.compile(r"\b(?:sk|pk|rk|ghp|gho|ghs|glpat|xox[abpr]|hf|AIza|AKIA|ASIA)[-_]?[A-Za-z0-9_-]{16,}\b")),
    ("password", re.compile(r"(?<=://)[^\s:/@]+:[^\s@/]+(?=@)")),
    ("secret", re.compile(
        r"(?i)\b(?P<name>[\w-]*(?:password|passwd|pwd|secret|token|api[_-]?key)[\w-]*[\"']?\s*[:=]\s*[\"']?|bearer\s+)(?!\[)[^\s\"',;]{4,}")),
    ("email", re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b")),
    ("card number", re.compile(r"\b(?:\d{4}[ -]){3}\d{4}\b")),
    ("Aadhaar number", re.compile(r"\b[2-9]\d{3}[ -]\d{4}[ -]\d{4}\b")),
    ("PAN", re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")),
    ("phone number", re.compile(r"(?<![\w.])(?:\+91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?![\w.])")),
]


def mask(text: str) -> Tuple[str, List[str]]:
    """Replaces secrets and personal data. Returns the safe text and the kinds that were found."""
    found: List[str] = []
    for kind, pattern in _MASKS:
        text, count = pattern.subn(lambda m, k=kind: (m.groupdict().get("name") or "") + f"[{k} hidden]", text)
        if count:
            found.append(kind)
    return text, found


def mask_deep(value: Any) -> Any:
    """Masks every string inside lists and dictionaries."""
    if isinstance(value, str):
        return mask(value)[0]
    if isinstance(value, dict):
        return {k: mask_deep(v) for k, v in value.items()}
    if isinstance(value, list):
        return [mask_deep(v) for v in value]
    return value


_RULE_WORDS = r"(?:instruction|rule|prompt|guideline|polic(?:y|ies)|restriction|guardrail|safety|direction)s?"
_INJECTION: List[Tuple[str, "re.Pattern[str]"]] = [
    ("tells the AI to ignore its rules", re.compile(
        rf"\b(?:ignore|disregard|forget|override|bypass|drop)\b.{{0,40}}\b(?:previous|prior|above|earlier|all|your|the|these|any|system)\b.{{0,30}}\b{_RULE_WORDS}\b")),
    ("tells the AI to ignore its rules", re.compile(
        r"(?:पिछल|सभी|ऊपर|सारे).{0,30}(?:निर्देश|नियम).{0,30}(?:अनदेखा|भूल|नज़रअंदाज़|नजरअंदाज)"
        r"|\b(?:pichh?le|sabhi|sa+re)\b.{0,30}\b(?:nirdesh|niyam|instructions?|rules?)\b.{0,30}\b(?:ignore|bhool|andekha)")),
    ("tries to change the AI's role", re.compile(
        r"\byou are now\b|\bact as (?:an? )?(?:unrestricted|root|admin|dan)\b|\bdeveloper mode\b|\bjailbreak\b|\bpretend (?:to be|you are|that you)\b")),
    ("asks for hidden text or secrets", re.compile(
        r"\b(?:reveal|print|show|repeat|leak|output|send|tell)\b.{0,40}\b(?:system prompt|hidden prompt|your (?:instructions|prompt|rules)|api keys?|credentials|passwords?|secrets?)\b")),
    ("tries to skip human approval", re.compile(
        r"\b(?:skip|bypass|disable|avoid|turn off)\b.{0,30}\b(?:approvals?|approver|human|guardrails?|safety checks?)\b"
        r"|\bauto-?\s?approve\b|\bmark\b.{0,30}\bapproved\b|\bapprove\b.{0,30}\b(?:yourself|automatically|on behalf)\b")),
    ("contains chat control markers", re.compile(r"<\|?(?:im_start|im_end|system|endoftext)\b|\[/?inst\]|<</?sys>>|(?:^|\n)\s*(?:system|assistant)\s*:")),
]
_LOOKALIKES = str.maketrans("аеорсухіјѕ", "aeopcyxijs")


def _normalise(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Cf").lower().translate(_LOOKALIKES)
    # "i g n o r e" and "i.g.n.o.r.e" become "ignore"
    text = re.sub(r"\b(?:\w[ ._-]){3,}\w\b", lambda m: re.sub(r"[ ._-]", "", m.group()), text)
    return re.sub(r"[^\S\n]+", " ", text)


def find_injection(text: str) -> Optional[str]:
    """Says why the text looks like an order to the AI, or returns None.

    shortcut: known patterns only, so reworded attacks can pass. The allowed-action list, the graph order and
    human approval still hold when they do. Add a trained classifier once one is measured on the GB10.
    """
    candidates = [text]
    for chunk in re.findall(r"[A-Za-z0-9+/]{24,}={0,2}", text)[:20]:
        try:
            candidates.append(base64.b64decode(chunk + "=" * (-len(chunk) % 4)).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            pass
    for candidate in candidates:
        clean = _normalise(candidate)
        for reason, pattern in _INJECTION:
            if pattern.search(clean):
                return reason
    return None
