"""Translate the AI-written guide text into Hindi (Gemini first, Groq as backup)."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.clients.gemini_client import translate_texts
from app.clients.groq_client import translate_texts_groq

router = APIRouter(prefix="/api", tags=["Translate"])

CHUNK = 60  # strings per AI call, keeps every answer short enough to be reliable


class TranslateRequest(BaseModel):
    texts: list[str] = Field(max_length=600)
    target: str = Field(default="hi", pattern="^hi$")


def _translate_chunk(chunk: list[str]) -> list[str]:
    try:
        return translate_texts(chunk)
    except Exception as gemini_error:
        print(f"Gemini translation failed: {gemini_error}")

    try:
        return translate_texts_groq(chunk)
    except Exception as groq_error:
        print(f"Groq translation failed: {groq_error}")
        raise HTTPException(
            status_code=502,
            detail="Both Gemini and Groq failed to translate the text."
        )


# Plain ``def`` -> FastAPI runs it in a worker thread (the AI call blocks).
@router.post("/translate")
def translate(body: TranslateRequest):
    texts = [t[:2000] for t in body.texts]
    out: list[str] = []

    for i in range(0, len(texts), CHUNK):
        out.extend(_translate_chunk(texts[i:i + CHUNK]))

    return {"success": True, "target": body.target, "texts": out}
