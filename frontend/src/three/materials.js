
import * as THREE from "three";

export const materials = {
    wood: new THREE.MeshStandardMaterial({
        color: 0x9a6b42,
        roughness: 0.8
    }),

    mud: new THREE.MeshStandardMaterial({
        color: 0xb89070,
        roughness: 1
    }),

    dark: new THREE.MeshStandardMaterial({
        color: 0x2b1d14,
        roughness: 0.8
    }),

    tin: new THREE.MeshStandardMaterial({
        color: 0xb9c2c6,
        metalness: 0.35,
        roughness: 0.45,
        side: THREE.DoubleSide
    }),

    rust: new THREE.MeshStandardMaterial({
        color: 0x9b5236,
        metalness: 0.2,
        roughness: 0.8
    }),

    new: new THREE.MeshStandardMaterial({
        color: 0xdde5e8,
        metalness: 0.4,
        roughness: 0.35
    }),

    tape: new THREE.MeshStandardMaterial({
        color: 0x454b50,
        roughness: 0.8
    }),

    tarp: new THREE.MeshStandardMaterial({
        color: 0x2f6fb0,
        roughness: 0.8
    }),

    plastic: new THREE.MeshStandardMaterial({
        color: 0x4d86bd,
        roughness: 0.8,
        side: THREE.DoubleSide
    }),

    banner: new THREE.MeshStandardMaterial({
        color: 0xd9b44a,
        roughness: 0.8
    }),

    screw: new THREE.MeshStandardMaterial({
        color: 0x555555,
        metalness: 0.6,
        roughness: 0.5
    }),

    lime: new THREE.MeshStandardMaterial({
        color: 0xd9c5a5
    }),

    straw: new THREE.MeshStandardMaterial({
        color: 0xc19a68
    }),

    dung: new THREE.MeshStandardMaterial({
        color: 0x8f7a55
    }),

    ground: new THREE.MeshStandardMaterial({
        color: 0xd9c3a3
    }),

    mark: new THREE.MeshBasicMaterial({
        color: 0xe8702a
    })
};
