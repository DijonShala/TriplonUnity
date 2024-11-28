// @ts-check
import { GLTFLoader } from "../../engine/loaders/GLTFLoader.js";
// src https://blendswap.com/blend/4098
async function load_cycle(second = false) {
    const loader = new GLTFLoader();
    if (second) {
        await loader.load(new URL("../../assets/cycle2.gltf", import.meta.url));
    } else {
        await loader.load(new URL("../../assets/cycle.gltf", import.meta.url));
    }
    const cycle_model = loader.loadScene(0);
    const cycle = cycle_model.removeChild(cycle_model.children[0]);
    // make disc be a child of cycle
    cycle.addChild(cycle_model.removeChild(cycle_model.children[0]));
    return cycle;
}

export const cycle = await load_cycle();
export const cycle2 = await load_cycle(true);
