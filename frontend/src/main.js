
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { createHouse } from "./three/houseLoader.js";
import { applyGeometryPlan } from "./three/repairs.js";
import { getHouseMetadata } from "./three/houseMetadata.js";
import { applyRoofDamage,clearRoofDamage } from "./three/houses.js";

import "./style.css";

const viewer = document.getElementById("viewer");

// ------------------------------------
// SCENE SETUP
// ------------------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe8e8e8);

const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
);

camera.position.set(6, 5, 7);

const renderer = new THREE.WebGLRenderer({ antialias: true });

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;

viewer.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0xffffff, 1.5));

const sunlight = new THREE.DirectionalLight(0xffffff, 2);
sunlight.position.set(5, 10, 7);
sunlight.castShadow = true;
scene.add(sunlight);

// ------------------------------------
// GROUND
// ------------------------------------

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9c3a3 })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
ground.receiveShadow = true;

scene.add(ground);

// ------------------------------------
// HOUSE STATE
// ------------------------------------

let currentHouse = null;
let currentHouseType = "tin";
let showingAfter = true;

// ------------------------------------
// LOAD HOUSE
// ------------------------------------

function loadHouse(type) {

    if (currentHouse) {
        scene.remove(currentHouse);
    }

    const houseData = createHouse(type);

    currentHouse = houseData.model;
    currentHouseType = type;

    scene.add(currentHouse);

    console.log("Selected house:", houseData.metadata);
    console.log("Components:", currentHouse.userData.components);
    console.log("Anchors:", currentHouse.userData.anchors);

    controls.target.set(0, 1.4, 0);
    controls.update();
}

// ------------------------------------
// SHOW / HIDE AI REPAIRS
// ------------------------------------

function setRepairsVisible(visible) {

    if (!currentHouse || !currentHouse.userData.anchors) {
        return;
    }

    const anchors = currentHouse.userData.anchors;

    for (const anchor of Object.values(anchors)) {

        const repairGroup = anchor.getObjectByName(
            "__aashray_repairs"
        );

        if (repairGroup) {
            repairGroup.visible = visible;
        }
    }
}
function setDamageVisible(visible) {

    if (!currentHouse || !currentHouse.userData.anchors) {
        return;
    }

    const anchors = currentHouse.userData.anchors;

    for (const anchor of Object.values(anchors)) {

        const damageGroup = anchor.getObjectByName(
            "__aashray_damage"
        );

        if (damageGroup) {
            damageGroup.visible = visible;
        }
    }
}
// ------------------------------------
// GENERATE AI GEOMETRY
// ------------------------------------

async function generateAIRepair(analysis, repairPlan) {

    if (!currentHouse) {
        throw new Error("No house selected");
    }

    console.log("Sending geometry generation request...");

    const response = await fetch(
        "http://127.0.0.1:8000/api/generate-geometry",
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                analysis: analysis,
                repair_plan: repairPlan
            })
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.detail || "Geometry generation failed"
        );
    }

    if (!result.success) {
        throw new Error("Geometry generation was unsuccessful");
    }

    // Make sure the generated plan matches the selected house.
    if (result.geometry_plan.house_type !== currentHouseType) {
        throw new Error(
            "Generated geometry does not match the selected house"
        );
    }

    // Remove the previous AI repair visualization.
    setRepairsVisible(false);
    clearRoofDamage(currentHouse);


    // Find the AI-selected roof component and position.
const damageModification = result.geometry_plan.modifications.find(
        (modification) =>
            ["frontRoof", "backRoof"].includes(modification.component) &&
            modification.geometry
    );

    if (damageModification) {
        applyRoofDamage(
            currentHouse,
            damageModification.component,
            damageModification.geometry.position
        );
    }

    // Apply the repair geometry separately.
    const createdObjects = applyGeometryPlan(
        currentHouse,
        result.geometry_plan
    );

    setRepairsVisible(showingAfter);

    console.log("Geometry provider:", result.provider);
    console.log("Generated geometry plan:", result.geometry_plan);
    console.log("Created 3D objects:", createdObjects);

    return result;
}

// ------------------------------------
// BEFORE / AFTER COMPARISON
// ------------------------------------

function showComparison(showAfter) {

    showingAfter = showAfter;

    setRepairsVisible(showAfter);
}

// ------------------------------------
// HOUSE SELECTION
// ------------------------------------

document.querySelectorAll("[data-house]").forEach(button => {

    button.addEventListener("click", () => {
        loadHouse(button.dataset.house);
    });

});

