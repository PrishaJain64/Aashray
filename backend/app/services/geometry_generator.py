import json

from google.genai import types

from app.clients.gemini_client import get_client as get_gemini_client
from app.clients.gemini_client import MODEL_NAME as GEMINI_MODEL

from app.clients.groq_client import get_client as get_groq_client
from app.clients.groq_client import MODEL_NAME as GROQ_MODEL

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

MODIFICATION TARGET:

Every modification MUST include a "target" field.

Allowed values:

- "damage": Represents the original visible damage
  present on the house before repairs.

- "repair": Represents the recommended repair or
  protective material.

IMPORTANT:
- Never classify a repair as damage.
- Never classify original damage as a repair.
- Original damage and repair geometry must be generated
  as separate modifications.
- Both must use the same affected component.
- Both must use matching positions when they represent
  the same damaged region.
- If damage cannot be located confidently, do not invent
  its geometry.

OPERATION RULES:

- add_geometry: MUST include a complete geometry object.
- overlay_damage: MUST include a complete geometry object.
- replace_component: MUST include a complete geometry object.
- remove_geometry: MUST have geometry set to null.

Never return overlay_damage without geometry.

If no safe geometry modification is appropriate,
return an empty modifications list.

Do not generate repair geometry that implies a critical structural
problem has been safely repaired without professional inspection.

Original visible damage may still be visualized independently using target="damage".
Temporary protective coverings may only be visualized
when explicitly recommended by the repair plan.

For custom_mesh, provide vertices and faces.


POSITION AND ROTATION:

All positions MUST use component-local coordinates.
Never use world coordinates.

Every position must contain exactly 3 numbers.
Every rotation must contain exactly 3 numbers in radians.
Dimensions must contain exactly 3 positive numbers,
except cone and sphere geometries as defined by the schema.

TIN HOUSE COORDINATES:

FRONT ROOF AND BACK ROOF:
- X: -2.2 to 2.2
- Y: -0.15 to 0.15
- Z: 0 to 1.75

The roof consists of six individual sheets.

For the X coordinate, choose one of these sheet centre positions:
- -1.78
- -1.06
- -0.34
- 0.38
- 1.10
- 1.82

Choose the sheet that best corresponds to the damage location.
Do not place damage on a boundary between sheets.
Use the same X coordinate for related repair geometry.

Select frontRoof or backRoof according to the actual damaged surface.
Never automatically select frontRoof.

TIN HOUSE WALLS:
- Component: walls
- The walls component contains front, back, left and right walls.
- Front wall is centred around Z = 1.1.
- Back wall is centred around Z = -1.1.
- Left and right walls are centred around X = -1.83 and X = 1.83.
- Wall height is approximately 1.7 units.
- Use the damage analysis surface to identify the correct wall.
- Place damage on the actual wall surface, not inside its volume.

PLASTIC HOUSE:

Available components:
- frontPanel
- backPanel
- leftSidePanel
- rightSidePanel

Use the component corresponding to the damaged surface.
Place damage directly on the panel surface.
Do not place geometry outside the panel boundaries.
Use the same component and position for related repair geometry.

MUD HOUSE:

MUD WALL:
- Component: mudWall
- The wall is approximately 1.7 units tall.
- The wall is cylindrical.
- Place damage directly on the visible wall surface.
- Use the analysis location and surface to determine its position.
- Do not place geometry inside the wall.

THATCHED ROOF:
- Component: thatchedRoof
- The roof is cone-shaped.
- Place damage directly on the visible roof surface.
- Use the analysis location to select the correct position.
- Do not place geometry inside the roof.


DAMAGE-SPECIFIC INSTRUCTIONS:

1. TIN SHEET HOUSE — WALL CRACK
For tin house walls:
- Front wall: z = 1.18, rotation_y = 0.
- Back wall: z = -1.18, rotation_y = PI.
- Right wall: x = 1.90, rotation_y = PI/2.
- Left wall: x = -1.90, rotation_y = -PI/2.
- Choose one wall and place the crack slightly outside its surface.
- Keep x and z within the selected wall's dimensions.

