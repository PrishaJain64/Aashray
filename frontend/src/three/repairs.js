
import * as THREE from "three";
import { materials as M } from "./materials.js";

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


// Keep generated repairs separate from original house geometry.
function getRepairGroup(anchor) {
    let group = anchor.getObjectByName("__aashray_repairs");

    if (!group) {
        group = new THREE.Group();
        group.name = "__aashray_repairs";
        anchor.add(group);
    }

    return group;
}


// Remove previously generated repairs without touching the original house.
function clearRepairGroup(anchor) {
    const group = anchor.getObjectByName("__aashray_repairs");

    if (group) {
        anchor.remove(group);

        group.traverse((object) => {
            if (object.isMesh) {
                object.geometry.dispose();
            }
        });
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

        // Remove only AI-generated repairs.
        if (modification.operation === "remove_geometry") {
            clearRepairGroup(anchor);
            continue;
        }

        // Replace previously generated repairs on this component.
        if (modification.operation === "replace_component") {
            clearRepairGroup(anchor);
        }

        if (
            !["add_geometry", "overlay_damage", "replace_component"]
                .includes(modification.operation)
        ) {
            continue;
        }

        if (!modification.geometry) {
            console.warn("Modification has no geometry:", modification);
            continue;
        }

        const data = modification.geometry;
        console.log("Rendering repair:", {
            component: modification.component,
            operation: modification.operation,
            type: data.type,
            dimensions: data.dimensions,
            position: data.position,
            rotation: data.rotation,
            material: data.material
        });

        const geometry = createGeometry(data);
        const material = createMaterial(data.material);

        const mesh = new THREE.Mesh(geometry, material);

        mesh.position.set(...data.position);
        mesh.rotation.set(...data.rotation);

        mesh.castShadow = true;
        mesh.receiveShadow = true;

        mesh.userData.isAashrayRepair = true;
        mesh.userData.reason = modification.reason;

        const repairGroup = getRepairGroup(anchor);

        repairGroup.add(mesh);

        createdObjects.push(mesh);
    }

    return createdObjects;
}
