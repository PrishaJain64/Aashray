"""Groq client (backup provider) used when Gemini fails."""

import json

from groq import Groq

from app.core.config import GROQ_API_KEY, GROQ_MODEL
from app.core.exceptions import AIConfigError
from app.schemas.pricing import PriceResearchResult
from app.schemas.repair import RepairPlan

# Model name (override with GROQ_MODEL in .env)
MODEL_NAME = GROQ_MODEL

_client = None


def get_client() -> "Groq":
    """Create the Groq client on first use (see gemini_client.get_client)."""
    global _client

    if _client is None:
        if not GROQ_API_KEY:
            raise AIConfigError("GROQ_API_KEY not found in .env")

        _client = Groq(api_key=GROQ_API_KEY)

    return _client


def research_material_prices_groq(
    repair_plan: RepairPlan,
    location: str = "India"
):
    repair_data = repair_plan.model_dump_json(indent=2)

    prompt = f"""
You are an assistant helping low-income households in India
find affordable housing repair materials.

Research the likely material prices for the following repair plan.

Location: {location}

Repair plan:
{repair_data}

Instructions:
1. Identify all materials mentioned in the repair plan.
2. Provide estimated Indian market prices in INR.
3. Use realistic units such as kg, piece, metre, litre or bag.
4. Do not invent exact live market prices.
5. Clearly label prices as estimates, not verified quotations.
6. If a reliable estimate cannot be provided, use null for prices.
7. Explain any important assumptions in price_notes.
8. Do not recommend unsafe or structurally inadequate materials.

Return JSON matching this structure:
{{
    "location": "{location}",
    "material_prices": [
        {{
            "material_name": "Material name",
            "price_min": 0,
            "price_max": 0,
            "unit": "piece",
            "currency": "INR",
            "availability": "Estimated price",
            "price_notes": "These are approximate prices."
        }}
    ],
    "research_notes": "Prices are estimates, not live verified quotations."
}}
"""

    response = get_client().chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ],
        temperature=0.3,
        max_completion_tokens=3000,
        response_format={"type": "json_object"}
    )

    result = json.loads(response.choices[0].message.content)

    return PriceResearchResult.model_validate(result)


def translate_texts_groq(texts: list[str], target: str = "Hindi") -> list[str]:
    """Backup translation (see gemini_client.translate_texts)."""

    prompt = f"""
Translate every string in "items" into simple, natural, spoken {target}
(Devanagari script) for low-income families in India.

Rules:
- Return JSON: {{"items": [ ... ]}} with EXACTLY {len(texts)} strings,
  same order, one output per input.
- Keep numbers, rupee amounts, units and the symbols x, %, ₹ unchanged.
- No explanations.

Input:
{json.dumps({"items": texts}, ensure_ascii=False)}
"""

    response = get_client().chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_completion_tokens=6000,
        response_format={"type": "json_object"}
    )

    data = json.loads(response.choices[0].message.content)
    items = data.get("items") if isinstance(data, dict) else None

    if not isinstance(items, list) or len(items) != len(texts):
        raise ValueError("Groq returned a wrong number of translations")

    return [str(x) for x in items]
