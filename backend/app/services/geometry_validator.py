import math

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


# ---------------------------------------------------------------------------
# Shared coordinates for damage and repair
#
# The AI is asked to describe the damage and its repair as two separate
# modifications, but it often gives them slightly different positions or
# rotations, so the repair lands beside the problem instead of on it.
# align_repairs_to_damage() fixes that on the server: every repair is moved
# onto the damage it belongs to, using the damage's own coordinates.
# ---------------------------------------------------------------------------

def _rotate(vector, rotation):
    """Rotate a vector by Euler angles in three.js 'XYZ' order (matrix = Rx.Ry.Rz)."""

    x, y, z = vector
    rx, ry, rz = rotation

    x, y = x * math.cos(rz) - y * math.sin(rz), x * math.sin(rz) + y * math.cos(rz)
    x, z = x * math.cos(ry) + z * math.sin(ry), -x * math.sin(ry) + z * math.cos(ry)
    y, z = y * math.cos(rx) - z * math.sin(rx), y * math.sin(rx) + z * math.cos(rx)

    return [x, y, z]


def _local_centre(geometry):
    """Centre of a custom mesh in its own frame (the AI sometimes puts the
    whole shape far from [0, 0, 0] and leaves position at zero)."""

    if geometry.type != "custom_mesh" or not geometry.vertices:
        return [0.0, 0.0, 0.0]

    return [
        (min(v[i] for v in geometry.vertices)
         + max(v[i] for v in geometry.vertices)) / 2
        for i in range(3)
    ]


def _anchor(geometry):
    """Where the shape visibly sits inside its component."""

    offset = _rotate(_local_centre(geometry), geometry.rotation)

    return [p + o for p, o in zip(geometry.position, offset)]


def _distance(a, b):
    return math.dist(a, b)


def align_repairs_to_damage(plan: GeometryRepairPlan):
    """Give each repair the same position and rotation as the damage it covers.

    Damage and repairs are matched per component: in order when there are as
    many repairs as damages, otherwise each repair goes to the nearest damage.
    The main repair (the first one listed) for a damage is placed exactly on it (same rotation, same
    centre). Any extra repair pieces for that damage (tape strips, fasteners)
    are moved by the same amount so they keep their layout around the patch.
    """

    by_component = {}
    primaries = set()

    for modification in plan.modifications:

        geometry = modification.geometry

        if geometry is None or modification.operation == "remove_geometry":
            continue

        try:
            if len(geometry.position) != 3 or len(geometry.rotation) != 3:
                continue
            _anchor(geometry)
        except (TypeError, ValueError, IndexError):
            continue

        slot = by_component.setdefault(
            modification.component, {"damage": [], "repair": []}
        )
        slot[modification.target].append(modification)

    for slot in by_component.values():

        damages, repairs = slot["damage"], slot["repair"]

        if not damages or not repairs:
            continue

        groups = {id(d): [] for d in damages}

        if len(damages) == len(repairs):
            for damage, repair in zip(damages, repairs):
                groups[id(damage)].append(repair)
        else:
            for repair in repairs:
                nearest = min(
                    damages,
                    key=lambda d: _distance(
                        _anchor(d.geometry), _anchor(repair.geometry)
                    )
                )
                groups[id(nearest)].append(repair)

        for damage in damages:

            group = groups[id(damage)]

            if not group:
                continue

            target = _anchor(damage.geometry)

            # The main repair is the first one listed for this damage.
            primary = group[0]

            shift = [t - a for t, a in zip(target, _anchor(primary.geometry))]

            for repair in group:

                if repair is primary:
                    continue

                repair.geometry.position = [
                    round(p + d, 4)
                    for p, d in zip(repair.geometry.position, shift)
                ]

            # Primary repair: same orientation as the damage, same centre.
            primaries.add(id(primary))
            primary.geometry.rotation = list(damage.geometry.rotation)

            offset = _rotate(
                _local_centre(primary.geometry),
                primary.geometry.rotation
            )

            primary.geometry.position = [
                round(t - o, 4) for t, o in zip(target, offset)
            ]

    return primaries


# ---------------------------------------------------------------------------
# Placing damage and repairs ON the model
#
# The AI knows roughly where the damage is, but its numbers often fall off the
# model (a patch floating beside the shelter, inside a wall, past the roof
# edge). place_on_surfaces() takes the AI's rough position and puts every shape
# on the real surface of its component, facing outwards, inside the surface's
# edges. All sizes are in the component's local frame, matching the 3D model
# built in frontend/static/js/main.js.
#
#   roof        tin roof sheet     XZ plane, x -2.2..2.2 along the ridge,
#                                  z 0..1.75 down the slope, +y outwards
#   side_panel  plastic side       XZ plane, x along the slope (+-1.43),
#                                  z along the length (+-1.3), +y outwards
#   end_panel   plastic front/back XY plane, triangle (base 3.4, height 2.3), +z outwards
#   tin_wall    tin house walls    four outer faces at z = +-1.17, x = +-1.90
#   mud_wall    mud hut cylinder   radius 1.55 (bottom) .. 1.45 (top), height 1.7
#   thatch      mud hut cone       base radius 2.05, height 1.35, centred on y = 0
# ---------------------------------------------------------------------------

