"""Step 4 - turn material quantities and prices into a cost estimate."""

from fastapi import APIRouter

from app.schemas.cost import CostCalculationRequest
from app.services.cost_calculator import calculate_repair_cost

router = APIRouter(prefix="/api", tags=["Cost"])


@router.post("/calculate-cost")
def calculate_cost(request: CostCalculationRequest):
    result = calculate_repair_cost(request)

    return {
        "success": True,
        "cost_estimate": result.model_dump(mode="json")
    }