// ------------------------------------
// BEFORE / AFTER BUTTONS
// ------------------------------------

document.getElementById("beforeBtn").addEventListener("click", () => {
    showComparison(false);
});

document.getElementById("afterBtn").addEventListener("click", () => {
    showComparison(true);
});

// ------------------------------------
// INITIAL HOUSE
// ------------------------------------

loadHouse("tin");

// ------------------------------------
// RESIZE
// ------------------------------------

window.addEventListener("resize", () => {

    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);

});

// ------------------------------------
// ANIMATION
// ------------------------------------

function animate() {

    requestAnimationFrame(animate);

    controls.update();
    renderer.render(scene, camera);

}

animate();

// ------------------------------------
// TEMPORARY INTEGRATION BRIDGE
// ------------------------------------

// Allows the existing frontend workflow to call
// geometry generation once analysis and repair data exist.

window.generateAIRepair = generateAIRepair;
// Allow Swagger-generated geometry plans to be rendered.
window.displayRepairPlan = function (geometryPlan) {

    if (!currentHouse) {
        throw new Error("No house selected");
    }

    if (geometryPlan.house_type !== currentHouseType) {
        loadHouse(geometryPlan.house_type);
    }

    // Clear previous damage.
    clearRoofDamage(currentHouse);

    // Clear previous generated repairs.
    for (const anchor of Object.values(currentHouse.userData.anchors)) {
        const group = anchor.getObjectByName("__aashray_repairs");

        if (group) {
            anchor.remove(group);
        }
    }

    // Generate damage using the AI-selected position.
    const damageModification = geometryPlan.modifications.find(
        (modification) =>
            ["frontRoof", "backRoof"].includes(modification.component) &&
            modification.geometry
    );

    if (damageModification) {
        applyRoofDamage(
            currentHouse,
            damageModification.component,
            damageModification.geometry.position
        );
    }

    // Apply repair geometry separately.
    const createdObjects = applyGeometryPlan(
        currentHouse,
        geometryPlan
    );

    showingAfter = true;
    setRepairsVisible(true);

    console.log("Swagger repair plan rendered:", createdObjects);

    return createdObjects;
};
// ------------------------------------
// FRONTEND REPAIR PREVIEWS
// ------------------------------------

const repairPreviews = {
    patch: {
    house_type: "tin",
    modifications: [
        {
            component: "frontRoof",
            operation: "add_geometry",
            geometry: {
                type: "box",
                dimensions: [0.65, 0.025, 0.55],
                position: [0.38, 0.06, 0.8],
                rotation: [0, 0, 0],
                material: "new"
            },
            reason: "Metal roof patch preview"
        }
    ],
    visualization_notes: "Metal patch covering the damaged roof"
},

    sealant: {
    house_type: "tin",
    modifications: [
        {
            component: "frontRoof",
            operation: "add_geometry",
            geometry: {
                type: "box",
                dimensions: [0.8, 0.12, 0.8],
                position: [0.38, 0.07, 0.8],
                rotation: [0, 0, 0],
                material: "tape"
            },
            reason: "Sealant visibility test"
        }
    ],
    visualization_notes: "Large sealant visibility test"
},

    tarp: {
        house_type: "tin",
        modifications: [
            {
                component: "frontRoof",
                operation: "add_geometry",
                geometry: {
                    type: "box",
                    dimensions: [1.5, 0.05, 1.2],
                    position: [0, 0.09, 0.65],
                    rotation: [0, 0, 0],
                    material: "tarp"
                },
                reason: "Emergency tarp preview"
            }
        ],
        visualization_notes: "Emergency tarp covering part of the roof"
    }

};
document.querySelectorAll("[data-repair]").forEach(button => {

    button.addEventListener("click", () => {

        const repairType = button.dataset.repair;

        // Remove previous repair previews.
        setRepairsVisible(false);

        for (const anchor of Object.values(currentHouse.userData.anchors)) {
            const group = anchor.getObjectByName("__aashray_repairs");

            if (group) {
                anchor.remove(group);
            }
        }

        if (repairType === "none") {
            showingAfter = false;
            setRepairsVisible(false);

            console.log("Showing original house");
            return;
        }

        const repairPlan = repairPreviews[repairType];

        if (!repairPlan) {
            console.warn("Unknown repair type:", repairType);
            return;
        }

        const createdObjects = applyGeometryPlan(
            currentHouse,
            repairPlan
        );

        showingAfter = true;
        setRepairsVisible(true);

        console.log(`${repairType} preview objects:`, createdObjects);

    });

});