SURFACE_KINDS = {
    "tin": {"frontRoof": "roof", "backRoof": "roof", "walls": "tin_wall"},
    "plastic": {
        "leftSidePanel": "side_panel",
        "rightSidePanel": "side_panel",
        "frontPanel": "end_panel",
        "backPanel": "end_panel"
    },
    "mud": {"mudWall": "mud_wall", "thatchedRoof": "thatch"}
}

# Surfaces that lie in the local XZ plane (the 3D model lays a plain "plane"
# with zero rotation flat onto them). The others lie in the local XY plane.
FLAT_KINDS = {"roof", "side_panel"}

# Shapes that have a front face and so get the surface's orientation.
PLANAR_TYPES = {"plane", "box", "custom_mesh"}

STANDOFF = 0.01        # how far a shape floats off a hard surface
ROOF_LIFT = 0.06       # clears the corrugation of a tin sheet / wobble of plastic


def _clamp(value, low, high):
    if low > high:
        return (low + high) / 2
    return min(max(value, low), high)


def _thin_axis(sizes):
    """Index of the axis a flat shape is thin in, or None for a solid shape."""

    order = sorted(range(3), key=lambda i: sizes[i])

    return order[0] if sizes[order[0]] < 0.5 * sizes[order[1]] else None


def _normalise(geometry, flat):
    """Bring a flat shape into the surface's frame, centred on its position.

    The thin axis of the shape becomes the surface normal (y on XZ surfaces,
    z on XY surfaces), and custom meshes are re-centred so the AI cannot hide
    the real location in the vertices. The shape does not move: its visible
    centre stays where the AI put it.
    """

    target = 1 if flat else 2

    if geometry.type == "custom_mesh":

        vertices = geometry.vertices
        low = [min(v[i] for v in vertices) for i in range(3)]
        high = [max(v[i] for v in vertices) for i in range(3)]
        centre = [(a + b) / 2 for a, b in zip(low, high)]
        thin = _thin_axis([b - a for a, b in zip(low, high)])

        shifted = [[v[i] - centre[i] for i in range(3)] for v in vertices]

        if thin is not None and thin != target:
            for v in shifted:
                v[thin], v[target] = v[target], v[thin]

        offset = _rotate(centre, geometry.rotation)

        geometry.vertices = [[round(c, 4) for c in v] for v in shifted]
        geometry.position = [
            round(p + o, 4) for p, o in zip(geometry.position, offset)
        ]

    elif geometry.type in ("plane", "box"):

        d = list(geometry.dimensions)
        thin = _thin_axis(d)

        if thin is not None:
            a, b = [d[i] for i in range(3) if i != thin]
            # A plane is built in XY and laid flat afterwards, so its two
            # size values always come first.
            if geometry.type == "plane" or not flat:
                geometry.dimensions = [a, b, d[thin]]
            else:
                geometry.dimensions = [a, d[thin], b]


def _footprint(geometry, flat):
    """Half-size of the shape along the surface's two directions."""

    d = geometry.dimensions or []

    if geometry.type == "custom_mesh":
        axes = (0, 2 if flat else 1)
        return tuple(
            (max(v[i] for v in geometry.vertices)
             - min(v[i] for v in geometry.vertices)) / 2
            for i in axes
        )

    if geometry.type == "plane":
        return d[0] / 2, d[1] / 2

    if geometry.type == "box":
        return (d[0] / 2, d[2] / 2) if flat else (d[0] / 2, d[1] / 2)

    if geometry.type == "sphere":
        return d[0], d[0]

    if geometry.type == "cylinder":
        return max(d[0], d[1]), d[2] / 2

    if geometry.type == "cone":
        return d[0], d[1] / 2

    return 0.1, 0.1


def _euler_from_axes(ex, ey, ez):
    """three.js 'XYZ' Euler angles for a rotation given by its three axes."""

    m11, m12, m13 = ex[0], ey[0], ez[0]
    m22, m23 = ey[1], ez[1]
    m32, m33 = ey[2], ez[2]

    y = math.asin(max(-1.0, min(1.0, m13)))

    if abs(m13) < 0.9999999:
        x = math.atan2(-m23, m33)
        z = math.atan2(-m12, m11)
    else:
        x = math.atan2(m32, m22)
        z = 0.0

    return [x, y, z]


