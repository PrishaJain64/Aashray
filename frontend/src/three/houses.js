
import * as THREE from "three";

import { materials as M } from "./materials.js";

import {
    add,
    bx,
    beam,
    sheet,
    damagedSheet,
    crack
} from "./geometry.js";


function createComponent(parent, name) {
    const group = new THREE.Group();
    group.name = name;
    parent.add(group);
    return group;
}


// ==========================================
// TIN SHEET HOUSE
// ==========================================

export function tinHouse(model) {

    const walls = createComponent(model, "walls");
    const supports = createComponent(model, "woodenFrame");
    const door = createComponent(model, "door");

    const frontRoof = slope(model, 1);
    frontRoof.name = "frontRoof";

    const backRoof = slope(model, -1);
    backRoof.name = "backRoof";

    const roofSupports = createComponent(model, "roofSupports");
    const ridgeCaps = createComponent(model, "ridgeCaps");

    // Front and back walls
    bx(3.8, 1.7, 0.14, M.mud, [0, 0.85, 1.1], walls);
    bx(3.8, 1.7, 0.14, M.mud, [0, 0.85, -1.1], walls);

    // Side walls and wooden supports
    for (const x of [-1.83, 1.83]) {

        bx(0.14, 1.7, 2.2, M.mud, [x, 0.85, 0], walls);

        beam([x, 1.75, 1.35], [x, 2.9, 0], 0.11, M.wood, supports);

        beam([x, 1.75, -1.35], [x, 2.9, 0], 0.11, M.wood, supports);

        beam([x, 1.75, -1.3], [x, 1.75, 1.3], 0.11, M.wood, supports);

        beam([x, 1.75, 0], [x, 2.9, 0], 0.1, M.wood, supports);
    }

    // Door
    bx(0.72, 1.25, 0.04, M.dark, [0.55, 0.63, 1.19], door);

    // Horizontal roof supports
    for (const z of [-0.95, 0, 0.95]) {

        const y = 2.95 - Math.abs(z) * 0.57 - 0.11;

        beam([-2.1, y, z], [2.1, y, z], 0.09, M.wood, roofSupports);
    }

    // Roof sheets
    const L = 1.75;
    const W = 0.72;

    for (let i = 0; i < 6; i++) {
        const x = -2.16 + i * W;

        const material = i % 2 ? M.rust : M.tin;
        const lift = i % 2 * 0.012;

        const backSheet = sheet(
            backRoof, material, x, x + W + 0.04, 0, L, lift
        );

        backSheet.userData = {
            roofSheet: true,
            x0: x,
            x1: x + W + 0.04,
            z0: 0,
            z1: L,
            lift
        };

        const frontSheet = sheet(
            frontRoof, material, x, x + W + 0.04, 0, L, lift
        );

        frontSheet.userData = {
            roofSheet: true,
            x0: x,
            x1: x + W + 0.04,
            z0: 0,
            z1: L,
            lift
        };
    }


    // Roof ridge caps
    bx(4.4, 0.05, 0.26, M.tin, [0, 3.01, 0.1], ridgeCaps, [0.52, 0, 0]);

    bx(4.4, 0.05, 0.26, M.tin, [0, 3.01, -0.1], ridgeCaps, [-0.52, 0, 0]);

    // Component registry
    model.userData.components = {
        walls,
        woodenFrame: supports,
        door,
        roofSupports,
        ridgeCaps,
        frontRoof,
        backRoof
    };

    // Named attachment points
    model.userData.anchors = {
        frontRoof,
        backRoof,
        walls,
        woodenFrame: supports,
        door
    };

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



// ==========================================
// PLASTIC SHEET SHELTER
// ==========================================


// ==========================================
// PLASTIC SHEET SHELTER
// ==========================================

export function plasticHouse(model) {

    const halfWidth = 1.35;
    const height = 2.3;
    const halfDepth = 1.1;
    const beamThickness = 0.09;

    const frame = createComponent(model, "woodenFrame");

    const leftSide = createComponent(model, "leftSidePanel");
    const rightSide = createComponent(model, "rightSidePanel");

    const frontPanel = createComponent(model, "frontPanel");
    const backPanel = createComponent(model, "backPanel");

    const slopeLength = Math.hypot(halfWidth, height);
    const slopeAngle = Math.atan2(halfWidth, height);
    const depth = halfDepth * 2;

    // Four corner supports
    for (const x of [-halfWidth, halfWidth]) {
        for (const z of [-halfDepth, halfDepth]) {

            beam(
                [x, 0, z],
                [0, height, z],
                beamThickness,
                M.wood,
                frame
            );
        }
    }

    // Ridge support
    beam(
        [0, height, -halfDepth],
        [0, height, halfDepth],
        beamThickness,
        M.wood,
        frame
    );

    // Side plastic sheets
    const offset = 0.05;

    for (const sign of [-1, 1]) {

        const side = sign < 0 ? leftSide : rightSide;

        side.position.set(
            sign * (halfWidth / 2 + Math.cos(slopeAngle) * offset),
            height / 2 + Math.sin(slopeAngle) * offset,
            0
        );

        side.rotation.z = sign * slopeAngle;

        const panel = new THREE.Mesh(
            new THREE.PlaneGeometry(depth, slopeLength, 20, 20),
            M.plastic
        );

        panel.userData.plasticPanel = "side";

        panel.rotation.y = Math.PI / 2;
        panel.castShadow = true;
        panel.receiveShadow = true;

        side.add(panel);
    }

    // Triangular front and back coverings
    const triangleShape = new THREE.Shape();

    triangleShape.moveTo(-halfWidth, 0);
    triangleShape.lineTo(halfWidth, 0);
    triangleShape.lineTo(0, height);
    triangleShape.closePath();

    const endGeo = new THREE.ShapeGeometry(triangleShape);

    // Front covering
    const front = new THREE.Mesh(endGeo, M.plastic);

    front.userData.plasticPanel = "front";

    front.position.set(0, 0, halfDepth);
    front.castShadow = true;
    front.receiveShadow = true;

    frontPanel.add(front);

    // Back covering
    const back = new THREE.Mesh(endGeo, M.plastic);

    back.userData.plasticPanel = "back";

    back.position.set(0, 0, -halfDepth);
    back.rotation.y = Math.PI;
    back.castShadow = true;
    back.receiveShadow = true;

    backPanel.add(back);

    model.userData.components = {
        woodenFrame: frame,
        leftSidePanel: leftSide,
        rightSidePanel: rightSide,
        frontPanel,
        backPanel
    };

    model.userData.anchors = {
        woodenFrame: frame,
        leftSidePanel: leftSide,
        rightSidePanel: rightSide,
        frontPanel,
        backPanel
    };
}




// ==========================================
// TRADITIONAL MUD HOUSE
// ==========================================

export function mudHouse(model) {

    const mudWall = createComponent(model, "mudWall");
    const thatchedRoof = createComponent(model, "thatchedRoof");
    const woodenFrame = createComponent(model, "woodenFrame");
    const door = createComponent(model, "door");
    const window = createComponent(model, "window");

    // Cylindrical mud walls
    add(
        new THREE.CylinderGeometry(1.45, 1.55, 1.7, 48),
        M.mud,
        [0, 0.85, 0],
        mudWall
    );

    // Thatched roof
    add(
        new THREE.ConeGeometry(2.05, 1.35, 48, 1, true),
        M.straw,
        [0, 2.3, 0],
        thatchedRoof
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
            woodenFrame
        );
    }

    const blackMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        roughness: 0.9
    });

    // Door
    const doorAngle = -0.45;
    const doorRadius = 1.53;

    const doorX = Math.sin(doorAngle) * doorRadius;
    const doorZ = Math.cos(doorAngle) * doorRadius;

    // Door frame
    bx(
        0.76, 1.3, 0.12,
        M.wood,
        [doorX, 0.65, doorZ],
        door,
        [0, doorAngle, 0]
    );

    // Door panel
    const doorPanelOffset = 0.05;

    bx(
        0.58, 1.12, 0.04,
        blackMat,
        [
            doorX + Math.sin(doorAngle) * doorPanelOffset,
            0.58,
            doorZ + Math.cos(doorAngle) * doorPanelOffset
        ],
        door,
        [0, doorAngle, 0]
    );

    // Window
    const windowAngle = 1.05;
    const windowRadius = 1.53;

    const windowX = Math.sin(windowAngle) * windowRadius;
    const windowZ = Math.cos(windowAngle) * windowRadius;

    // Wooden window frame
    bx(
        0.75, 0.65, 0.12,
        M.wood,
        [windowX, 1.12, windowZ],
        window,
        [0, windowAngle, 0]
    );

    // Window opening
    const windowPanelOffset = 0.05;

    bx(
        0.57, 0.47, 0.04,
        blackMat,
        [
            windowX + Math.sin(windowAngle) * windowPanelOffset,
            1.12,
            windowZ + Math.cos(windowAngle) * windowPanelOffset
        ],
        window,
        [0, windowAngle, 0]
    );

    // Window crossbars
    const crossbarOffset = 0.075;

    bx(
        0.035, 0.47, 0.025,
        M.wood,
        [
            windowX + Math.sin(windowAngle) * crossbarOffset,
            1.12,
            windowZ + Math.cos(windowAngle) * crossbarOffset
        ],
        window,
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
        window,
        [0, windowAngle, 0]
    );

    model.userData.components = {
        mudWall,
        thatchedRoof,
        woodenFrame,
        door,
        window
    };

    model.userData.anchors = {
        mudWall,
        thatchedRoof,
        woodenFrame,
        door,
        window
    };
}
export function applyRoofDamage(model, component, position) {
    const anchor = model.userData.anchors[component];

    if (!anchor) {
        throw new Error(`Roof component not found: ${component}`);
    }

    const damageX = position[0];
    const damageZ = position[2];

    const targetSheet = anchor.children.find((child) => {
        if (!child.userData.roofSheet) return false;

        const centerX = (child.userData.x0 + child.userData.x1) / 2;

        return Math.abs(centerX - damageX) < 0.15;
    });

    if (!targetSheet) {
        throw new Error("Could not find the roof sheet at the AI-selected position");
    }

    const data = targetSheet.userData;

    const damagedMesh = damagedSheet(
        anchor,
        targetSheet.material,
        data.x0,
        data.x1,
        data.z0,
        data.z1,
        data.lift,
        [damageX, damageZ],
        0.35,
        0.35
    );

    damagedMesh.userData = {
        ...data,
        roofSheet: true,
        isAashrayDamage: true
    };

    anchor.remove(targetSheet);
    targetSheet.geometry.dispose();

    return damagedMesh;
}

export function clearRoofDamage(model) {
    for (const component of ["frontRoof", "backRoof"]) {
        const anchor = model.userData.anchors[component];

        if (!anchor) continue;

        const damagedSheets = anchor.children.filter(
            (child) => child.userData.isAashrayDamage
        );

        for (const damagedMesh of damagedSheets) {
            const data = damagedMesh.userData;

            anchor.remove(damagedMesh);
            damagedMesh.geometry.dispose();

            const originalSheet = sheet(
                anchor,
                damagedMesh.material,
                data.x0,
                data.x1,
                data.z0,
                data.z1,
                data.lift
            );

            originalSheet.userData = {
                ...data,
                isAashrayDamage: false
            };
        }
    }
}