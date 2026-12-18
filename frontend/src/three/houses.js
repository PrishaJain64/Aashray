import * as THREE from "three";

import { materials as M } from "./materials.js";

import {
    add,
    bx,
    beam,
    sheet
} from "./geometry.js";


export function tinHouse(model) {

    // Front and back walls
    bx(3.8, 1.7, 0.14, M.mud, [0, 0.85, 1.1], model);
    bx(3.8, 1.7, 0.14, M.mud, [0, 0.85, -1.1], model);

    // Side walls and wooden supports
    for (const x of [-1.83, 1.83]) {

        bx(0.14, 1.7, 2.2, M.mud, [x, 0.85, 0], model);

        beam([x, 1.75, 1.35], [x, 2.9, 0], 0.11, M.wood, model);

        beam([x, 1.75, -1.35], [x, 2.9, 0], 0.11, M.wood, model);

        beam([x, 1.75, -1.3], [x, 1.75, 1.3], 0.11, M.wood, model);

        beam([x, 1.75, 0], [x, 2.9, 0], 0.1, M.wood, model);
    }

    // Door
    bx(0.72, 1.25, 0.04, M.dark, [0.55, 0.63, 1.19], model);

    // Horizontal roof supports
    for (const z of [-0.95, 0, 0.95]) {

        const y = 2.95 - Math.abs(z) * 0.57 - 0.11;

        beam([-2.1, y, z], [2.1, y, z], 0.09, M.wood, model);
    }

    // Roof slopes
    const front = slope(model, 1);
    const back = slope(model, -1);

    const L = 1.75;
    const W = 0.72;

    for (let i = 0; i < 6; i++) {

        const x = -2.16 + i * W;

        const material = i % 2 ? M.rust : M.tin;

        const lift = i % 2 * 0.012;

        // Back roof
        sheet(back, material, x, x + W + 0.04, 0, L, lift);

        // Front roof
        sheet(front, material, x, x + W + 0.04, 0, L, lift);
    }

    // Roof ridge caps
    bx(4.4, 0.05, 0.26, M.tin, [0, 3.01, 0.1], model, [0.52, 0, 0]);

    bx(4.4, 0.05, 0.26, M.tin, [0, 3.01, -0.1], model, [-0.52, 0, 0]);
}


// Creates a sloped roof group
function slope(model, sign) {

    const group = new THREE.Group();

    group.position.set(0, 2.95, 0);

    group.rotation.order = "YXZ";

    group.rotation.y = sign > 0 ? 0 : Math.PI;

    group.rotation.x = 0.52;

    model.add(group);

    return group;
}



export function plasticHouse(model) {
    const halfWidth = 1.35;
    const height = 2.3;
    const halfDepth = 1.1;
    const beamThickness = 0.09;

    // Exact slope length and angle from the beam geometry
    const slopeLength = Math.hypot(halfWidth, height); // ~2.667
    const slopeAngle = Math.atan2(halfWidth, height);  // ~0.53 rad
    const depth = halfDepth * 2;                       // 2.2

    // Four corner supports
    for (const x of [-halfWidth, halfWidth]) {
        for (const z of [-halfDepth, halfDepth]) {
            beam(
                [x, 0, z],
                [0, height, z],
                beamThickness,
                M.wood,
                model
            );
        }
    }

    // Ridge support
    beam(
        [0, height, -halfDepth],
        [0, height, halfDepth],
        beamThickness,
        M.wood,
        model
    );

    // Side plastic sheets (aligned flush with the sloped beams)
    const offset = 0.05; // Slight outward nudge to prevent z-fighting with the wood
    for (const sign of [-1, 1]) {
        const side = new THREE.Group();
        side.position.set(
            sign * (halfWidth / 2 + Math.cos(slopeAngle) * offset),
            height / 2 + Math.sin(slopeAngle) * offset,
            0
        );
        side.rotation.z = sign * slopeAngle;
        model.add(side);

        const panel = new THREE.Mesh(
            new THREE.PlaneGeometry(depth, slopeLength, 20, 20),
            M.plastic
        );
        panel.rotation.y = Math.PI / 2;
        panel.castShadow = true;
        panel.receiveShadow = true;

        side.add(panel);
    }

    // Triangular front and back coverings matching the A-frame
    const triangleShape = new THREE.Shape();
    triangleShape.moveTo(-halfWidth, 0);
    triangleShape.lineTo(halfWidth, 0);
    triangleShape.lineTo(0, height);
    triangleShape.closePath();

    const endGeo = new THREE.ShapeGeometry(triangleShape);

    // Front covering
    const front = new THREE.Mesh(endGeo, M.plastic);
    front.position.set(0, 0, halfDepth);
    front.castShadow = true;
    front.receiveShadow = true;
    model.add(front);

    // Back covering
    const back = new THREE.Mesh(endGeo, M.plastic);
    back.position.set(0, 0, -halfDepth);
    back.rotation.y = Math.PI;
    back.castShadow = true;
    back.receiveShadow = true;
    model.add(back);
}



