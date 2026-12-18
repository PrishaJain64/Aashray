
from fastapi import FastAPI
from app.gemini_client import generate_response,analyze_image,generate_repair_options,research_material_prices
from app.schemas.analysis import HousingAnalysis
from fastapi import Query
from app.schemas.repair import RepairPlan
from fastapi import UploadFile, File, HTTPException
from pathlib import Path
from PIL import Image, UnidentifiedImageError
from io import BytesIO
import uuid
from app.groq_client import research_material_prices_groq
from app.schemas.cost import CostCalculationRequest
from app.services.cost_calculator import calculate_repair_cost
from app.schemas.geometry import GeometryRepairPlan
from app.services.geometry_validator import validate_geometry_plan
from app.services.geometry_generator import generate_geometry_instructions
from app.schemas.geometry_request import GeometryGenerationRequest


app = FastAPI(
    title="Aashray API",
    description="AI-powered affordable housing repair assistant",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to Aashray API",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {
        "success": True,
        "message": "Aashray server is healthy"
    }


@app.get("/gemini-test")
def gemini_test():
    prompt = """
    Explain three inexpensive ways to repair
    a damaged tin-sheet roof in India.
    """

    result = generate_response(prompt)

    return {
        "success": True,
        "gemini_response": result
    }

# Upload configuration

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 8 * 1024 * 1024  # 8 MB

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp"
}


@app.post("/api/upload-test")
async def upload_test(file: UploadFile = File(...)):

    # 1. Read uploaded file
    contents = await file.read()

    # 2. Check file size
    if len(contents) == 0:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size cannot exceed 8 MB"
        )

    # 3. Validate actual image content
    try:
        image = Image.open(BytesIO(contents))
        image.verify()

        # Reopen because verify() checks the image without
        # leaving it ready for normal processing.
        image = Image.open(BytesIO(contents))

        image_format = image.format

        if image_format not in ALLOWED_FORMATS:
            raise HTTPException(
                status_code=400,
                detail="Only JPEG, PNG and WEBP images are allowed"
            )

        width, height = image.size

    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image"
        )

    # 4. Generate a unique filename
    extension = ALLOWED_FORMATS[image_format]
    filename = f"{uuid.uuid4().hex}{extension}"

    # 5. Save image
    file_path = UPLOAD_DIR / filename
    file_path.write_bytes(contents)

    # 6. Return image information
    return {
        "success": True,
        "message": "Image uploaded successfully",
        "filename": filename,
        "format": image_format,
        "width": width,
        "height": height,
        "size_kb": round(len(contents) / 1024, 2)
    }


@app.post("/api/analyze-image")
async def analyze_house_image(file: UploadFile = File(...)):

    contents = await file.read()

    # Check file size
    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File cannot exceed 8 MB"
        )

    # Validate image
    try:
        image = Image.open(BytesIO(contents))
        image.verify()

        image = Image.open(BytesIO(contents))
        image_format = image.format

        if image_format not in ALLOWED_FORMATS:
            raise HTTPException(
                status_code=400,
                detail="Only JPEG, PNG and WEBP are allowed"
            )

    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Invalid or corrupted image"
        )

    # Determine MIME type from actual image format
    mime_type = {
        "JPEG": "image/jpeg",
        "PNG": "image/png",
        "WEBP": "image/webp"
    }[image_format]

    # Send image to Gemini
    try:
        result = analyze_image(contents, mime_type)

        return {
            "success": True,
            "analysis": result.model_dump()
        }

    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini analysis failed: {str(e)}"
        )


@app.post("/api/repair-options")
async def get_repair_options(analysis: HousingAnalysis):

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



@app.post("/api/research-prices")
async def research_prices(
    repair_plan: RepairPlan,
    location: str = Query(default="India", max_length=100)
):
    # First attempt: Gemini
    try:
        response = research_material_prices(repair_plan, location)

        if response.parsed is None:
            raise ValueError("Gemini returned no structured price data")

        candidate = (
            response.candidates[0]
            if response.candidates
            else None
        )

        metadata = candidate.grounding_metadata if candidate else None

        sources = []
        search_queries = []
        search_suggestions = None

        if metadata:
            search_queries = metadata.web_search_queries or []

            if metadata.search_entry_point:
                search_suggestions = (
                    metadata.search_entry_point.rendered_content
                )

            for chunk in metadata.grounding_chunks or []:
                if chunk.web:
                    sources.append({
                        "title": chunk.web.title,
                        "url": chunk.web.uri
                    })

        return {
            "success": True,
            "provider": "Gemini",
            "price_type": "grounded_research",
            "research": response.parsed.model_dump(),
            "sources": sources,
            "search_queries": search_queries,
            "search_suggestions": search_suggestions
        }

    except Exception as gemini_error:
        print(f"Gemini pricing failed: {gemini_error}")

    # Backup attempt: Groq
    try:
        result = research_material_prices_groq(
            repair_plan,
            location
        )

        return {
            "success": True,
            "provider": "Groq",
            "price_type": "AI_estimates",
            "research": result.model_dump(),
            "sources": [],
            "search_queries": [],
            "search_suggestions": None
        }

    except Exception as groq_error:
        print(f"Groq pricing failed: {groq_error}")

        raise HTTPException(
            status_code=502,
            detail="Both Gemini and Groq failed to generate price research."
        )
@app.post("/api/calculate-cost")
async def calculate_cost(request: CostCalculationRequest):
    result = calculate_repair_cost(request)

    return {
        "success": True,
        "cost_estimate": result.model_dump(mode="json")
    }

@app.post("/api/validate-geometry")
async def validate_geometry(request: GeometryRepairPlan):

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

@app.post("/api/generate-geometry")
async def generate_geometry(request: GeometryGenerationRequest):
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