def _surface_pose(kind, geometry, anchor, hint_rotation):
    """Position and rotation that put a shape centred near `anchor` on its surface."""

    x, y, z = anchor
    flat = kind in FLAT_KINDS
    ha, hb = _footprint(geometry, flat)

    if kind == "roof":
        return (
            [_clamp(x, -2.16 + ha, 2.16 - ha), ROOF_LIFT,
             _clamp(z, hb, 1.75 - hb)],
            [0, 0, 0]
        )

    if kind == "side_panel":
        return (
            [_clamp(x, -1.43 + ha, 1.43 - ha), ROOF_LIFT,
             _clamp(z, -1.3 + hb, 1.3 - hb)],
            [0, 0, 0]
        )

    if kind == "end_panel":
        py = _clamp(y, hb + 0.03, 2.3 - hb - 0.1)

        # Slide down until the whole shape fits inside the triangle.
        while py > hb + 0.03 and 1.7 * (1 - (py + hb) / 2.3) - ha < 0:
            py -= 0.05

        room = max(0.0, 1.7 * (1 - (py + hb) / 2.3) - ha)

        return [_clamp(x, -room, room), py, 0.02], [0, 0, 0]

    if kind == "tin_wall":
        faces = {
            "front": abs(z - 1.18),
            "back": abs(z + 1.18),
            "right": abs(x - 1.90),
            "left": abs(x + 1.90)
        }
        face = min(faces, key=faces.get)

        if faces[face] > 0.5:
            # Not close to any wall: trust the rotation the AI gave.
            hint = {
                "front": 0.0, "back": math.pi,
                "right": math.pi / 2, "left": -math.pi / 2
            }
            ry = hint_rotation[1]
            face = min(
                hint,
                key=lambda f: abs(math.atan2(
                    math.sin(ry - hint[f]), math.cos(ry - hint[f])
                ))
            )

        py = _clamp(y, hb + 0.02, 1.7 - hb - 0.02)

        if face in ("front", "back"):
            px = _clamp(x, -1.9 + ha, 1.9 - ha)
            if face == "front":
                return [px, py, 1.17 + STANDOFF], [0, 0, 0]
            return [px, py, -1.17 - STANDOFF], [0, math.pi, 0]

        pz = _clamp(z, -1.1 + ha, 1.1 - ha)
        if face == "right":
            return [1.90 + STANDOFF, py, pz], [0, math.pi / 2, 0]
        return [-1.90 - STANDOFF, py, pz], [0, -math.pi / 2, 0]

    angle = math.atan2(x, z) if math.hypot(x, z) > 0.2 else hint_rotation[1]

    if kind == "mud_wall":
        py = _clamp(y, hb + 0.05, 1.7 - hb - 0.05)
        r = 1.55 - 0.1 * py / 1.7 + 0.02

        return (
            [r * math.sin(angle), py, r * math.cos(angle)],
            [0, angle, 0]
        )

    if kind == "thatch":
        radius = math.hypot(x, z)

        # The radius tells where on the cone the shape is; fall back to y
        # (local, or world if the AI used world height) when it is near the axis.
        if 0.2 < radius <= 2.35:
            ly = 0.675 - radius * 1.35 / 2.05
        else:
            ly = y - 2.3 if y > 0.8 else y

        ly = _clamp(ly, -0.55, 0.45)
        r = 2.05 * (0.675 - ly) / 1.35

        slope = math.atan2(1.35, 2.05)
        s, c = math.sin(slope), math.cos(slope)
        sa, ca = math.sin(angle), math.cos(angle)

        normal = [s * sa, c, s * ca]
        across = [ca, 0.0, -sa]
        up_slope = [-c * sa, s, -c * ca]

        return (
            [r * sa + normal[0] * 0.03, ly + normal[1] * 0.03,
             r * ca + normal[2] * 0.03],
            _euler_from_axes(across, up_slope, normal)
        )

    raise ValueError("Unknown surface")


def place_on_surfaces(plan: GeometryRepairPlan):
    """Put damage and repairs on the surface of their component.

    1. Damage is moved onto the real surface (clamped inside its edges,
       turned to face outwards).
    2. Each repair is then placed on the damage it covers, so both share
       the same coordinates (see align_repairs_to_damage).
    3. Repair pieces that have no damage to follow, or are extra pieces
       around a patch, are moved onto the surface on their own.

    Anything that cannot be worked out is left as the AI wrote it; the
    normal validation below still applies.
    """

    kinds = SURFACE_KINDS.get(plan.house_type, {})
    on_surface = []

    for modification in plan.modifications:

        geometry = modification.geometry

        if (
            geometry is None
            or modification.operation == "remove_geometry"
            or modification.component not in kinds
        ):
            continue

        try:
            _normalise(geometry, kinds[modification.component] in FLAT_KINDS)
            on_surface.append(modification)
        except (TypeError, ValueError, IndexError):
            continue

    def snap(modification):
        geometry = modification.geometry
        kind = kinds[modification.component]

        try:
            position, rotation = _surface_pose(
                kind, geometry, _anchor(geometry), geometry.rotation
            )
        except (TypeError, ValueError, IndexError, ZeroDivisionError):
            return

        geometry.position = [round(v, 4) for v in position]

        if geometry.type in PLANAR_TYPES:
            geometry.rotation = [round(v, 4) for v in rotation]

    for modification in on_surface:
        if modification.target == "damage":
            snap(modification)

    primaries = align_repairs_to_damage(plan)

    for modification in on_surface:
        if modification.target == "repair" and id(modification) not in primaries:
            snap(modification)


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

    # Put damage on the real surface of the house, and every repair on top
    # of the damage it belongs to, before the coordinates are checked, so
    # both use the same position and it is on the model, not in the air.
    place_on_surfaces(plan)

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