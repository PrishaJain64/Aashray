
from app.schemas.geometry import GeometryRepairPlan


HOUSE_COMPONENTS = {
    "tin": {
        "frontRoof": {"box", "plane", "custom_mesh"},
        "backRoof": {"box", "plane", "custom_mesh"},
        "walls": {"box", "plane", "custom_mesh"},
        "woodenFrame": {"box", "cylinder", "custom_mesh"},
        "door": {"box", "plane"},
        "roofSupports": {"box", "cylinder"},
        "ridgeCaps": {"box", "plane"}
    },
    "plastic": {
        "woodenFrame": {"box", "cylinder", "custom_mesh"},
        "leftSidePanel": {"box", "plane", "custom_mesh"},
        "rightSidePanel": {"box", "plane", "custom_mesh"},
        "frontPanel": {"box", "plane", "custom_mesh"},
        "backPanel": {"box", "plane", "custom_mesh"}
    },
    "mud": {
        "mudWall": {"box", "plane", "cylinder", "custom_mesh"},
        "thatchedRoof": {"cone", "plane", "custom_mesh"},
        "woodenFrame": {"box", "cylinder", "custom_mesh"},
        "door": {"box", "plane"},
        "window": {"box", "plane"}
    }
}


MAX_DIMENSION = 5.0
MAX_POSITION = 5.0
MAX_VERTEX_COORDINATE = 5.0

MAX_MODIFICATIONS = 30
MAX_CUSTOM_VERTICES = 500
MAX_CUSTOM_FACES = 500


def validate_tin_roof_position(component, position):

    x, y, z = position

    if not (-2.2 <= x <= 2.2):
        raise ValueError(
            "Roof position is outside the horizontal bounds"
        )

    if not (0 <= z <= 1.75):
        raise ValueError(
            "Roof position is outside the slope bounds"
        )

    if not (-0.15 <= y <= 0.15):
        raise ValueError(
            "Position is too far from the roof surface"
        )


def validate_component_position(house_type, component, position):

    if house_type == "tin" and component in {
        "frontRoof",
        "backRoof"
    }:
        validate_tin_roof_position(component, position)


def validate_custom_mesh(geometry):

    if not geometry.vertices or not geometry.faces:
        raise ValueError(
            "Custom mesh data is incomplete"
        )

    if len(geometry.vertices) > MAX_CUSTOM_VERTICES:
        raise ValueError(
            "Too many custom mesh vertices"
        )

    if len(geometry.faces) > MAX_CUSTOM_FACES:
        raise ValueError(
            "Too many custom mesh faces"
        )

    for vertex in geometry.vertices:

        if len(vertex) != 3:
            raise ValueError(
                "Each custom mesh vertex must contain 3 coordinates"
            )

        if any(
            abs(value) > MAX_VERTEX_COORDINATE
            for value in vertex
        ):
            raise ValueError(
                "Custom mesh vertex exceeds permitted coordinates"
            )

    for face in geometry.faces:

        if len(face) < 3:
            raise ValueError(
                "Each custom mesh face must contain at least 3 indices"
            )

        if any(
            index < 0 or index >= len(geometry.vertices)
            for index in face
        ):
            raise ValueError(
                "Custom mesh face contains an invalid vertex index"
            )


def validate_geometry_plan(plan: GeometryRepairPlan):

    components = HOUSE_COMPONENTS.get(plan.house_type)

    if components is None:
        raise ValueError(
            "Unsupported house type"
        )

    if len(plan.modifications) > MAX_MODIFICATIONS:
        raise ValueError(
            "Too many geometry modifications"
        )

    expected_dimensions = {
        "box": 3,
        "plane": 3,
        "cylinder": 3,
        "cone": 2,
        "sphere": 1
    }

    for modification in plan.modifications:

        permitted_types = components.get(
            modification.component
        )

        if permitted_types is None:
            raise ValueError(
                f"Unknown component: {modification.component}"
            )

        if modification.operation == "remove_geometry":

            if modification.geometry is not None:
                raise ValueError(
                    "remove_geometry must not include new geometry"
                )

            continue

        geometry = modification.geometry

        if geometry is None:
            raise ValueError(
                f"Geometry required for {modification.operation}"
            )

        if geometry.type not in permitted_types:
            raise ValueError(
                f"{geometry.type} is not permitted for "
                f"{modification.component}"
            )

        if geometry.type == "custom_mesh":

            validate_custom_mesh(geometry)

        else:

            expected = expected_dimensions[geometry.type]

            if (
                geometry.dimensions is None
                or len(geometry.dimensions) != expected
            ):
                raise ValueError(
                    f"{geometry.type} requires exactly "
                    f"{expected} dimensions"
                )

        if geometry.dimensions is not None:

            if any(
                value <= 0 or value > MAX_DIMENSION
                for value in geometry.dimensions
            ):
                raise ValueError(
                    "Dimensions must be positive and at most 5 metres"
                )

        if any(
            abs(value) > MAX_POSITION
            for value in geometry.position
        ):
            raise ValueError(
                "Position exceeds permitted limits"
            )

        validate_component_position(
            plan.house_type,
            modification.component,
            geometry.position
        )

        if any(
            abs(value) > 6.2832
            for value in geometry.rotation
        ):
            raise ValueError(
                "Rotation exceeds permitted limits"
            )

    return plan
