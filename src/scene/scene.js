// @ts-check
import { step, world } from "../rapier.js";
import { Node } from "../../engine/core.js";
import { arena } from "./arena.js";
import { disc } from "./disc.js";
import { Body } from "../Body.js";
import { PlayerController } from "../PlayerController.js";
import { disc_fx } from "../audio.js";
//import { floor } from "./floor.js";

export const scene = new Node();
const discs = [];

function getRandomInt(d) {
    return Math.floor(Math.random() * 2 * d - d);
}

/**
 * Utility to generate random positions within a range
 * @returns {[number, number, number]} A tuple of three numbers representing x, y, z coordinates.
 */
function randomPosition() {
    const x = getRandomInt(300);
    const y = Math.random() < 0.5 ? 4 : -16;
    const z = getRandomInt(100);
    return [x, y, z];
}
for (let i = 0; i < 10; i++) {
    generateNewDisc();
}
function generateNewDisc() {
    const position = randomPosition();
    const newDisc = disc(`disc_${discs.length}`, position);
    scene.addChild(newDisc);
    discs.push(newDisc);
}

scene.addComponent({
    update(_t, dt) {
        step(dt);
        if (discs.length < 6) {
            setTimeout(() => {
                if (discs.length < 6) {
                    generateNewDisc();
                }
            }, 5000);
        }

        discs.forEach((discNode, index) => {
            const discBody = discNode.getComponentOfType(Body);
            if (discBody) {
                world.intersectionPairsWith(
                    discBody.rigidBody.collider(0),
                    (otherCollider) => {
                        // @ts-ignore
                        const player = otherCollider.parent().userData.parent;
                        player.cycle.getComponentOfType(PlayerController)
                            .boost_available
                            ? (player.disc.hidden = false)
                            : (player.disc.hidden = true);
                        if (player) {
                            disc_fx.play();
                            player.cycle.getComponentOfType(
                                PlayerController,
                            ).boost_available = true;
                            player.cycle.getComponentOfType(
                                PlayerController,
                            ).boost_timer = 0;
                            player.disc.hidden = false;
                            scene.removeChild(discNode);
                            discs.splice(index, 1);
                        }
                    },
                );
            }
        });
    },
});

scene.addChild(arena);
//scene.addChild(floor);
