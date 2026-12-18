
import os
import json
from dotenv import load_dotenv
from groq import Groq

from app.schemas.pricing import PriceResearchResult
from app.schemas.repair import RepairPlan

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY not found in .env")

client = Groq(api_key=api_key)

MODEL_NAME = "qwen/qwen3.8-27b"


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

    response = client.chat.completions.create(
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
