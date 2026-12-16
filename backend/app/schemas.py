"""Pydantic request and response schemas for the BeyondHype API."""

from typing import Literal

from pydantic import BaseModel, Field

CategoryLiteral = Literal[
    "earbuds",
    "headphones",
    "smartphones",
    "laptops",
    "smartwatches",
    "tablets",
]

PresetLiteral = Literal[
    "music_lover",
    "office_calls",
    "traveller",
    "creator_power",
    "balanced",
]


class PriorityProfileRequest(BaseModel):
    """User priority weights across category decision aspects."""

    preset: PresetLiteral | None = None
    priorities: dict[str, Literal["low", "medium", "high", "essential"]] = Field(
        default_factory=dict
    )


class OwnershipFeedbackRequest(BaseModel):
    """Lightweight first-party ownership feedback submission."""

    product_id: str
    stage_day: Literal[0, 30, 90, 180, 365]
    price_paid_inr: int | None = Field(default=None, gt=0)
    aspect_ratings: dict[str, int] = Field(default_factory=dict)
    issues_text: str = Field(default="", max_length=2000)


class PredictProductRequest(BaseModel):
    """Request schema to predict scores for a brand-new unseen tech product."""

    name: str = Field(min_length=2, max_length=120)
    brand: str = Field(default="Other", max_length=60)
    category: CategoryLiteral = "earbuds"
    price_inr: int = Field(ge=500, le=500000)
    has_anc: bool = False
    has_ldac: bool = False
    has_dual_driver: bool = False
    has_long_battery: bool = True
    has_oled_display: bool = False
    has_high_refresh: bool = False
    has_fast_charge: bool = False
    has_metal_build: bool = False
    has_dedicated_gpu: bool = False
    has_flagship_chip: bool = False
    has_stylus_support: bool = False
    preset: PresetLiteral = "balanced"
    priorities: dict[str, Literal["low", "medium", "high", "essential"]] = Field(
        default_factory=dict
    )
