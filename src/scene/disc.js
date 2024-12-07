// @ts-check
import { Node, Model, Transform } from "../../engine/core.js";
import { GLTFLoader } from "../../engine/loaders/GLTFLoader.js";
import { Body } from "../Body.js";
import { scene } from "./scene.js";
import { world } from "../rapier.js";
import { PlayerController } from "../PlayerController.js";
import { RotateAnimator } from "../../engine/animators/RotateAnimator.js";
import { TranslateAnimator } from "../../engine/animators/TranslateAnimator.js";

const loader = new GLTFLoader();
// src https://blendswap.com/blend/4098
await loader.load(new URL("../../assets/disc.gltf", import.meta.url));
const disc_model = loader.loadScene(0);
/**
 * Creates new disc (model is still shared)
 * @param {string} name
 * @param {import("../../extern/glm/index.js").Vec3Like} position
 */
export function disc(name, position) {
    let d = new Node();
    d.name = name;
    d.addComponent(
        new Transform({
            translation: position,
        }),
    );
    let modelComponent = null;
    if (disc_model.children) {
        for (let child of disc_model.children) {
            modelComponent = child.getComponentOfType(Model);
            if (modelComponent) break;
        }
    }

    if (modelComponent) {
        d.addComponent(modelComponent);
    } else {
        // console.error("Model component not found");
    }

    const body = Body.from_node(d, "wall"); // Set as a "wall" (sensor) for detection only
    d.addComponent(body);

    // Add RotateAnimator if options are provided
    const rotAnimator = new RotateAnimator(d, {
        startRotation: [0.707, 0, 0, 0.707],
        endRotation: [0, -0.707, 0.707, 0],
        startTime: 0,
        duration: 2.4,
        loop: true,
    });
    const traAnimator = new TranslateAnimator(d, {
        amplitude: 1.5,
        frequency: 240, // Number of oscillations per second
        loop: true,
    });
    d.addComponent(rotAnimator);
    d.addComponent(traAnimator);

    return d;
}
