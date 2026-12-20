
from pydantic import BaseModel
from typing import Literal


class MaterialItem(BaseModel):
    name: str
    purpose: str
    quantity_estimate: str


class RepairOption(BaseModel):
    title: str

    approach: str

    affordability: Literal[
        "very_low_cost",
        "low_cost",
        "moderate_cost"
    ]

    difficulty: Literal[
        "easy",
        "moderate",
        "professional"
    ]

    materials: list[MaterialItem]

    steps: list[str]

    safety_precautions: list[str]

    limitations: list[str]

    requires_professional: bool


class ProblemRepairPlan(BaseModel):
    problem: str

    severity: Literal[
        "low",
        "medium",
        "high",
        "critical"
    ]

    repair_options: list[RepairOption]

    safety_actions: list[str]

    professional_help_required: bool

    reason: str


class RepairPlan(BaseModel):
    plans: list[ProblemRepairPlan]

    overall_safety_note: str
