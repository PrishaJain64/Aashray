
import * as THREE from "three";

import {
    tinHouse,
    plasticHouse,
    mudHouse
} from "./houses.js";

import { getHouseMetadata } from "./houseMetadata.js";

const HOUSE_MODELS = {
    tin: tinHouse,
    plastic: plasticHouse,
    mud: mudHouse
};

export function createHouse(type) {

    const buildHouse = HOUSE_MODELS[type];

    if (!buildHouse) {
        throw new Error(`Unknown house type: ${type}`);
    }

    const model = new THREE.Group();

    // Build the original 3D house
    buildHouse(model);

    // Retrieve its metadata
    const metadata = getHouseMetadata(type);

    return {
        model,
        metadata
    };
}
