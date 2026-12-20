"""Step 5 - 3D geometry instructions for the repair visualisation."""

from fastapi import APIRouter, HTTPException

from app.schemas.geometry import GeometryRepairPlan
from app.schemas.geometry_request import GeometryGenerationRequest
from app.services.geometry_generator import generate_geometry_instructions
from app.services.geometry_validator import validate_geometry_plan

router = APIRouter(prefix="/api", tags=["Geometry"])


@router.post("/validate-geometry")
def validate_geometry(request: GeometryRepairPlan):

    try:
        validated_plan = validate_geometry_plan(request)

        return {
            "success": True,
            "message": "Geometry instructions validated successfully",
            "validated_plan": validated_plan.model_dump()
        }

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )


@router.post("/generate-geometry")
def generate_geometry(request: GeometryGenerationRequest):
    try:
        geometry_plan, provider = generate_geometry_instructions(
            request.analysis,
            request.repair_plan
        )

        return {
            "success": True,
            "provider": provider,
            "geometry_plan": geometry_plan.model_dump()
        }

    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Geometry generation failed: {str(e)}"
        )
