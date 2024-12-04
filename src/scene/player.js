// @ts-check
import { Transform, Node, Camera } from "../../engine/core.js";
import { quat } from "../../extern/glm/index.js";
import { Body } from "../Body.js";
import { KeyControls, PlayerController } from "../PlayerController.js";
import { cycle as c1, cycle2 as c2 } from "./cycle.js";
import { Vector3, Quaternion, world, RAPIER } from "../rapier.js";
import { Trail } from "./trail.js";

export class Player extends Node {
    /**
     *
     * @param {"p1"|"p2"} [name=p1]
     * @param {import("../../extern/glm/index.js").Vec3Like} pos
     * @param {KeyControls} [key_controls=KeyControls.WASD()]
     */
    constructor(
        name = "p1",
        pos = [0, 10, -50],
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
                rotation: quat.create().rotateY(Math.PI / 2),
            }),
        );

        // hide disc
        this.disc.hidden = true;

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
        this.cycle.addComponent(new PlayerController(this.body, key_controls));
        //add trail
        //get color to use for trail
        const color =
            this.cycle.components[0].primitives[2].material.baseFactor;
        let t = new Trail(`trail_${this.name}`, color);
        this.addChild(t);
        this.trail = this.children[1];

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
}
