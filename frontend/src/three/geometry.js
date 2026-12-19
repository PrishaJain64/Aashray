import * as THREE from "three";
import { materials } from "./materials.js";

export function add(geometry, material, position, parent, rotation) {
    const object = new THREE.Mesh(geometry, material);

    object.position.set(...position);

    if (rotation) {
        object.rotation.set(...rotation);
    }

    object.castShadow = true;
    object.receiveShadow = true;

    parent.add(object);

    return object;
}

export function bx(width, height, depth, material, position, parent, rotation) {
    return add(
        new THREE.BoxGeometry(width, height, depth),
        material,
        position,
        parent,
        rotation
    );
}

export function beam(a, b, thickness, material = materials.wood, parent) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);

    const object = bx(
        thickness,
        thickness,
        A.distanceTo(B),
        material,
        A.clone().add(B).multiplyScalar(0.5).toArray(),
        parent
    );

    object.lookAt(B);

    return object;
}

export function sheet(
    parent,
    material,
    x0,
    x1,
    v0,
    v1,
    lift = 0,
    edge
) {
    const width = x1 - x0;
    const height = v1 - v0;

    const geometry = new THREE.PlaneGeometry(
        width,
        height,
        Math.max(4, Math.round(width * 40)),
        12
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i) + (x0 + x1) / 2;

        let z = positions.getZ(i) + (v0 + v1) / 2;

        if (edge) {
            z += edge(x, (z - v0) / height);
        }

        positions.setXYZ(
            i,
            x,
            lift + Math.sin(x * Math.PI * 2 / 0.22) * 0.032,
            z
        );
    }

    geometry.computeVertexNormals();

    return add(
        geometry,
        material,
        [0, 0, 0],
        parent
    );
}


export function damagedSheet(
    parent,
    material,
    x0,
    x1,
    v0,
    v1,
    lift = 0,
    damagePosition = [0, 0.8],
    holeWidth = 0.35,
    holeHeight = 0.35
) {
    const width = x1 - x0;
    const height = v1 - v0;

    const centerX = (x0 + x1) / 2;
    const centerZ = (v0 + v1) / 2;

    // Convert AI roof-local coordinates into sheet-local coordinates.
    const holeX = damagePosition[0] - centerX;
    const holeZ = damagePosition[1] - centerZ;

    const shape = new THREE.Shape();

    shape.moveTo(-width / 2, -height / 2);
    shape.lineTo(width / 2, -height / 2);
    shape.lineTo(width / 2, height / 2);
    shape.lineTo(-width / 2, height / 2);
    shape.closePath();

    // Create an irregular opening at the AI-selected position.
    const hole = new THREE.Path();

    const points = [
        [-0.5, -0.25],
        [-0.2, -0.5],
        [0.25, -0.4],
        [0.5, -0.1],
        [0.35, 0.25],
        [0.1, 0.5],
        [-0.3, 0.4],
        [-0.5, 0.1]
    ];

    points.forEach(([px, pz], index) => {
        const x = holeX + px * holeWidth;
        const z = holeZ + pz * holeHeight;

        if (index === 0) {
            hole.moveTo(x, z);
        } else {
            hole.lineTo(x, z);
        }
    });

    hole.closePath();
    shape.holes.push(hole);

    const geometry = new THREE.ShapeGeometry(shape, 12);
    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i) + centerX;
        const z = positions.getZ(i) + centerZ;

        positions.setXYZ(
            i,
            x,
            lift + Math.sin(x * Math.PI * 2 / 0.22) * 0.032,
            z
        );
    }

    geometry.computeVertexNormals();

    return add(geometry, material, [0, 0, 0], parent);
}
export function crack(
    parent,
    position,
    rotation = [0, 0, 0],
    length = 0.8,
    thickness = 0.025,
    material = materials.dark
) {
    const shape = new THREE.Shape();

    const halfLength = length / 2;
    const halfThickness = thickness / 2;

    const left = [
        [-halfThickness, -halfLength],
        [-halfThickness * 0.5, -halfLength * 0.65],
        [-halfThickness * 1.5, -halfLength * 0.3],
        [-halfThickness * 0.5, 0],
        [-halfThickness * 1.5, halfLength * 0.3],
        [-halfThickness * 0.5, halfLength * 0.65],
        [-halfThickness, halfLength]
    ];

    const right = [
        [halfThickness, halfLength],
        [halfThickness * 0.5, halfLength * 0.65],
        [halfThickness * 1.5, halfLength * 0.3],
        [halfThickness * 0.5, 0],
        [halfThickness * 1.5, -halfLength * 0.3],
        [halfThickness * 0.5, -halfLength * 0.65],
        [halfThickness, -halfLength]
    ];

    shape.moveTo(...left[0]);

    left.slice(1).forEach(point => {
        shape.lineTo(...point);
    });

    right.forEach(point => {
        shape.lineTo(...point);
    });

    shape.closePath();

    const geometry = new THREE.ShapeGeometry(shape);

    return add(
        geometry,
        material,
        position,
        parent,
        rotation
    );
}