import {
    Node,
    Model,
    Primitive,
    Material,
    Mesh,
    Vertex,
} from "../../engine/core.js";
import { vec3 } from "../../extern/glm/index.js";
import { world, RAPIER } from "../rapier.js";
import { renderer, endGame } from "../main.js";

export class Trail extends Node {
    constructor(
        name = "trail",
        color = [0, 0.8666654229164124, 0.012446219101548195, 1],
    ) {
        super(name);
        const mesh = new Mesh();
        mesh.name = "trail";
        this.body = [];
        this.body.rigidBody = world.createRigidBody(
            new RAPIER.RigidBodyDesc(RAPIER.RigidBodyType.Fixed),
        );
        this.body.colliders = [];
        color[3] = 0.4; // set alpha
        // premultiply alpha
        color[0] *= color[3];
        color[1] *= color[3];
        color[2] *= color[3];
        this.addComponent(
            new Model({
                primitives: [
                    new Primitive({
                        mesh,
                        material: new Material({
                            // barva sledi
                            baseFactor: color,
                            alphaMode: "BLEND",
                        }),
                    }),
                ],
            }),
        );

        this.addComponent({
            update: this.update.bind(this),
        });
    }
    // Move update function out of addComponent for clarity
    update(t) {
        this.body.colliders.forEach((collider) => {
            world.intersectionPairsWith(collider, (otherCollider) => {
                // This closure is called on each collider potentially
                // intersecting the collider `collider`.
                const player = otherCollider.parent().userData.parent;
                endGame(player.name);
                console.log(`${player.name} crashed in the ${this.name}!`);
            });
        });

        const mesh = this.components[0].primitives[0].mesh;
        const matrika = this.parent.body.matrix;
        let ix = mesh.vertices.length;
        const dist = 3; // threshold distance for new vertex to be mapped

        const a = [8.69, 2.8, 0.1];
        const c = [8.69, 2.8, -0.1];
        vec3.transformMat4(a, a, matrika);
        vec3.transformMat4(c, c, matrika);

        if (
            ix >= 4 &&
            (vec3.distance(a, mesh.vertices[ix - 4].position) <= dist ||
                vec3.distance(c, mesh.vertices[ix - 2]) <= dist)
        ) {
            // if left or right distance is smaller than threshold do not proceed
            return;
        }

        const b = [8.69, 0.5, 0.1];
        const d = [8.69, 0.5, -0.1];
        vec3.transformMat4(b, b, matrika);
        vec3.transformMat4(d, d, matrika);

        // Add new vertices
        mesh.vertices.push(new Vertex({ position: a }));
        mesh.vertices.push(new Vertex({ position: b }));
        mesh.vertices.push(new Vertex({ position: c }));
        mesh.vertices.push(new Vertex({ position: d }));
        ix += 4;
        // Add triangles
        if (ix == 4) {
            mesh.indices.push(0, 1, 2, 1, 2, 3);
        } else {
            /*else if( ix == x) { // change to a multiple of 4 of how many points you want to be remebered for trace
             *        mesh.vertices.shift();     // deletion of trail for bigger than x vertices
             *        mesh.vertices.shift();
             *        mesh.vertices.shift();
             *        mesh.vertices.shift();
             *}
             */
            mesh.indices.push(ix - 8, ix - 7, ix - 4, ix - 7, ix - 4, ix - 3);
            mesh.indices.push(ix - 8, ix - 6, ix - 4, ix - 6, ix - 4, ix - 2);
            mesh.indices.push(ix - 6, ix - 5, ix - 2, ix - 5, ix - 2, ix - 1);
            mesh.indices.push(ix - 7, ix - 5, ix - 3, ix - 5, ix - 3, ix - 1);
        }

        renderer.prepareTrail(mesh);

        const vertices = mesh.vertices.flatMap((vertex, ix, arr) =>
            ix >= arr.length - 8 ? vertex.position : [],
        );

        const indices =
            mesh.indices.length > 6 ? mesh.indices.slice(6, 30) : mesh.indices;

        const collider = world.createCollider(
            RAPIER.ColliderDesc.trimesh(
                new Float32Array(vertices),
                new Uint32Array(indices),
            ).setSensor(true),
            this.body.rigidBody,
        );

        this.body.colliders.push(collider);
    }
}
