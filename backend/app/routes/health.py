"""Service information and health checks."""

from fastapi import APIRouter

from app.clients.gemini_client import generate_response

router = APIRouter(tags=["Health"])


@router.get("/api")
def api_root():
    return {
        "message": "Welcome to Aashray API",
        "status": "Running",
        "docs": "/docs",
    }


@router.get("/health")
def health_check():
    return {
        "success": True,
        "message": "Aashray server is healthy"
    }


@router.get("/gemini-test")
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
