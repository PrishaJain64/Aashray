
from app.groq_client import research_material_prices_groq
from app.schemas.repair import RepairPlan

sample_plan = RepairPlan.model_validate({
    "plans": [
        {
            "problem": "Small hole in tin roof",
            "severity": "low",
            "repair_options": [
                {
                    "title": "Temporary roof patch",
                    "approach": "Patch a small hole using a suitable roofing repair material.",
                    "affordability": "very_low_cost",
                    "difficulty": "professional",
                    "materials": [
                        {
                            "name": "Roofing sealant",
                            "purpose": "Seal a small leak",
                            "quantity_estimate": "1 tube"
                        },
                        {
                            "name": "Metal patch",
                            "purpose": "Cover the damaged area",
                            "quantity_estimate": "1 piece"
                        }
                    ],
                    "steps": [
                        "Have the damaged roof inspected before repair."
                    ],
                    "safety_precautions": [
                        "Do not climb onto an unstable roof."
                    ],
                    "limitations": [
                        "Not suitable for structural roof damage."
                    ],
                    "requires_professional": True
                }
            ],
            "safety_actions": [
                "Keep away from damaged roofing."
            ],
            "professional_help_required": False,
            "reason": "Small localised damage."
        }
    ],
    "overall_safety_note": "Seek professional help for unstable roofing."
})

result = research_material_prices_groq(sample_plan)

print(result.model_dump_json(indent=2))
