
from decimal import Decimal

from app.schemas.cost import (
    CostCalculationRequest,
    CostCalculationResult,
    CostLine
)


def calculate_repair_cost(
    request: CostCalculationRequest
) -> CostCalculationResult:

    items = []

    total_min = Decimal("0")
    total_max = Decimal("0")

    for material in request.materials:

        line_min = material.quantity * material.price_min
        line_max = material.quantity * material.price_max

        total_min += line_min
        total_max += line_max

        items.append(
            CostLine(
                material_name=material.material_name,
                quantity=material.quantity,
                unit=material.unit,
                price_min=material.price_min,
                price_max=material.price_max,
                total_min=line_min,
                total_max=line_max
            )
        )

    return CostCalculationResult(
        location=request.location,
        items=items,
        total_min=total_min,
        total_max=total_max,
        note="Estimated material cost only. Labour, transport and additional expenses are not included."
    )
