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


class PredictProductRequest(BaseModel):
    """Request schema to predict scores for a brand-new unseen audio product."""

    name: str = Field(min_length=2, max_length=120)
    brand: str = Field(default="Other", max_length=60)
    category: Literal["earbuds", "headphones"] = "earbuds"
    price_inr: int = Field(ge=500, le=100000)
    has_anc: bool = True
    has_ldac: bool = False
    has_dual_driver: bool = False
    has_long_battery: bool = True
    preset: Literal["music_lover", "office_calls", "traveller", "balanced"] = "balanced"
    priorities: dict[str, Literal["low", "medium", "high", "essential"]] = Field(
        default_factory=dict
    )
