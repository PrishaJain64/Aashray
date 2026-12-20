from pydantic import BaseModel

from app.schemas.analysis import HousingAnalysis
from app.schemas.repair import RepairPlan


class GeometryGenerationRequest(BaseModel):
    analysis: HousingAnalysis
    repair_plan: RepairPlan