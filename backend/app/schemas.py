"""Pydantic request and response schemas for the BeyondHype API."""

from typing import Literal

from pydantic import BaseModel, Field


class PriorityProfileRequest(BaseModel):
    """User priority weights across the 7 audio product aspects."""

    preset: Literal["music_lover", "office_calls", "traveller", "balanced"] | None = None
    priorities: dict[str, Literal["low", "medium", "high", "essential"]] = Field(
        default_factory=dict
    )


class OwnershipFeedbackRequest(BaseModel):
    """Lightweight Page 5 first-party ownership feedback submission."""

    product_id: str
    stage_day: Literal[0, 30, 90, 180, 365]
    price_paid_inr: int | None = Field(default=None, gt=0)
    aspect_ratings: dict[str, int] = Field(default_factory=dict)
    issues_text: str = Field(default="", max_length=2000)
