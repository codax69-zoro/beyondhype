"""Grounded synthesis layer (deterministic fallback + Gemini JSON synthesis hook)."""

import json
import os
from typing import Any

import httpx

from backend.app.validators.grounding import validate_grounded_summary


def build_deterministic_summary(metrics: dict[str, Any]) -> list[dict[str, Any]]:
    """Produce a strictly grounded, deterministic summary directly from computed metrics."""
    div = metrics["divergence"]
    aspects = metrics["aspects"]
    dealbreakers = metrics["dealbreakers"]
    evidence_lookup = metrics["evidence_lookup"]
    fallback_ids = list(evidence_lookup.keys())[:2]

    bullets: list[dict[str, Any]] = []
    if div["creator_author_count"] > 0 and div["owner_author_count"] > 0:
        bullets.append(
            {
                "text": (
                    f"Sampled creator positive sentiment is {div['creator_positive_pct']}% "
                    f"versus {div['owner_positive_pct']}% across sampled owner discussions "
                    f"(divergence: {div['divergence_pts']} pts)."
                ),
                "evidence_ids": fallback_ids,
            }
        )

    strong_aspects = [
        (name, info)
        for name, info in aspects.items()
        if info["status"] == "ok" and info["score"] is not None
    ]
    strong_aspects.sort(key=lambda item: item[1]["score"], reverse=True)
    if strong_aspects:
        top_name, top_info = strong_aspects[0]
        bullets.append(
            {
                "text": (
                    f"Strongest sampled aspect is {top_name.replace('_', ' ')} at "
                    f"{top_info['score']}% across {top_info['sample_authors']} unique authors."
                ),
                "evidence_ids": top_info["evidence_ids"][:2] or fallback_ids,
            }
        )

    if dealbreakers:
        top_db = dealbreakers[0]
        bullets.append(
            {
                "text": top_db["summary_note"],
                "evidence_ids": top_db["evidence_ids"][:2] or fallback_ids,
            }
        )

    if not bullets and fallback_ids:
        bullets.append(
            {
                "text": "Insufficient independent evidence collected yet for aspect scoring.",
                "evidence_ids": fallback_ids,
            }
        )
    return bullets


def synthesize_product_summary(metrics: dict[str, Any]) -> dict[str, Any]:
    """Use Gemini when GEMINI_API_KEY is configured, otherwise deterministic grounded text.

    Every output passes through `validate_grounded_summary`; invalid LLM outputs fall
    back safely to the deterministic grounded summary.
    """
    valid_ids = set(metrics["evidence_lookup"].keys())
    deterministic = build_deterministic_summary(metrics)

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or not valid_ids:
        is_valid, errors = validate_grounded_summary(deterministic, valid_ids, metrics)
        return {
            "mode": "deterministic",
            "validated": is_valid,
            "validation_errors": errors,
            "bullets": deterministic,
        }

    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    prompt_payload = {
        "product": metrics["product"]["name"],
        "divergence": metrics["divergence"],
        "aspects": metrics["aspects"],
        "dealbreakers": metrics["dealbreakers"],
        "available_evidence": list(metrics["evidence_lookup"].values())[:12],
    }
    instruction = (
        "Summarize the product intelligence JSON in 3 concise, neutral bullets. "
        "Return ONLY a JSON array of objects with keys 'text' and 'evidence_ids'. "
        "Use ONLY numbers present in the JSON and ONLY evidence_ids from available_evidence. "
        "Never accuse creators of dishonesty or claim product failure rates.\n\n"
        f"{json.dumps(prompt_payload)}"
    )
    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        f"?key={api_key}"
    )
    try:
        resp = httpx.post(
            endpoint,
            json={"contents": [{"parts": [{"text": instruction}]}]},
            timeout=15.0,
        )
        resp.raise_for_status()
        raw_text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
        cleaned = raw_text.strip().removeprefix("```json").removeprefix("```").removesuffix("```")
        parsed = json.loads(cleaned)
        is_valid, errors = validate_grounded_summary(parsed, valid_ids, metrics)
        if is_valid:
            return {
                "mode": "gemini_grounded",
                "validated": True,
                "validation_errors": [],
                "bullets": parsed,
            }
    except Exception:
        pass

    is_valid, errors = validate_grounded_summary(deterministic, valid_ids, metrics)
    return {
        "mode": "deterministic_fallback",
        "validated": is_valid,
        "validation_errors": errors,
        "bullets": deterministic,
    }
