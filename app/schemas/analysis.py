
from pydantic import BaseModel, Field, model_validator
from typing import Literal


class ImageRegion(BaseModel):
    """
    Normalized coordinates of a damaged region in the uploaded image.

    Origin: top-left corner.
    x increases towards the right.
    y increases downwards.
    """

    x_min: float = Field(ge=0, le=1)
    y_min: float = Field(ge=0, le=1)
    x_max: float = Field(ge=0, le=1)
    y_max: float = Field(ge=0, le=1)

    @model_validator(mode="after")
    def validate_region(self):
        if self.x_max <= self.x_min:
            raise ValueError("x_max must be greater than x_min")

        if self.y_max <= self.y_min:
            raise ValueError("y_max must be greater than y_min")

        return self


class DamageLocation(BaseModel):

    visible_component: str = Field(
        description="The visible house component containing the damage"
    )

    surface: Literal[
        "front",
        "back",
        "left",
        "right",
        "top",
        "unknown"
    ]

    image_region: ImageRegion | None = Field(
        default=None,
        description="Normalized bounding box around the damage in the photograph"
    )

    confidence: float = Field(
        ge=0,
        le=1,
        description="Confidence in identifying the damaged region"
    )

    description: str


class DamageItem(BaseModel):

    problem: str
    description: str

    severity: Literal[
        "low",
        "medium",
        "high",
        "critical"
    ]

    consequences: list[str]

    location: DamageLocation | None = None


class HousingAnalysis(BaseModel):

    housing_type: Literal[
        "tin_sheet_house",
        "mud_house",
        "plastic_sheet_shelter",
        "brick_house",
        "concrete_house",
        "other",
        "uncertain"
    ]

    damage: list[DamageItem]

    safety_warnings: list[str]

    unknowns: list[str]

    professional_inspection_required: bool

    overall_assessment: str
