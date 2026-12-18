
from pydantic import BaseModel, Field
from typing import Literal


class Position3D(BaseModel):
    x: float
    y: float
    z: float


class Dimensions3D(BaseModel):
    width: float = Field(gt=0)
    height: float = Field(gt=0)


class RepairGeometry(BaseModel):
    method: Literal[
        "metal_patch",
        "tarp_cover",
        "sealant_patch",
        "mud_plaster",
        "plastic_sheet"
    ]

    material: str
    position: Position3D
    dimensions: Dimensions3D


class VisualizationPlan(BaseModel):
    housing_type: Literal["tin", "plastic", "mud"]
    damage_type: str
    repair: RepairGeometry
    confidence: float = Field(ge=0, le=1)
    requires_professional: bool
    visualization_note: str
