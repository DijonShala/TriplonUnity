// @ts-check
import { Node, Model, Transform } from "../../engine/core.js";
import { GLTFLoader } from "../../engine/loaders/GLTFLoader.js";
import { Body } from "../Body.js";
import { scene } from "./scene.js";
import { world } from "../rapier.js";
import { PlayerController } from "../PlayerController.js";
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
            rotation: [Math.PI / 5, 0, 0, 1],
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

    return d;
}
