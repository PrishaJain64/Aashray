"""Step 2 - repair recommendations for a housing analysis."""

from fastapi import APIRouter, HTTPException

from app.clients.gemini_client import generate_repair_options
from app.schemas.analysis import HousingAnalysis

router = APIRouter(prefix="/api", tags=["Repair"])


# Plain ``def`` -> FastAPI runs it in a worker thread (the AI call blocks).
@router.post("/repair-options")
def get_repair_options(analysis: HousingAnalysis):

    try:
        result = generate_repair_options(analysis)

        return {
            "success": True,
            "repair_plan": result.model_dump()
        }

    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Repair recommendation failed: {str(e)}"
        )
