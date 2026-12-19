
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
            // Width along X, height along Y,
            // thickness along Z.
            // This keeps the patch flat against XY plastic panels.
            return new THREE.BoxGeometry(
                dimensions[0],
                dimensions[1],
                dimensions[2]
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




function createPlasticTear(panel, data) {

    const panelType = panel.userData.plasticPanel;

    const isSide = panelType === "side";

    const width = isSide ? 2.2 : 2.7;
    const height = isSide
        ? Math.hypot(1.35, 2.3)
        : 2.3;

    const shape = new THREE.Shape();

    // Recreate the original panel outline.
    if (isSide) {

        shape.moveTo(-width / 2, -height / 2);
        shape.lineTo(width / 2, -height / 2);
        shape.lineTo(width / 2, height / 2);
        shape.lineTo(-width / 2, height / 2);
        shape.closePath();

    } else {

        shape.moveTo(-1.35, 0);
        shape.lineTo(1.35, 0);
        shape.lineTo(0, 2.3);
        shape.closePath();
    }

    // Convert AI-selected position into panel-local coordinates.
    const localPosition = new THREE.Vector3(...data.position);

    localPosition.sub(panel.position);

    const inverseRotation = new THREE.Quaternion()
        .setFromEuler(panel.rotation)
        .invert();

    localPosition.applyQuaternion(inverseRotation);

    const holeWidth = Math.max(
        0.25,
        Math.min(Math.abs(data.dimensions?.[0] || 0.4), 0.7)
    );

    const holeHeight = Math.max(
        0.25,
        Math.min(Math.abs(data.dimensions?.[1] || 0.4), 0.7)
    );

    // Create irregular opening.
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

    points.forEach(([x, y], index) => {

        const px = localPosition.x + x * holeWidth;
        const py = localPosition.y + y * holeHeight;

        if (index === 0) {
            hole.moveTo(px, py);
        } else {
            hole.lineTo(px, py);
        }
    });

    hole.closePath();

    shape.holes.push(hole);

    const geometry = new THREE.ShapeGeometry(shape, 12);

    geometry.computeVertexNormals();

    const damagedPanel = new THREE.Mesh(
        geometry,
        panel.material
    );

    damagedPanel.position.copy(panel.position);
    damagedPanel.rotation.copy(panel.rotation);
    damagedPanel.scale.copy(panel.scale);

    damagedPanel.castShadow = true;
    damagedPanel.receiveShadow = true;

    damagedPanel.userData.isAashrayDamage = true;

    return damagedPanel;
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
// Remove original damage visualizations.
export function clearDamageGroup(anchor) {

    const group = anchor.getObjectByName("__aashray_damage");

    if (group) {

        // Restore original plastic panels.
        const originalPanels = group.userData.originalPanels || [];

        for (const panel of originalPanels) {
            panel.visible = true;
        }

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
            ![
                "add_geometry",
                "overlay_damage",
                "replace_component"
            ].includes(modification.operation)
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

        const isWallCrack =
            modification.target === "damage" &&
            ["walls", "mudWall"].includes(modification.component);

        const isPlasticTear =
            modification.target === "damage" &&
            [
                "frontPanel",
                "backPanel",
                "leftSidePanel",
                "rightSidePanel"
            ].includes(modification.component);

        const isPlasticRepair =
            modification.target === "repair" &&
            [
                "frontPanel",
                "backPanel",
                "leftSidePanel",
                "rightSidePanel"
            ].includes(modification.component);


        // ==========================================
        // WALL CRACK
        // ==========================================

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


        // ==========================================
        // PLASTIC DAMAGE
        // ==========================================

        } else if (isPlasticTear) {

            // Remove previous damage visualization.
            clearDamageGroup(anchor);

            // Create a fresh damage group.
            const plasticDamageGroup = getDamageGroup(anchor);

            const originalPanel = anchor.children.find(
                child =>
                    child.isMesh &&
                    child.userData.plasticPanel
            );

            if (!originalPanel) {
                console.warn(
                    "Original plastic panel not found:",
                    modification.component
                );
                continue;
            }

            originalPanel.visible = false;

            plasticDamageGroup.userData.originalPanels = [
                originalPanel
            ];

            // Create the actual irregular hole.
            mesh = createPlasticTear(originalPanel, data);

            plasticDamageGroup.add(mesh);


        // ==========================================
        // PLASTIC REPAIR
        // ==========================================

        } else if (isPlasticRepair) {

            const originalPanel = anchor.children.find(
                child =>
                    child.isMesh &&
                    child.userData.plasticPanel
            );

            if (!originalPanel) {
                console.warn(
                    "Original plastic panel not found:",
                    modification.component
                );
                continue;
            }

            // Create AI-generated patch geometry.
            const geometry = createGeometry(data);
            const material = createMaterial(data.material);

            mesh = new THREE.Mesh(geometry, material);

            // Use the AI-generated component-local position.
            mesh.position.set(...data.position);

            // Match the original panel orientation.
            mesh.quaternion.copy(originalPanel.quaternion);

            // Preserve original panel scale.
            mesh.scale.copy(originalPanel.scale);

            // Move slightly outward to avoid z-fighting.
            const normalOffset = new THREE.Vector3(
                0, 0, 0.003
            );

            normalOffset.applyQuaternion(
                originalPanel.quaternion
            );

            mesh.position.add(normalOffset);

            mesh.castShadow = true;
            mesh.receiveShadow = true;

            targetGroup.add(mesh);


        // ==========================================
        // GENERAL GEOMETRY
        // ==========================================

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

        if (mesh) {
            createdObjects.push(mesh);
        }
    }

    return createdObjects;
}
