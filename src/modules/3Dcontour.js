
import * as THREE from "three";

import { LineSegments2 } from
    "three/addons/lines/LineSegments2.js";

import { LineSegmentsGeometry } from
    "three/addons/lines/LineSegmentsGeometry.js";

import { LineMaterial } from
    "three/addons/lines/LineMaterial.js";

// =============================
// CAD CONTOUR SETTINGS
// =============================

const CONTOUR_COLOR = 0xc85356;
const CONTOUR_OPACITY = 1;
const CONTOUR_WIDTH = 1.5;
const CONTOUR_ANGLE = 15;

// =============================

export function addContourLines(model) {


    const isMobile = window.matchMedia(
            "(max-width: 1100px)"
        ).matches;

        if (isMobile) return;









    const meshes = [];

    model.traverse(child => {
        if (child.isMesh && child.geometry) {
            meshes.push(child);
        }
    });

    const material = new LineMaterial({
        color: CONTOUR_COLOR,
       linewidth: CONTOUR_WIDTH * (
                window.matchMedia(
                    "(max-width: 1100px) and (orientation: portrait)"
                ).matches ? 0.25 : 1
            ),
        opacity: CONTOUR_OPACITY,
        transparent: true,
        worldUnits: false,
        depthTest: true,
        depthWrite: false
    });

    meshes.forEach(child => {

        if (child.getObjectByName("CAD_Contour")) return;

        const edges = new THREE.EdgesGeometry(
            child.geometry,
            CONTOUR_ANGLE
        );

        const geometry = new LineSegmentsGeometry();

        geometry.setPositions(
            edges.attributes.position.array
        );

        edges.dispose();

        const contour = new LineSegments2(
            geometry,
            material
        );

        contour.name = "CAD_Contour";
        contour.renderOrder = 5;

        child.add(contour);
    });
}
