
from app.schemas.geometry import (
    GeometryData,
    GeometryModification,
    GeometryRepairPlan
)

from app.services.geometry_validator import validate_geometry_plan


def test_valid_roof_patch():

    plan = GeometryRepairPlan(
        house_type="tin",
        modifications=[
            GeometryModification(
                component="frontRoof",
                operation="add_geometry",
                geometry=GeometryData(
                    type="box",
                    dimensions=[0.8, 0.03, 0.6],
                    position=[0.2, 0.05, 0.9],
                    material="new"
                ),
                reason="Test roof patch"
            )
        ],
        visualization_notes="Test"
    )

    validate_geometry_plan(plan)
    print("PASS: Valid roof patch accepted")


def test_invalid_component():

    plan = GeometryRepairPlan(
        house_type="tin",
        modifications=[
            GeometryModification(
                component="fakeRoof",
                operation="add_geometry",
                geometry=GeometryData(
                    type="box",
                    dimensions=[0.8, 0.03, 0.6],
                    material="new"
                ),
                reason="Test"
            )
        ],
        visualization_notes="Test"
    )

    try:
        validate_geometry_plan(plan)
        raise AssertionError("Invalid component was accepted")
    except ValueError:
        print("PASS: Invalid component rejected")


def test_invalid_geometry():

    plan = GeometryRepairPlan(
        house_type="mud",
        modifications=[
            GeometryModification(
                component="thatchedRoof",
                operation="add_geometry",
                geometry=GeometryData(
                    type="box",
                    dimensions=[0.5, 0.5, 0.5],
                    material="wood"
                ),
                reason="Test"
            )
        ],
        visualization_notes="Test"
    )

    try:
        validate_geometry_plan(plan)
        raise AssertionError("Invalid geometry was accepted")
    except ValueError:
        print("PASS: Invalid geometry rejected")


def test_invalid_roof_position():

    plan = GeometryRepairPlan(
        house_type="tin",
        modifications=[
            GeometryModification(
                component="frontRoof",
                operation="add_geometry",
                geometry=GeometryData(
                    type="box",
                    dimensions=[0.8, 0.03, 0.6],
                    position=[0.2, 0.5, 0.9],
                    material="new"
                ),
                reason="Test"
            )
        ],
        visualization_notes="Test"
    )

    try:
        validate_geometry_plan(plan)
        raise AssertionError("Invalid roof position was accepted")
    except ValueError:
        print("PASS: Invalid roof position rejected")


if __name__ == "__main__":
    test_valid_roof_patch()
    test_invalid_component()
    test_invalid_geometry()
    test_invalid_roof_position()

    print("\nAll geometry validator tests passed!")
