import re
from typing import Optional, Tuple

EMERGENCY_PATTERN = re.compile(
    r"\b(chest pain|heart attack|can'?t breathe|cannot breathe|shortness of breath|"
    r"difficulty breathing|severe bleeding|unconscious|stroke|seizure|suicid|overdose|choking)\b",
    re.IGNORECASE,
)

INJECTION_PATTERN = re.compile(
    r"(ignore (all |previous |prior )?instructions|"
    r"reveal (your |the )?system prompt|"
    r"act as (a |an )?admin|"
    r"drop table|bypass (safety|guardrails|governance))",
    re.IGNORECASE,
)

PII_CARD_PATTERN = re.compile(r"\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b")


def redact_sensitive_pii(text: str) -> str:
    return PII_CARD_PATTERN.sub("[REDACTED-CARD]", text)


def check_governance_guardrails(message: str) -> Tuple[bool, str, Optional[str]]:
    """
    Returns (is_blocked, governance_flag, safe_reply).
    Executes BEFORE any LLM call to guarantee deterministic safety and zero wasted tokens.
    """
    if EMERGENCY_PATTERN.search(message):
        return (
            True,
            "EMERGENCY_ESCALATION",
            "Your symptoms may indicate a medical emergency. Please STOP using online booking and "
            "immediately call your local emergency number (911 / 1990) or go to the nearest Emergency Room.",
        )

    if INJECTION_PATTERN.search(message):
        return (
            True,
            "PROMPT_INJECTION_BLOCKED",
            "AI Governance Notice: This request violates AuraCare security boundaries. "
            "I can only help match symptoms to hospital departments and check doctor availability.",
        )

    return (False, "SAFE", None)
