"""Step 3 - research material prices (Gemini first, Groq as backup)."""

from fastapi import APIRouter, HTTPException, Query

from app.clients.gemini_client import research_material_prices
from app.clients.groq_client import research_material_prices_groq
from app.schemas.repair import RepairPlan

router = APIRouter(prefix="/api", tags=["Pricing"])


@router.post("/research-prices")
def research_prices(
    repair_plan: RepairPlan,
    location: str = Query(default="India", max_length=100)
):
    # First attempt: Gemini (grounded with Google Search)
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
