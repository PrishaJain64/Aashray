
from pydantic import BaseModel, Field


class MaterialPrice(BaseModel):
    material_name: str

    price_min: float | None = None
    price_max: float | None = None

    unit: str = Field(
        description="Unit used for pricing, such as kg, piece, metre or litre"
    )

    currency: str = "INR"

    availability: str = Field(
        description="Whether a reliable market price was found"
    )

    price_notes: str


class PriceResearchResult(BaseModel):
    location: str

    material_prices: list[MaterialPrice]

    research_notes: str
