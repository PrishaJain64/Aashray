
export const houseMetadata = {

    // ==========================================
    // TIN SHEET HOUSE
    // ==========================================

    tin: {
        id: "tin",
        name: "Tin Sheet House",

        coordinateSystem: {
            type: "component_local",
            unit: "meters",
            axes: {
                x: "left_to_right",
                y: "surface_normal",
                z: "along_roof_slope"
            }
        },

        components: {

            front_roof: {
                id: "front_roof",
                anchor: "frontRoof",
                type: "roof",
                material: "tin",

                geometry: "sloped_surface",

                geometryInfo: {
                    shape: "sloped_surface",
                    parentAnchor: "frontRoof",
                    localAxis: {
                        width: "x",
                        normal: "y",
                        slope: "z"
                    },
                    approximateSize: {
                        width: 4.36,
                        slopeLength: 1.75
                    },
                    rotation: {
                        x: 0.52,
                        y: 0,
                        z: 0
                    }
                },

                bounds: {
                    x: [-2.16, 2.20],
                    y: [0, 0],
                    z: [0, 1.75]
                },

                permittedGeometry: [
                    "box",
                    "plane",
                    "custom_mesh"
                ]
            },

            back_roof: {
                id: "back_roof",
                anchor: "backRoof",
                type: "roof",
                material: "tin",

                geometry: "sloped_surface",

                geometryInfo: {
                    shape: "sloped_surface",
                    parentAnchor: "backRoof",
                    localAxis: {
                        width: "x",
                        normal: "y",
                        slope: "z"
                    },
                    approximateSize: {
                        width: 4.36,
                        slopeLength: 1.75
                    },
                    rotation: {
                        x: 0.52,
                        y: Math.PI,
                        z: 0
                    }
                },

                bounds: {
                    x: [-2.16, 2.20],
                    y: [0, 0],
                    z: [0, 1.75]
                },

                permittedGeometry: [
                    "box",
                    "plane",
                    "custom_mesh"
                ]
            }
        }
    },


    // ==========================================
    // PLASTIC SHEET SHELTER
    // ==========================================

    plastic: {
        id: "plastic",
        name: "Plastic Sheet Shelter",

        coordinateSystem: {
            type: "model_local",
            unit: "meters",
            axes: {
                x: "left_to_right",
                y: "vertical",
                z: "front_to_back"
            }
        },

        components: {

            front_panel: {
                id: "front_panel",
                type: "wall",
                material: "plastic",

                geometryInfo: {
                    shape: "plane",
                    normal: [0, 0, 1],
                    center: [0, 1.1, 1.08],
                    approximateSize: {
                        width: 2.5,
                        height: 2.2
                    }
                },

                bounds: {
                    x: [-1.25, 1.25],
                    y: [0, 2.2],
                    z: [1.08, 1.08]
                },

                permittedGeometry: [
                    "box",
                    "plane",
                    "custom_mesh"
                ]
            },

            back_panel: {
                id: "back_panel",
                type: "wall",
                material: "plastic",

                geometryInfo: {
                    shape: "plane",
                    normal: [0, 0, -1],
                    center: [0, 1.1, -1.08],
                    approximateSize: {
                        width: 2.5,
                        height: 2.2
                    }
                },

                bounds: {
                    x: [-1.25, 1.25],
                    y: [0, 2.2],
                    z: [-1.08, -1.08]
                },

                permittedGeometry: [
                    "box",
                    "plane",
                    "custom_mesh"
                ]
            },

            side_panels: {
                id: "side_panels",
                type: "wall",
                material: "plastic",

                geometryInfo: {
                    shape: "inclined_planes",
                    approximateSize: {
                        width: 2.4,
                        height: 2.2
                    }
                },

                permittedGeometry: [
                    "box",
                    "plane",
                    "custom_mesh"
                ]
            },

            wooden_frame: {
                id: "wooden_frame",
                type: "support",
                material: "wood",

                geometryInfo: {
                    shape: "beam_structure"
                },

                permittedGeometry: [
                    "box",
                    "beam",
                    "custom_mesh"
                ]
            }
        }
    },


    // ==========================================
    // MUD HOUSE
    // ==========================================

    mud: {
        id: "mud",
        name: "Traditional Mud House",

        coordinateSystem: {
            type: "model_local",
            unit: "meters",
            axes: {
                x: "left_to_right",
                y: "vertical",
                z: "front_to_back"
            }
        },

        components: {

            mud_wall: {
                id: "mud_wall",
                type: "wall",
                material: "mud",

                geometry: "cylinder",

                geometryInfo: {
                    shape: "cylinder",
                    radiusTop: 1.45,
                    radiusBottom: 1.55,
                    height: 1.7,
                    axis: "y",
                    center: [0, 0.85, 0]
                },

                bounds: {
                    x: [-1.55, 1.55],
                    y: [0, 1.7],
                    z: [-1.55, 1.55]
                },

                permittedGeometry: [
                    "box",
                    "cylinder",
                    "custom_mesh"
                ]
            },

            thatched_roof: {
                id: "thatched_roof",
                type: "roof",
                material: "straw",

                geometry: "cone",

                geometryInfo: {
                    shape: "cone",
                    radius: 2.05,
                    height: 1.35,
                    axis: "y",
                    center: [0, 2.3, 0]
                },

                bounds: {
                    x: [-2.05, 2.05],
                    y: [1.625, 2.975],
                    z: [-2.05, 2.05]
                },

                permittedGeometry: [
                    "cone",
                    "plane",
                    "custom_mesh"
                ]
            },

            door: {
                id: "door",
                type: "opening",
                material: "wood",

                geometryInfo: {
                    shape: "box",
                    approximateSize: {
                        width: 0.58,
                        height: 1.12
                    },
                    center: [
                        Math.sin(-0.45) * 1.53,
                        0.58,
                        Math.cos(-0.45) * 1.53
                    ]
                },

                permittedGeometry: [
                    "box",
                    "custom_mesh"
                ]
            },

            window: {
                id: "window",
                type: "opening",
                material: "wood",

                geometryInfo: {
                    shape: "box",
                    approximateSize: {
                        width: 0.57,
                        height: 0.47
                    },
                    center: [
                        Math.sin(1.05) * 1.53,
                        1.12,
                        Math.cos(1.05) * 1.53
                    ]
                },

                permittedGeometry: [
                    "box",
                    "plane",
                    "custom_mesh"
                ]
            }
        }
    }

};


// ==========================================
// METADATA ACCESS FUNCTION
// ==========================================

export function getHouseMetadata(houseType) {

    const metadata = houseMetadata[houseType];

    if (!metadata) {
        throw new Error(
            `Metadata not found for house: ${houseType}`
        );
    }

    return metadata;
}
