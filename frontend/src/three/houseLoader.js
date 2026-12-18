
import * as THREE from "three";

import {
    tinHouse,
    plasticHouse,
    mudHouse
} from "./houses.js";

const HOUSE_MODELS = {
    tin: tinHouse,
    plastic: plasticHouse,
    mud: mudHouse
};

export function createHouse(type) {

    const model = new THREE.Group();

    const buildHouse = HOUSE_MODELS[type];

    if (!buildHouse) {
        throw new Error(`Unknown house type: ${type}`);
    }

    buildHouse(model);

    return model;
}
