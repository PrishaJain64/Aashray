
import * as THREE from "three";
import { materials as M } from "./materials.js";

export function addTinRoofPatch(
    model,
    roofSide = "front",
    x = -0.2,
    z = 0.8
) {
    const anchors = model.userData.anchors;

    if (!anchors || !anchors[`${roofSide}Roof`]) {
        throw new Error(`Roof anchor not found: ${roofSide}`);
    }

    const roof = anchors[`${roofSide}Roof`];

    // Thin metal plate
    const geometry = new THREE.BoxGeometry(
        0.65,  // Width
        0.025, // Thickness
        0.55   // Length
    );

    const patch = new THREE.Mesh(geometry, M.new);

    // Position relative to the selected roof
    patch.position.set(x, 0.06, z);

    patch.castShadow = true;
    patch.receiveShadow = true;

    roof.add(patch);

    return patch;
}

export function addRoofSealant(model, roofSide = "front", x = 0, z = 0.8) {

    const roof = model.userData.anchors[`${roofSide}Roof`];

    if (!roof) {
        throw new Error("Roof anchor not found");
    }

    const sealant = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.018, 0.65),
        M.tape
    );

    sealant.position.set(x, 0.075, z);

    roof.add(sealant);

    return sealant;
}

export function addEmergencyTarp(model, roofSide = "front", x = 0, z = 0.8) {

    const roof = model.userData.anchors[`${roofSide}Roof`];

    if (!roof) {
        throw new Error("Roof anchor not found");
    }

    const tarp = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 1.2),
        M.tarp
    );

    tarp.rotation.x = -Math.PI / 2;
    tarp.position.set(x, 0.09, z);

    roof.add(tarp);

    return tarp;
}
