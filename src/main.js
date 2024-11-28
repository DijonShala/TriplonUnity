// @ts-check
import { UpdateSystem } from "../engine/systems/UpdateSystem.js";
import { RinzlerRenderer } from "./renderer/RinzlerRenderer.js";
import { scene } from "./scene/scene.js";
import { Player } from "./scene/player.js";
import { RenderTarget } from "./renderer/RenderTarget.js";
import { KeyControls } from "./PlayerController.js";

const renderer = new RinzlerRenderer();
await renderer.initialize();

// p1 player is hardcoded because it's always needed
const canvas1 = document.getElementById("canvas-p1");
let p1 = new Player();
scene.addChild(p1);
const render_targets = [
    new RenderTarget(
        renderer.device,
        // @ts-ignore
        canvas1,
        p1.camera,
    ),
];

function add_p2() {
    if (canvas1.classList.contains("halfscreen")) {
        return null;
    }
    canvas1.classList.add("halfscreen");
    canvas1.insertAdjacentHTML(
        "afterend",
        `<canvas class="halfscreen" id="canvas-p2"> </canvas>`,
    );
    const canvas2 = document.getElementById("canvas-p2");
    let p2 = new Player("p2", [-20, 10, -50], KeyControls.ARROWS());
    scene.addChild(p2);
    render_targets.push(
        new RenderTarget(
            renderer.device,
            // @ts-ignore
            canvas2,
            p2.camera,
        ),
    );
}
//add_p2();

// uncomment to enable dbg camera
/*
import { dbgcamera } from "./scene/dbgcamera.js";
camera = dbgcamera;
*/

new UpdateSystem({
    update: (t, dt) => {
        scene.traverse((node) => {
            for (const component of node.components) {
                component.update?.(t, dt);
            }
        });
    },
    render: () => {
        render_targets.forEach((render_target) => {
            renderer.render(scene, render_target);
        });
    },
}).start();
