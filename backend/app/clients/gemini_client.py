"""Gemini client and the Gemini-backed AI functions used by Aashray."""

from google import genai
from google.genai import types

from app.core.config import GEMINI_API_KEY, GEMINI_MODEL
from app.core.exceptions import AIConfigError
from app.schemas.analysis import HousingAnalysis
from app.schemas.repair import RepairPlan
from app.schemas.pricing import PriceResearchResult

# Model name (override with GEMINI_MODEL in .env)
MODEL_NAME = GEMINI_MODEL

_client = None


def get_client() -> "genai.Client":
    """Create the Gemini client on first use.

    Creating it lazily lets the server (and the web pages) start even when the
    key has not been configured yet; the error then appears on the API call.
    """
    global _client

    if _client is None:
        if not GEMINI_API_KEY:
            raise AIConfigError("GEMINI_API_KEY not found in .env")

        _client = genai.Client(api_key=GEMINI_API_KEY)

    return _client


def generate_response(prompt: str):
    response = get_client().models.generate_content(
        model=MODEL_NAME,
        contents=prompt
    )

    return response.text



def analyze_image(image_bytes: bytes, mime_type: str):

    prompt = """
    You are an expert housing assessment assistant
    working on Aashray, a platform helping low-income
    households in India.

    Analyse the uploaded photograph.

    Identify:

    1. Housing type.
    2. Every visibly identifiable damage item.
    3. Severity of each damage item:
       low, medium, high or critical.
    4. Possible consequences of each problem.
    5. Safety warnings.
    6. Conditions that cannot be determined from
       the photograph.
    7. Whether professional inspection is required.
    8. An overall assessment.

    IMPORTANT:
    - Only report damage visible in the photograph.
    - Never invent measurements.
    - Do not assume hidden structures are safe.
    - If structural failure is visible or suspected,
      mark the relevant damage as critical.
    - Recommend professional inspection where needed.
    - Do not recommend dangerous DIY repairs.
    - Use "uncertain" if the housing type cannot
      be identified confidently.
    """

    response = get_client().models.generate_content(
        model=MODEL_NAME,

        contents=[
            prompt,
            types.Part.from_bytes(
                data=image_bytes,
                mime_type=mime_type
            )
        ],

        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=HousingAnalysis
        )
    )

    if response.parsed is None:
        raise ValueError(
            "Gemini did not return valid structured data"
        )

    return response.parsed


def generate_repair_options(analysis: HousingAnalysis):

    analysis_json = analysis.model_dump_json(indent=2)

    prompt = f"""
    You are Aashray's affordable housing repair advisor.

    Aashray helps economically disadvantaged households
    in India find safe and affordable housing repairs.

    Here is the housing assessment generated earlier:

    {analysis_json}

    YOUR TASK:

    Generate repair recommendations for every identified
    damage item.

    FOR NON-CRITICAL DAMAGE:

    Generate exactly THREE distinct repair approaches:

    1. Very low-cost approach:
       Prioritise inexpensive, locally available materials.

    2. Low-cost approach:
       A more durable solution while remaining affordable.

    3. Alternative approach:
       Use a different suitable material or repair method.

    FOR CRITICAL DAMAGE:

    - Do NOT provide DIY structural repair instructions.
    - Return an empty repair_options list.
    - Provide safe actions residents can take without
      approaching the damaged structure.
    - Clearly explain why professional help is required.

    FOR HIGH-SEVERITY DAMAGE:

    - Do not suggest risky DIY work.
    - Recommend professional assistance where necessary.
    - Only provide an option if it is genuinely safe
      for an untrained resident.

    MATERIAL REQUIREMENTS:

    - Prefer materials commonly available in India.
    - Consider locally available and reused materials
      only when they are safe and suitable.
    - Never recommend materials solely because they
      are cheap.
    - Do not invent exact quantities from photographs.
    - Use approximate quantity descriptions where
      measurements are unavailable.

    PROCEDURE REQUIREMENTS:

    - Write steps in simple English.
    - Keep instructions practical and understandable.
    - Include relevant safety precautions.
    - Explain the limitations of each approach.
    - Never instruct residents to climb unstable roofs,
      handle exposed electrical wiring or modify
      load-bearing structures themselves.

    Return data matching the supplied JSON schema.
    """

    response = get_client().models.generate_content(
        model=MODEL_NAME,

        contents=prompt,

        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=RepairPlan
        )
    )

    if response.parsed is None:
        raise ValueError(
            "Gemini did not return valid repair recommendations"
        )

    return response.parsed


def research_material_prices(
    repair_plan: RepairPlan,
    location: str = "India"
):

    repair_data = repair_plan.model_dump_json(indent=2)

    prompt = f"""
    You are a construction material price researcher
    working for Aashray, an affordable housing platform
    in India.

    Research current market prices for the materials
    listed in this repair plan.

    Repair plan:
    {repair_data}

    Research location: {location}

    REQUIREMENTS:

    1. Research every unique material in the plan.

    2. Prioritise:
       - Local hardware suppliers
       - Indian construction material retailers
       - Established online marketplaces
       - Manufacturer or supplier price listings

    3. Prefer prices relevant to the requested location.

    4. Record prices in Indian Rupees (INR).

    5. Record the pricing unit accurately:
       per piece, kg, metre, square foot, litre, etc.

    6. If only one reliable price is found, use the
       same value for minimum and maximum.

    7. If no reliable price can be found:
       - Set price_min and price_max to null.
       - Explain the limitation.
       - Do not invent a price.

    8. Do not confuse:
       - Retail price and wholesale price.
       - Price per sheet and price per square foot.
       - Product price and installation cost.

    9. Explain whether delivery, taxes or labour
       are included when the source makes this clear.

    10. Do not treat an old listing as a current quote.
        Mention uncertainty where appropriate.
    """

    response = get_client().models.generate_content(
        model=MODEL_NAME,

        contents=prompt,

        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=PriceResearchResult,
            tools=[
                types.Tool(
                    google_search=types.GoogleSearch()
                )
            ]
        )
    )

    if response.parsed is None:
        raise ValueError(
            "Gemini did not return structured price research"
        )

    return response


def translate_texts(texts: list[str], target: str = "Hindi") -> list[str]:
    """Translate a list of short texts, returning a list of the same length and order."""

    import json

    prompt = f"""
    You are a translator for Aashray, a home repair guide for
    low-income families in India.

    Translate every string in the JSON array below into simple,
    natural, spoken {target} (Devanagari script) that a village
    resident can understand.

    RULES:
    - Return a JSON array of strings with EXACTLY {len(texts)} items,
      in the same order. One output per input, never merge or skip.
    - Keep numbers, rupee amounts, units (kg, cm, m) and the
      symbols x, %, ₹ unchanged.
    - Use common everyday words for materials (tin, tarpaulin,
      cement, bitumen, lime, rope).
    - Do not add explanations or notes.

    Input:
    {json.dumps(texts, ensure_ascii=False)}
    """

    response = get_client().models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=list[str]
        )
    )

    out = response.parsed

    if not isinstance(out, list) or len(out) != len(texts):
        raise ValueError("Gemini returned a wrong number of translations")

    return [str(x) for x in out]
