// @ts-check
import { UpdateSystem } from "../engine/systems/UpdateSystem.js";
import { RinzlerRenderer } from "./renderer/RinzlerRenderer.js";
import { scene } from "./scene/scene.js";
import { Player } from "./scene/player.js";
import { RenderTarget } from "./renderer/RenderTarget.js";
import { KeyControls, PlayerController } from "./PlayerController.js";
import { BoostBar } from "./BoostBar.js";
import { ambient_music, end_fx, intro_music } from "./audio.js";
import { showEndGameDisplay } from "./menu.js";

//import { dbgcamera } from "./scene/dbgcamera.js";

export const renderer = new RinzlerRenderer();
await renderer.initialize();

const canvas1 = document.getElementById("canvas-p1");
let p1 = null;
export let p1BoostBar = null;
let p2 = null;
export let p2BoostBar = null;
const render_targets = [];
export function add_p1() {
    if (!p1) {
        p1 = new Player();
        scene.addChild(p1);
        p1BoostBar = new BoostBar(canvas1, {
            color: "green",
            position: "center",
        });
        render_targets.push(
            new RenderTarget(
                renderer.device,
                // @ts-ignore
                canvas1,
                p1.camera,
            ),
        );
    }
}

export function add_p2() {
    if (canvas1.classList.contains("halfscreen")) {
        return null;
    }
    canvas1.classList.add("halfscreen");
    p1BoostBar = new BoostBar(canvas1, { color: "green", position: "left" });
    canvas1.insertAdjacentHTML(
        "afterend",
        `<canvas class="halfscreen" id="canvas-p2"> </canvas>`,
    );
    const canvas2 = document.getElementById("canvas-p2");
    p2 = new Player("p2", [250, 10, -10], KeyControls.ARROWS());
    scene.addChild(p2);
    p2BoostBar = new BoostBar(canvas2, { color: "#5113ff", position: "right" });
    render_targets.push(
        new RenderTarget(
            renderer.device,
            // @ts-ignore
            canvas2,
            p2.camera,
        ),
    );
    return p2BoostBar;
}
//add_p2();
// uncomment to enable dbg camera
let game_loop = new UpdateSystem({
    update: (t, dt) => {
        scene.traverse((node) => {
            for (const component of node.components) {
                component.update?.(t, dt);
            }
        });
        const p1Controller = p1
            ? p1.cycle.getComponentOfType(PlayerController)
            : null;
        const p2Controller = p2
            ? p2.cycle.getComponentOfType(PlayerController)
            : null;
        if (p1) {
            if (!p1Controller.boost_available) {
                p1.disc.hidden = true;
                p1BoostBar.container.style.display = "none";
            } else {
                p1BoostBar.update(
                    p1Controller.boost_available,
                    p1Controller.boost_timer,
                    p1Controller.boost_duration,
                );
            }
        }
        if (p2) {
            if (!p2Controller.boost_available) {
                p2.disc.hidden = true;
                p2BoostBar.container.style.display = "none";
            } else {
                p2BoostBar.update(
                    p2Controller.boost_available,
                    p2Controller.boost_timer,
                    p2Controller.boost_duration,
                );
            }
        }
    },
    render: () => {
        render_targets.forEach((render_target) => {
            renderer.render(scene, render_target);
        });
    },
});
game_loop.start();

let gameEnded = false;
/**
 * @param {string} loser
 */
export function endGame(loser) {
    if (gameEnded) return;
    console.log("endgame");
    gameEnded = true;
    game_loop.stop();
    end_fx.play();
    ambient_music.stop();
    // play intro after fx
    setTimeout(() => {
        intro_music.play();
    }, 5000);
    showEndGameDisplay(loser);
}
