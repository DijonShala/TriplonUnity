// @ts-check
import { Transform, Node, Camera } from "../../engine/core.js";
import { quat } from "../../extern/glm/index.js";
import { Body } from "../Body.js";
import { KeyControls, PlayerController } from "../PlayerController.js";
import { cycle as c1, cycle2 as c2 } from "./cycle.js";
import { Vector3, Quaternion, world, RAPIER } from "../rapier.js";
import { Trail } from "./trail.js";
import { BoostBar } from "../BoostBar.js";
import { endGame } from "../main.js";

export class Player extends Node {
    /**
     *
     * @param {"p1"|"p2"} [name=p1]
     * @param {import("../../extern/glm/index.js").Vec3Like} pos
     * @param {KeyControls} [key_controls=KeyControls.WASD()]
     */
    constructor(
        name = "p1",
        pos = [250, 1.2, 10],
        key_controls = KeyControls.WASD(),
    ) {
        super(name);
        if (name == "p1") {
            this.addChild(c1);
        } else {
            this.addChild(c2);
        }

        this.cycle = this.children[0];
        this.disc = this.cycle.children[0];
        // apply inital position
        this.cycle.addComponent(
            new Transform({
                translation: pos,
            }),
        );

        // hide disc
        this.disc.hidden = true;
        /** @type{BoostBar?} */
        this.boost_bar = null;

        // add camera
        this.camera = new Node();
        this.camera.addComponent(new Camera());
        // location of camera with respect of cycle
        this.camera.addComponent(
            new Transform({
                translation: [40, 10, 0],
                rotation: quat.create().rotateY(Math.PI / 2),
            }),
        );
        this.cycle.addChild(this.camera);
        // add physique
        this.body = Body.from_node(this.cycle, "player");
        this.cycle.addComponent(this.body);
        // add controller
        this.controller = new PlayerController(this.body, key_controls);
        this.cycle.addComponent(this.controller);
        //add trail
        //get color to use for trail
        const color =
            this.cycle.components[0].primitives[2].material.baseFactor;
        let t = new Trail(`trail_${this.name}`, color);
        this.addChild(t);
        this.trail = this.children[1];
        this.stalePosition = this.body.translation.map((coord) => {
            return Math.round(coord * 1000) / 1000;
        });
        this.prevT = 0;

        this.addComponent({
            update: (t) => {
                if (
                    this.body.translation[1] > 50 ||
                    this.body.translation[1] < -25
                ) {
                    endGame(this.name, "out of arena");
                }

                if (this.prevT == 0) {
                    this.prevT = t;
                }

                const translation = this.body.translation.map((coord) => {
                    return Math.round(coord * 10) / 10;
                });

                if (
                    JSON.stringify(this.stalePosition) ===
                    JSON.stringify(translation)
                ) {
                    if (t - this.prevT >= 3) {
                        endGame(this.name, "was too still");
                    }
                } else {
                    this.stalePosition = this.body.translation.map((coord) => {
                        return Math.round(coord * 10) / 10;
                    });
                    this.prevT = t;
                }
            },
        });

        // HACK physique to make it work like we want

        // we use those colliders only for shape
        for (let i = 0; i < this.body.rigidBody.numColliders(); i++) {
            const collider = this.body.rigidBody.collider(i);
            /*collider.setMassProperties(
                100,    
                new Vector3(0, 0, 0),
                new Vector3(0, 0, 0),
                new Quaternion(0, 0, 0, 1),
            );*/

            collider.setDensity(0);
        }

        // make cycle more stable by adding wights at the bottom
        world.createCollider(
            RAPIER.ColliderDesc.cuboid(0.1, 0.1, 0.001)
                .setMass(100)
                .setFriction(0),
            this.body.rigidBody,
        );
        world.createCollider(
            RAPIER.ColliderDesc.cuboid(0.1, 0.1, 0.001)
                .setTranslation(7, 0, 0)
                .setMass(100)
                .setFriction(0),
            this.body.rigidBody,
        );
        /*
        world.createCollider(
            RAPIER.ColliderDesc.ball(1.5)
                .setTranslation(0, 1.5, 0)
                .setMass(100),
            this.body.rigidBody,
        );
        world.createCollider(
            RAPIER.ColliderDesc.ball(1.5)
                .setTranslation(7, 1.5, 0)
                .setMass(100),
            this.body.rigidBody,
        );
        */
    }

    /**
     * @param {BoostBar} boost_bar
     */
    add_boost_bar(boost_bar) {
        this.boost_bar = boost_bar;
        this.addComponent({
            update: () => {
                if (this.boost_bar) {
                    if (!this.controller.boost_available) {
                        this.disc.hidden = true;
                        this.boost_bar.container.style.display = "none";
                    } else {
                        this.boost_bar.update(
                            this.controller.boost_available,
                            this.controller.boost_timer,
                            this.controller.boost_duration,
                        );
                    }
                }
            },
        });
    }
}
