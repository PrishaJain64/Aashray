
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createHouse } from "./three/houseLoader.js";
import {
    addTinRoofPatch,
    addRoofSealant,
    addEmergencyTarp
} from "./three/repairs.js";
import "./style.css";
import { getHouseMetadata } from "./three/houseMetadata.js";

console.log(getHouseMetadata("tin"));
console.log(getHouseMetadata("plastic"));
console.log(getHouseMetadata("mud"));

const viewer = document.getElementById("viewer");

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

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9c3a3 })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
ground.receiveShadow = true;
scene.add(ground);

let currentHouse;
let currentRepair = null;
let selectedRepair = "patch";
let showingAfter = true;

function loadHouse(type) {

    if (currentHouse) {
        scene.remove(currentHouse);
    }

    const houseData = createHouse(type);

    currentHouse = houseData.model;

    const currentMetadata = houseData.metadata;

    scene.add(currentHouse);

    console.log("Selected house:", currentMetadata);

    controls.target.set(0, 1.4, 0);
    controls.update();
}
function applyRepair(type) {

    selectedRepair = type;

    // Remove the previous repair
    if (currentRepair) {
        currentRepair.parent.remove(currentRepair);
        currentRepair = null;
    }

    // Only tin houses currently support these repairs
    if (!currentHouse || !currentHouse.userData.anchors) {
        return;
    }

    if (type === "patch") {
        currentRepair = addTinRoofPatch(
            currentHouse, "front", 0, 0.8
        );
    }

    else if (type === "sealant") {
        currentRepair = addRoofSealant(
            currentHouse, "front", 0, 0.8
        );
    }

    else if (type === "tarp") {
        currentRepair = addEmergencyTarp(
            currentHouse, "front", 0, 0.8
        );
    }

    if (currentRepair) {
    currentRepair.visible = showingAfter;
}
}
function showComparison(showAfter) {

    showingAfter = showAfter;

    if (currentRepair) {
        currentRepair.visible = showAfter;
    }

}

document.querySelectorAll("[data-house]").forEach(button => {
    button.addEventListener("click", () => {
        loadHouse(button.dataset.house);
    });
});
document.querySelectorAll("[data-repair]").forEach(button => {

    button.addEventListener("click", () => {

        if (!currentHouse || !currentHouse.userData.anchors) {
            return;
        }

        applyRepair(button.dataset.repair);
    });

});

document.getElementById("beforeBtn").addEventListener("click", () => {
    showComparison(false);
});

document.getElementById("afterBtn").addEventListener("click", () => {
    showComparison(true);
});

loadHouse("tin");

window.addEventListener("resize", () => {

    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {

    requestAnimationFrame(animate);

    controls.update();
    renderer.render(scene, camera);
}
console.log(currentHouse.userData.components);
console.log(currentHouse.userData.anchors);
animate();
