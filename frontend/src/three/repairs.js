
import * as THREE from "three";
import { materials as M } from "./materials.js";
import { crack } from "./geometry.js";

// Create Three.js geometry from AI-generated geometry data.
function createGeometry(data) {

    const dimensions = data.dimensions;

    switch (data.type) {

        case "box":
            return new THREE.BoxGeometry(
                dimensions[0],
                dimensions[1],
                dimensions[2]
            );

        case "plane":
            return new THREE.BoxGeometry(
                dimensions[0],
                dimensions[2],
                dimensions[1]
            );

        case "cylinder":
            return new THREE.CylinderGeometry(
                dimensions[0],
                dimensions[1],
                dimensions[2],
                32
            );

        case "cone":
            return new THREE.ConeGeometry(
                dimensions[0],
                dimensions[1],
                32
            );

        case "sphere":
            return new THREE.SphereGeometry(
                dimensions[0],
                24,
                16
            );

        case "custom_mesh": {

            const geometry = new THREE.BufferGeometry();

            const vertices = data.vertices.flat();
            const indices = [];

            for (const face of data.faces) {

                for (let i = 1; i < face.length - 1; i++) {
                    indices.push(
                        face[0],
                        face[i],
                        face[i + 1]
                    );
                }
            }

            geometry.setAttribute(
                "position",
                new THREE.Float32BufferAttribute(vertices, 3)
            );

            geometry.setIndex(indices);
            geometry.computeVertexNormals();

            return geometry;
        }

        default:
            throw new Error(
                `Unsupported geometry type: ${data.type}`
            );
    }
}


// Create a material using the existing material collection.
function createMaterial(materialName) {

    const material = M[materialName];

    if (!material) {
        throw new Error(`Unknown material: ${materialName}`);
    }

    return material;
}


// Get or create the original damage group.
export function getDamageGroup(anchor) {

    let group = anchor.getObjectByName("__aashray_damage");

    if (!group) {
        group = new THREE.Group();
        group.name = "__aashray_damage";
        anchor.add(group);
    }

    return group;
}


// Get or create the repair group.
function getRepairGroup(anchor) {

    let group = anchor.getObjectByName("__aashray_repairs");

    if (!group) {
        group = new THREE.Group();
        group.name = "__aashray_repairs";
        anchor.add(group);
    }

    return group;
}


// Dispose generated geometry and materials.
function disposeGroup(group) {

    group.traverse((object) => {

        if (object.isMesh) {

            object.geometry.dispose();

            // Materials are shared from materials.js.
            // Do not dispose shared materials.
        }

    });
}


// Remove original damage visualizations.
export function clearDamageGroup(anchor) {

    const group = anchor.getObjectByName("__aashray_damage");

    if (group) {
        anchor.remove(group);
        disposeGroup(group);
    }
}


// Remove generated repairs.
function clearRepairGroup(anchor) {

    const group = anchor.getObjectByName("__aashray_repairs");

    if (group) {
        anchor.remove(group);
        disposeGroup(group);
    }
}


// Main function: apply AI-generated geometry instructions.
export function applyGeometryPlan(model, geometryPlan) {

    const anchors = model.userData.anchors;

    if (!anchors) {
        throw new Error("House model does not contain anchors");
    }

    if (!geometryPlan || !Array.isArray(geometryPlan.modifications)) {
        throw new Error("Invalid geometry repair plan");
    }

    const createdObjects = [];

    for (const modification of geometryPlan.modifications) {

        const anchor = anchors[modification.component];

        if (!anchor) {
            console.warn(
                `Component not found: ${modification.component}`
            );
            continue;
        }

        if (!["damage", "repair"].includes(modification.target)) {
            console.warn(
                "Invalid modification target:",
                modification
            );
            continue;
        }

        const targetGroup = modification.target === "damage"
            ? getDamageGroup(anchor)
            : getRepairGroup(anchor);

        // Clear only the selected target group.
        if (modification.operation === "remove_geometry") {

            if (modification.target === "damage") {
                clearDamageGroup(anchor);
            } else {
                clearRepairGroup(anchor);
            }

            continue;
        }

        // Replace only previously generated geometry
        // belonging to the same target.
        if (modification.operation === "replace_component") {

            if (modification.target === "damage") {
                clearDamageGroup(anchor);
            } else {
                clearRepairGroup(anchor);
            }
        }

        if (
            !["add_geometry", "overlay_damage", "replace_component"]
                .includes(modification.operation)
        ) {
            continue;
        }

        if (!modification.geometry) {
            console.warn(
                "Modification has no geometry:",
                modification
            );
            continue;
        }

        const data = modification.geometry;

        console.log("Rendering geometry:", {
            component: modification.component,
            target: modification.target,
            operation: modification.operation,
            type: data.type,
            dimensions: data.dimensions,
            position: data.position,
            rotation: data.rotation,
            material: data.material
        });

       let mesh;

        // Use irregular crack geometry for wall damage.
        const isWallCrack =
        modification.target === "damage" &&
        ["walls", "mudWall"].includes(modification.component);

        if (isWallCrack) {

            const dimensions = data.dimensions || [0.025, 0.8, 0.01];

            const length = Math.max(dimensions[1], 0.1);
            const thickness = Math.max(dimensions[0], 0.01);

            mesh = crack(
                targetGroup,
                data.position,
                data.rotation,
                length,
                thickness,
                M.dark
            );

        } else {

            const geometry = createGeometry(data);
            const material = createMaterial(data.material);

            mesh = new THREE.Mesh(geometry, material);

            mesh.position.set(...data.position);
            mesh.rotation.set(...data.rotation);

            mesh.castShadow = true;
            mesh.receiveShadow = true;

            targetGroup.add(mesh);
        }
        mesh.userData.isAashrayDamage =
            modification.target === "damage";

        mesh.userData.isAashrayRepair =
            modification.target === "repair";

        mesh.userData.reason = modification.reason;

        createdObjects.push(mesh);
    }

    return createdObjects;
}
