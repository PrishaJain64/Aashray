
from pydantic import BaseModel, Field
from typing import Literal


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