export function mudHouse(model) {

    // Cylindrical mud walls
    add(
        new THREE.CylinderGeometry(1.45, 1.55, 1.7, 48),
        M.mud,
        [0, 0.85, 0],
        model
    );

    // Thatched roof
    add(
        new THREE.ConeGeometry(2.05, 1.35, 48, 1, true),
        M.straw,
        [0, 2.3, 0],
        model
    );

    // Wooden roof supports
    for (let i = 0; i < 22; i++) {

        const angle = i / 22 * Math.PI * 2;

        beam(
            [0, 2.99, 0],
            [
                Math.sin(angle) * 2.07,
                1.62,
                Math.cos(angle) * 2.07
            ],
            0.03,
            M.dung,
            model
        );
    }

    // Black material for door & window
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

    // Door position and orientation
    const doorAngle = -0.45;
    const doorRadius = 1.53;
    const doorX = Math.sin(doorAngle) * doorRadius;
    const doorZ = Math.cos(doorAngle) * doorRadius;

    // Door frame
    bx(
        0.76, 1.3, 0.12,
        M.wood,
        [doorX, 0.65, doorZ],
        model,
        [0, doorAngle, 0]
    );

    // Door panel (pushed outward along the door's normal)
    const doorPanelOffset = 0.05;
    bx(
        0.58, 1.12, 0.04,
        blackMat,
        [
            doorX + Math.sin(doorAngle) * doorPanelOffset,
            0.58,
            doorZ + Math.cos(doorAngle) * doorPanelOffset
        ],
        model,
        [0, doorAngle, 0]
    );

    // Window position
    const windowAngle = 1.05;
    const windowRadius = 1.53;
    const windowX = Math.sin(windowAngle) * windowRadius;
    const windowZ = Math.cos(windowAngle) * windowRadius;

    // Wooden window frame
    bx(
        0.75, 0.65, 0.12,
        M.wood,
        [windowX, 1.12, windowZ],
        model,
        [0, windowAngle, 0]
    );

    // Window opening / black interior (pushed outward along the window's normal)
    const windowPanelOffset = 0.05;
    bx(
        0.57, 0.47, 0.04,
        blackMat,
        [
            windowX + Math.sin(windowAngle) * windowPanelOffset,
            1.12,
            windowZ + Math.cos(windowAngle) * windowPanelOffset
        ],
        model,
        [0, windowAngle, 0]
    );

    // Window crossbars (pushed further outward so they sit in front of the black opening)
    const crossbarOffset = 0.075;
    bx(
        0.035, 0.47, 0.025,
        M.wood,
        [
            windowX + Math.sin(windowAngle) * crossbarOffset,
            1.12,
            windowZ + Math.cos(windowAngle) * crossbarOffset
        ],
        model,
        [0, windowAngle, 0]
    );

    bx(
        0.57, 0.035, 0.025,
        M.wood,
        [
            windowX + Math.sin(windowAngle) * crossbarOffset,
            1.12,
            windowZ + Math.cos(windowAngle) * crossbarOffset
        ],
        model,
        [0, windowAngle, 0]
    );
}