- Component: walls.
- Generate original damage with target="damage".
- Represent the crack as a narrow, irregular dark shape.
- Use a plane or custom_mesh.
- Place it directly on the exterior surface of the affected wall.
- Select the correct front, back, left or right wall using the damage analysis.
- Keep the crack within the wall boundaries.
- Do not create a large hole or replace the entire wall.



2. PLASTIC SHEET HOUSE — TORN PLASTIC

- Select the correct component:
  frontPanel, backPanel, leftSidePanel or rightSidePanel.

- Generate original damage with target="damage".
- Represent a localized tear using an irregular dark opening,
  a jagged tear, or a partially detached plastic edge.
- Use custom_mesh for irregular tear shapes, or plane for
  simpler localized damage.
- Keep the tear within the selected panel boundaries.
- Do not cover or replace the entire panel.
- Preserve all undamaged plastic and wooden frame geometry.

PANEL GEOMETRY AND POSITIONING:

1. FRONT PANEL:
   - Component: frontPanel.
   - Triangular panel width: 2.7.
   - Height: 2.3.
   - Surface lies in the XY plane.
   - Surface position: z = 1.1.
   - Keep the tear inside the triangular boundary.

2. BACK PANEL:
   - Component: backPanel.
   - Triangular panel width: 2.7.
   - Height: 2.3.
   - Surface position: z = -1.1.
   - The panel is rotated 180 degrees around the Y axis.
   - Keep the tear inside the triangular boundary.

3. LEFT SIDE PANEL and 4. RIGHT SIDE PANEL:
   - Components: leftSidePanel and rightSidePanel.
   - The plastic surface is the component's local XZ plane (y = 0).
   - Local +y points out of the house (away from the plastic).
   - x runs along the slope, from -1.43 to 1.43.
   - z runs along the length of the shelter, from -1.3 to 1.3.
   - Place damage at y = 0.06 with rotation [0, 0, 0].
   - A "plane" with rotation [0, 0, 0] is laid flat on this surface
     automatically. Do not stand it upright.
   - For a box on a side panel, make the thin side the y dimension.
   - For custom_mesh, put the shape in the XZ plane (y near 0).
   - Keep the tear within the rectangular sloping panel.

FRONT PANEL AND BACK PANEL POSITIONS:
   - The surface is the local XY plane (z = 0), facing +z.
   - Keep x within +-1.7 * (1 - y / 2.3) so the shape stays inside the
     triangle, and y between 0 and 2.3.
   - Use z = 0.02 and rotation [0, 0, 0].

SURFACE PLACEMENT:
   - Every damage and repair shape must lie ON the house surface it
     belongs to, never in the air, inside a wall or beyond an edge.
   - The server moves any shape that is off the surface onto the nearest
     point of it, so estimate the location from the photo and keep the
     shape small enough to fit.

DAMAGE APPEARANCE:

- Make the tear visibly irregular, not a perfect rectangle.
- Use a dark material to represent the opening.
- For a partially detached sheet, small irregular plastic
  fragments may be added near the tear.
- Position all damage geometry in the selected component's
  local coordinate system.
- Match the orientation of the original plastic surface.
- Do not damage the wooden frame unless explicitly supported
  by the analysis.



3. MUD HOUSE — BROKEN THATCHED ROOF

- Component: thatchedRoof.
- Generate original damage using target="damage".
- Represent a localized missing, torn, or broken thatch region.
- Use custom_mesh or suitable geometry with a dark,
  exposed underlying-roof appearance.
- Place damage directly on the exterior sloping conical surface.
- The roof cone has:
  - Base radius: approximately 2.05.
  - Height: approximately 1.35.
  - Centre position: [0, 2.3, 0].
- Select a localized damage position based on the observed image.
- Keep the damage within the roof's sloping surface.
- Account for the cone's changing radius when calculating
  the surface position.
- Orient the damage geometry to follow the local roof surface.
- Make the damaged region visibly irregular rather than
  a simple rectangular patch.
- Preserve all undamaged thatch geometry.
- Do not replace or cover the entire roof.
- Generate repair geometry separately using target="repair"
  only when supported by the repair plan.
- Do not imply that critical structural roof damage has
  been safely repaired without professional inspection.


