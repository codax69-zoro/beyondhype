"""Grounding and citation validator for AI-synthesized outputs."""

import re
from typing import Any

_NUMBER_RE = re.compile(r"(?<!\w)-?\d+(?:\.\d+)?%?")


def _collect_allowed_numbers(metrics: dict[str, Any]) -> set[str]:
    """Extract all numeric values present in computed metrics JSON."""
    allowed: set[str] = set()

    def _walk(node: Any) -> None:
        if isinstance(node, bool):
            return
        if isinstance(node, (int, float)):
            allowed.add(str(node))
            allowed.add(f"{node:.1f}")
            allowed.add(str(int(round(node))))
        elif isinstance(node, dict):
            for val in node.values():
                _walk(val)
        elif isinstance(node, list):
            for item in node:
                _walk(item)

    _walk(metrics)
    return allowed


def validate_grounded_summary(
    summary_bullets: list[dict[str, Any]],
    valid_evidence_ids: set[str],
    metrics: dict[str, Any],
) -> tuple[bool, list[str]]:
    """Verify every summary bullet cites real evidence IDs and avoids ungrounded numbers."""
    errors: list[str] = []
    allowed_numbers = _collect_allowed_numbers(metrics)

    if not summary_bullets:
        errors.append("Summary must contain at least one grounded bullet.")
        return False, errors

    for idx, bullet in enumerate(summary_bullets):
        text = bullet.get("text", "").strip()
        cited_ids = bullet.get("evidence_ids", [])
        if not text:
            errors.append(f"Bullet {idx} is empty.")
        if not cited_ids:
            errors.append(f"Bullet {idx} has no cited evidence_ids.")
        else:
            missing = [eid for eid in cited_ids if eid not in valid_evidence_ids]
            if missing:
                errors.append(f"Bullet {idx} cites unknown evidence_ids: {missing}")

        for match in _NUMBER_RE.findall(text):
            bare = match.rstrip("%")
            if bare not in allowed_numbers:
                errors.append(
                    f"Bullet {idx} contains ungrounded number '{match}' not in computed metrics."
                )

    return len(errors) == 0, errors
