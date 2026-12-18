
import json

from google.genai import types

from app.gemini_client import client as gemini_client
from app.gemini_client import MODEL_NAME as GEMINI_MODEL

from app.groq_client import client as groq_client
from app.groq_client import MODEL_NAME as GROQ_MODEL

from app.schemas.analysis import HousingAnalysis
from app.schemas.repair import RepairPlan
from app.schemas.geometry import GeometryRepairPlan
from app.services.geometry_validator import validate_geometry_plan


def build_geometry_prompt(
    analysis: HousingAnalysis,
    repair_plan: RepairPlan
) -> str:

    analysis_data = analysis.model_dump_json(indent=2)
    repair_data = repair_plan.model_dump_json(indent=2)

    return f"""
You are an expert Three.js geometry instruction generator
for Aashray, an affordable housing repair visualization platform.

Your task is to generate structured geometry modifications
for an existing 3D house model.

DAMAGE ANALYSIS:
{analysis_data}

REPAIR PLAN:
{repair_data}

SUPPORTED HOUSE TYPES AND COMPONENTS:

TIN HOUSE:
- frontRoof
- backRoof
- walls
- woodenFrame
- door
- roofSupports
- ridgeCaps

PLASTIC HOUSE:
- woodenFrame
- leftSidePanel
- rightSidePanel
- frontPanel
- backPanel

MUD HOUSE:
- mudWall
- thatchedRoof
- woodenFrame
- door
- window

INSTRUCTIONS:

1. Generate modifications based on the actual damage and repair plan.
2. Never recreate the entire house.
3. Modify only relevant existing components.
4. Preserve the original model and its proportions.
5. Use component-local coordinates.
6. Never invent components.
7. Never generate JavaScript code.
8. Never visualize an unsafe structural repair as completed.
9. If professional inspection is required, do not generate
   geometry that implies the structural problem has been repaired.
10. If no safe visualization is appropriate, return an empty
    modifications list and explain why.

GEOMETRY TYPES:

- box
- plane
- cylinder
- cone
- sphere
- custom_mesh

OPERATION RULES:

- add_geometry: MUST include a complete geometry object.
- overlay_damage: MUST include a complete geometry object.
- replace_component: MUST include a complete geometry object.
- remove_geometry: MUST have geometry set to null.

Never return overlay_damage without geometry.

If no safe geometry modification is appropriate,
return an empty modifications list.

Do not generate geometry for critical structural repairs.
Temporary protective coverings may only be visualized
when explicitly recommended by the repair plan.

For custom_mesh, provide vertices and faces.

POSITION AND ROTATION:

- Position must contain exactly 3 numbers.
- Rotation must contain exactly 3 numbers in radians.
- Dimensions must contain exactly 3 positive numbers.
- Use only materials permitted by the response schema.

The geometry should represent the recommended repair visually.
It must not imply that the repair has been professionally certified
or is structurally safe.

Return only a valid JSON object matching GeometryRepairPlan.
"""


def generate_with_gemini(prompt: str) -> GeometryRepairPlan:

    response = gemini_client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=GeometryRepairPlan
        )
    )

    if response.parsed is None:
        raise ValueError(
            "Gemini did not return valid geometry instructions"
        )

    return GeometryRepairPlan.model_validate(
        response.parsed.model_dump()
    )


def generate_with_groq(prompt: str) -> GeometryRepairPlan:

    response = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "You generate structured Three.js geometry "
                    "instructions. Return valid JSON only."
                )
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        temperature=0.2,
        max_completion_tokens=3000,
        response_format={"type": "json_object"}
    )

    content = response.choices[0].message.content

    if not content:
        raise ValueError("Groq returned an empty response")

    result = json.loads(content)

    return GeometryRepairPlan.model_validate(result)

def generate_geometry_instructions(
    analysis: HousingAnalysis,
    repair_plan: RepairPlan
) -> tuple[GeometryRepairPlan, str]:

    prompt = build_geometry_prompt(analysis, repair_plan)

    result = None
    provider = None

    # Primary provider: Gemini
    try:
        result = generate_with_gemini(prompt)
        provider = "Gemini"

    except Exception as gemini_error:
        print(f"Gemini failed: {gemini_error}")

    # Backup provider: Groq
    if result is None:
        try:
            result = generate_with_groq(prompt)
            provider = "Groq"

        except Exception as groq_error:
            raise RuntimeError(
                f"Both AI providers failed. "
                f"Groq error: {groq_error}"
            )

    # Validate regardless of which provider generated the result.
    validated_result = validate_geometry_plan(result)

    return validated_result, provider