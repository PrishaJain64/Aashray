
from pydantic import BaseModel, Field, model_validator
from typing import Literal


class GeometryData(BaseModel):

    type: Literal[
        "box",
        "plane",
        "cylinder",
        "cone",
        "sphere",
        "custom_mesh"
    ]

    dimensions: list[float] | None = None

    position: list[float] = Field(
        default_factory=lambda: [0, 0, 0]
    )

    rotation: list[float] = Field(
        default_factory=lambda: [0, 0, 0]
    )

    material: Literal[
        "wood",
        "mud",
        "tin",
        "rust",
        "new",
        "tape",
        "tarp",
        "plastic",
        "straw",
        "dung",
        "dark",
        "screw"
    ]

    vertices: list[list[float]] | None = None
    faces: list[list[int]] | None = None

    @model_validator(mode="after")
    def validate_geometry(self):

        if len(self.position) != 3:
            raise ValueError(
                "Position must contain exactly 3 values"
            )

        if len(self.rotation) != 3:
            raise ValueError(
                "Rotation must contain exactly 3 values"
            )

        expected_dimensions = {
            "box": 3,
            "plane": 3,
            "cylinder": 3,
            "cone": 2,
            "sphere": 1
        }

        if self.type == "custom_mesh":

            if not self.vertices or not self.faces:
                raise ValueError(
                    "Custom mesh requires vertices and faces"
                )

            if len(self.vertices) > 500 or len(self.faces) > 500:
                raise ValueError("Custom mesh is too large")

            for vertex in self.vertices:
                if len(vertex) != 3:
                    raise ValueError(
                        "Each vertex must contain 3 values"
                    )

            for face in self.faces:

                if len(face) < 3:
                    raise ValueError(
                        "Each face must contain at least 3 indices"
                    )

                if any(
                    index < 0 or index >= len(self.vertices)
                    for index in face
                ):
                    raise ValueError(
                        "Face contains an invalid vertex index"
                    )

        else:

            expected = expected_dimensions[self.type]

            if self.dimensions is None:
                raise ValueError(
                    "Dimensions are required for this geometry"
                )

            if len(self.dimensions) != expected:
                raise ValueError(
                    f"{self.type} requires exactly "
                    f"{expected} dimensions"
                )

        return self


class GeometryModification(BaseModel):

    component: str

    target: Literal["damage", "repair"]

    operation: Literal[
        "add_geometry",
        "replace_component",
        "overlay_damage",
        "remove_geometry"
    ]

    geometry: GeometryData | None = None

    reason: str



class GeometryRepairPlan(BaseModel):

    house_type: Literal[
        "tin",
        "plastic",
        "mud"
    ]

    modifications: list[GeometryModification]

    visualization_notes: str
