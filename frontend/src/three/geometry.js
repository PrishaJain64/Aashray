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