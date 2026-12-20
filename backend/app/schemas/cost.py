
from decimal import Decimal
from pydantic import BaseModel, Field, model_validator


class CostItemInput(BaseModel):
    material_name: str
    quantity: Decimal = Field(gt=0)
    unit: str
    price_min: Decimal = Field(ge=0)
    price_max: Decimal = Field(ge=0)

    @model_validator(mode="after")
    def validate_price_range(self):
        if self.price_max < self.price_min:
            raise ValueError("Maximum price cannot be lower than minimum price")
        return self


class CostCalculationRequest(BaseModel):
    location: str = "India"
    materials: list[CostItemInput]


class CostLine(BaseModel):
    material_name: str
    quantity: Decimal
    unit: str
    price_min: Decimal
    price_max: Decimal
    total_min: Decimal
    total_max: Decimal


class CostCalculationResult(BaseModel):
    location: str
    items: list[CostLine]
    total_min: Decimal
    total_max: Decimal
    currency: str = "INR"
    note: str