4. MUD HOUSE — WALL CRACK

- The wall is cylindrical.
- Choose an angle around the cylinder.
- Calculate the surface position using:
  x = radius * sin(angle)
  z = radius * cos(angle)
- Radius varies from approximately 1.55 at the bottom
  to 1.45 at the top.
- Use rotation_y = angle.
- Position the crack slightly outside the cylindrical surface.
- Keep the crack within the wall's vertical boundaries.

- Component: mudWall.
- Generate original damage with target="damage".
- Represent the crack as a narrow, irregular dark shape.
- Use a plane or custom_mesh.
- Position it on the cylindrical exterior wall surface.
- Account for the curvature of the wall.
- Do not place the crack inside the wall.
- Do not create a large hole.

REPAIR GEOMETRY:

- Generate repair geometry separately with target="repair".
- Only generate repairs explicitly supported by the repair plan.
- Use the same component and affected region as the original damage.
- The repair MUST reuse the exact same "position" and "rotation"
  values as the damage it covers (copy them, do not recompute them).
  The server also snaps every repair onto its damage, so the repair
  is always drawn over the problem, never beside it.
- Make the repair larger than the damage so that it fully covers it.
- For custom_mesh, keep the vertices centred around [0, 0, 0] and
  express where the shape is only through "position". Do not offset
  the vertices to the damage location while leaving position at zero.
- Preserve the original damage underneath the repair visualization.
- Do not claim that a structural problem has been safely repaired.
- Do not generate a repair overlay if professional inspection is required
  and the repair plan does not support a safe visualization.


OUTPUT REQUIREMENTS:

Return only a valid JSON object matching GeometryRepairPlan.

Every modification MUST contain:
- component
- target
- operation
- geometry
- reason

The target must be either "damage" or "repair".

Do not include Markdown, explanations, or code fences.



STRICT OUTPUT REQUIREMENTS:

Return exactly one JSON object.

The top-level object MUST contain:
- house_type
- visualization_notes
- modifications

house_type must be one of:
- tin
- plastic
- mud

Every modification MUST contain:
- component
- target
- operation
- geometry
- reason

The geometry object MUST contain:
- type
- position
- rotation
- material

Geometry rules:
- material MUST be a plain string.
- Never return material objects.
- position MUST contain exactly 3 numbers.
- rotation MUST contain exactly 3 numbers.
- dimensions MUST match the selected geometry type.
- Use positive dimensions.
- Use only supported material names:
  wood, mud, tin, rust, new, tape, tarp, plastic, straw, dung, dark, screw.

PLASTIC HOUSE EXAMPLE:

For a puncture on the front-left section of a plastic shelter,
generate a damage modification on frontPanel and a separate
repair modification on frontPanel.

Use this structure as a reference:


{{
  "house_type": "plastic",
  "visualization_notes": "A localized puncture on the front plastic panel with a protective patch shown in the repaired state.",
  "modifications": [
    {{
      "component": "frontPanel",
      "target": "damage",
      "operation": "add_geometry",
      "geometry": {{
        "type": "plane",
        "dimensions": [0.4, 0.4, 0.01],
        "position": [-0.45, 0.9, 0],
        "rotation": [0, 0, 0],
        "material": "dark"
      }},
      "reason": "Visualize the original puncture."
    }},
    {{
      "component": "frontPanel",
      "target": "repair",
      "operation": "add_geometry",
      "geometry": {{
        "type": "plane",
        "dimensions": [0.65, 0.65, 0.01],
        "position": [-0.45, 0.9, 0],
        "rotation": [0, 0, 0],
        "material": "plastic"
      }},
      "reason": "Visualize a plastic patch covering the puncture."
    }}
  ]
}}


IMPORTANT:
- The example is illustrative, not a fixed output.
- Select the component using the actual damage surface.
- Do not copy example coordinates blindly.
- Never use custom Three.js material properties.
- Never omit required top-level fields.
- Never omit the reason field.
- Never return Markdown or explanations outside the JSON.


"""


def generate_with_gemini(prompt: str) -> GeometryRepairPlan:

    response = get_gemini_client().models.generate_content(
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

    response = get_groq_client().chat.completions.create(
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