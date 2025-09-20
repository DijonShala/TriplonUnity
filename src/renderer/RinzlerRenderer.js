// @ts-check

import { mat4 } from "../../extern/glm/index.js";

import * as WebGPU from "../../engine/WebGPU.js";

import {
    Node,
    Camera,
    Texture,
    Material,
    Sampler,
    Primitive,
    Mesh,
} from "../../engine/core.js";

import {
    getLocalModelMatrix,
    getGlobalViewMatrix,
    getProjectionMatrix,
    getModels,
} from "../../engine/core/SceneUtils.js";

import {
    generateMipmaps2D,
    mipLevelCount,
} from "../../engine/WebGPUMipmaps.js";
import { createVertexBuffer } from "../../engine/core/VertexUtils.js";
import { RenderTarget } from "./RenderTarget.js";

/** Workaround Firefox bug */
const FFfix = navigator.userAgent.toLowerCase().includes("firefox");
if (FFfix) console.warn("Firefox workaround is enabled");

/**
 * @type {GPUVertexBufferLayout}
 */
const vertexBufferLayout = {
    arrayStride: 20,
    attributes: [
        {
            // @ts-ignore
            name: "position",
            shaderLocation: 0,
            offset: 0,
            format: "float32x3",
        },
        {
            name: "texcoords",
            shaderLocation: 1,
            offset: 12,
            format: "float32x2",
        },
    ],
};

/**
 * @param {GPUDevice} device
 * @param {GPUShaderModule} module
 * @param {boolean} isOpaque
 * @param {GPUPipelineLayout} layout
 */
async function createRenderPipelineAsync(device, layout, module, isOpaque) {
    const format = navigator.gpu.getPreferredCanvasFormat();
    /**
     * @type {GPUBlendState?}
     */
    let blend = undefined;
    if (!isOpaque) {
        blend = {
            color: {
                operation: "add",
                srcFactor: "one",
                dstFactor: "one-minus-src-alpha",
            },
            alpha: {
                operation: "add",
                srcFactor: "src-alpha",
                dstFactor: "one-minus-src-alpha",
            },
        };
    }
    return await device.createRenderPipelineAsync({
        layout,
        vertex: {
            module,
            buffers: [vertexBufferLayout],
        },
        fragment: {
            module,
            targets: [{ format, blend }],
        },
        depthStencil: {
            format: "depth24plus",
            depthWriteEnabled: isOpaque,
            depthCompare: "less",
        },
    });
}

export class RinzlerRenderer {
    constructor() {
        this.gpuObjects = new WeakMap();
    }

    async initialize() {
        const adapter = await navigator.gpu.requestAdapter();
        const device = await adapter.requestDevice();

        /**
         * @type {GPUDevice}
         * @public
         */
        this.device = device;

        const code = await fetch(
            new URL("RinzlerRenderer.wgsl", import.meta.url),
        ).then((response) => response.text());
        const module = device.createShaderModule({ code });

        // create layouts (we need explicit layouts for reuse in different passes)
        this.bgl0 = device.createBindGroupLayout({
            label: "Camera",
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX,
                    buffer: {},
                },
            ],
        });
        this.bgl1 = device.createBindGroupLayout({
            label: "Model",
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
                    buffer: {},
                },
            ],
        });
        this.bgl2 = device.createBindGroupLayout({
            label: "Material",
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
                    buffer: {},
                },
                {
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
                    texture: {},
                },
                {
                    binding: 2,
                    visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
                    sampler: {},
                },
            ],
        });
        const pipeline_layout = device.createPipelineLayout({
            bindGroupLayouts: [this.bgl0, this.bgl1, this.bgl2],
        });

        const pipelines = await Promise.all([
            createRenderPipelineAsync(device, pipeline_layout, module, true),
            createRenderPipelineAsync(device, pipeline_layout, module, false),
        ]);
        this.opaque_pipeline = pipelines[0];
        this.blend_pipeline = pipelines[1];

        // dummy texture used for textureless meshes
        this.dummy_tex = this.prepareDummyTexture();
    }

    /**
     * @param {import("../../engine/core.js").Sampler} sampler
     */
    prepareSampler(sampler) {
        if (this.gpuObjects.has(sampler)) {
            return this.gpuObjects.get(sampler);
        }

        const gpuSampler = this.device.createSampler(sampler);

        const gpuObjects = { gpuSampler };
        this.gpuObjects.set(sampler, gpuObjects);
        return gpuObjects;
    }

    /**
     * @param {Mesh} mesh
     * @param {GPUVertexBufferLayout} layout
     */
    prepareMesh(mesh, layout) {
        if (this.gpuObjects.has(mesh)) {
            return this.gpuObjects.get(mesh);
        }

        const vertexBufferArrayBuffer = createVertexBuffer(
            mesh.vertices,
            layout,
        );
        const vertexBuffer = WebGPU.createBuffer(this.device, {
            data: vertexBufferArrayBuffer,
            usage: GPUBufferUsage.VERTEX,
        });

        const indexBufferArrayBuffer = new Uint32Array(mesh.indices).buffer;
        const indexBuffer = WebGPU.createBuffer(this.device, {
            data: indexBufferArrayBuffer,
            usage: GPUBufferUsage.INDEX,
        });

        const gpuObjects = { vertexBuffer, indexBuffer };
        this.gpuObjects.set(mesh, gpuObjects);
        return gpuObjects;
    }

    prepareTrail(mesh) {
        const vertexBufferArrayBuffer = createVertexBuffer(
            mesh.vertices,
            vertexBufferLayout,
        );
        const vertexBuffer = WebGPU.createBuffer(this.device, {
            data: vertexBufferArrayBuffer,
            usage: GPUBufferUsage.VERTEX,
        });

        const indexBufferArrayBuffer = new Uint32Array(mesh.indices).buffer;
        const indexBuffer = WebGPU.createBuffer(this.device, {
            data: indexBufferArrayBuffer,
            usage: GPUBufferUsage.INDEX,
        });

        const gpuObjects = { vertexBuffer, indexBuffer };
        this.gpuObjects.set(mesh, gpuObjects);
    }

    /**
     * @param {Node} node
     */
    prepareNode(node) {
        if (this.gpuObjects.has(node)) {
            return this.gpuObjects.get(node);
        }

        const modelUniformBuffer = this.device.createBuffer({
            size: 128,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        const modelBindGroup = this.device.createBindGroup({
            layout: this.bgl1,
            entries: [{ binding: 0, resource: { buffer: modelUniformBuffer } }],
        });

        const gpuObjects = { modelUniformBuffer, modelBindGroup };
        this.gpuObjects.set(node, gpuObjects);
        return gpuObjects;
    }

    /**
     * @param {Camera} camera
     */
    prepareCamera(camera) {
        if (this.gpuObjects.has(camera)) {
            return this.gpuObjects.get(camera);
        }

        const cameraUniformBuffer = this.device.createBuffer({
            size: 128,
            usage:
                GPUBufferUsage.UNIFORM |
                GPUBufferUsage.COPY_DST |
                GPUBufferUsage.VERTEX,
        });

        const cameraBindGroup = this.device.createBindGroup({
            layout: this.bgl0,
            entries: [
                { binding: 0, resource: { buffer: cameraUniformBuffer } },
            ],
        });

        const gpuObjects = { cameraUniformBuffer, cameraBindGroup };
        this.gpuObjects.set(camera, gpuObjects);
        return gpuObjects;
    }

    /**
     * Creates dummy texture with one white pixel
     */
    prepareDummyTexture() {
        let dummy_data = new Uint8Array([255, 255, 255, 255]);
        const gpuTexture = WebGPU.createTextureFromData(this.device, {
            data: dummy_data.buffer,
            size: [1, 1, 1],
            bytesPerRow: dummy_data.byteLength,
            rowsPerImage: 1,
            usage: GPUTextureUsage.TEXTURE_BINDING,
        });
        const { gpuSampler } = this.prepareSampler(new Sampler());
        return { gpuTexture, gpuSampler };
    }

    prepareImage(image, isSRGB = false, mipmap = true) {
        if (this.gpuObjects.has(image)) {
            return this.gpuObjects.get(image);
        }

        const size = [image.width, image.height];

        let gpuTexture;
        if (!mipmap) {
            gpuTexture = WebGPU.createTexture(this.device, {
                source: image,
                format: isSRGB ? "rgba8unorm-srgb" : "rgba8unorm",
            });
        } else {
            gpuTexture = WebGPU.createTexture(this.device, {
                source: image,
                mipLevelCount: mipLevelCount(size),
                format: isSRGB ? "rgba8unorm-srgb" : "rgba8unorm",
            });

            generateMipmaps2D(this.device, gpuTexture);
        }

        const gpuObjects = { gpuTexture };
        this.gpuObjects.set(image, gpuObjects);
        return gpuObjects;
    }

    /**
     * @param {Texture} texture
     */
    prepareTexture(texture) {
        if (this.gpuObjects.has(texture)) {
            return this.gpuObjects.get(texture);
        }

        const { gpuTexture } = this.prepareImage(
            texture.image,
            false,
            texture.mipmap,
        );
        const { gpuSampler } = this.prepareSampler(texture.sampler);

        const gpuObjects = { gpuTexture, gpuSampler };
        this.gpuObjects.set(texture, gpuObjects);
        return gpuObjects;
    }

    /**
     * @param {Material} material
     */
    prepareMaterial(material) {
        if (this.gpuObjects.has(material)) {
            return this.gpuObjects.get(material);
        }

        let baseTexture;
        if (material.baseTexture) {
            baseTexture = this.prepareTexture(material.baseTexture);
        } else {
            baseTexture = this.dummy_tex;
        }

        const materialUniformBuffer = this.device.createBuffer({
            size:
                4 * Float32Array.BYTES_PER_ELEMENT + // vec4f
                4 * Float32Array.BYTES_PER_ELEMENT, // f32
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        const materialBindGroup = this.device.createBindGroup({
            layout: this.bgl2,
            entries: [
                { binding: 0, resource: { buffer: materialUniformBuffer } },
                { binding: 1, resource: baseTexture.gpuTexture.createView() },
                { binding: 2, resource: baseTexture.gpuSampler },
            ],
        });

        const gpuObjects = { materialUniformBuffer, materialBindGroup };
        this.gpuObjects.set(material, gpuObjects);
        return gpuObjects;
    }

    /**
     * @param {Node} scene
     * @param {RenderTarget} render_target
     */
    render(scene, render_target) {
        render_target.maybeRecreateDepthTexture();

        // prepare camera bindgroup (this is same for both passes)
        const cameraComponent = render_target.camera.getComponentOfType(Camera);
        const viewMatrix = getGlobalViewMatrix(render_target.camera);
        const projectionMatrix = getProjectionMatrix(render_target.camera);
        const { cameraUniformBuffer, cameraBindGroup } =
            this.prepareCamera(cameraComponent);
        this.device.queue.writeBuffer(cameraUniformBuffer, 0, viewMatrix);
        this.device.queue.writeBuffer(
            cameraUniformBuffer,
            64,
            projectionMatrix,
        );

        // OPAQUE PASS
        {
            const encoder = this.device.createCommandEncoder();
            this.renderPass = encoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: render_target.context
                            .getCurrentTexture()
                            .createView(),
                        //clearValue: [1, 1, 1, 1],
                        loadOp: "clear",
                        storeOp: "store",
                    },
                ],
                depthStencilAttachment: {
                    view: render_target.depthTexture.createView(),
                    depthClearValue: 1,
                    depthLoadOp: "clear",
                    depthStoreOp: "store",
                },
            });
            this.renderPass.setPipeline(this.opaque_pipeline);
            this.renderPass.setBindGroup(0, cameraBindGroup);

            this.renderNode(scene, true);

            this.renderPass.end();
            this.device.queue.submit([encoder.finish()]);
        }

        // BLEND PASS
        {
            const encoder = this.device.createCommandEncoder();
            this.renderPass = encoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: render_target.context
                            .getCurrentTexture()
                            .createView(),
                        loadOp: "load", // reuse data from previous pass
                        storeOp: "store",
                    },
                ],
                depthStencilAttachment: {
                    view: render_target.depthTexture.createView(),
                    // in BLEND pass we do not need to write results of depth pass
                    depthReadOnly: FFfix ? undefined : true,
                    depthLoadOp: FFfix ? "load" : undefined,
                    depthStoreOp: FFfix ? "discard" : undefined,
                },
            });
            this.renderPass.setPipeline(this.blend_pipeline);
            this.renderPass.setBindGroup(0, cameraBindGroup);

            this.renderNode(scene, false);

            this.renderPass.end();
            this.device.queue.submit([encoder.finish()]);
        }
    }

    /**
     * @param {Node} node
     * @param {boolean} opaque_pass
     * @param {import("extern/glm/mat4.js").Mat4Like} modelMatrix
     */
    renderNode(node, opaque_pass, modelMatrix = mat4.create()) {
        // skip rendering hidden nodes
        if (node.hidden) return;

        const localMatrix = getLocalModelMatrix(node);
        modelMatrix = mat4.multiply(mat4.create(), modelMatrix, localMatrix);
        const normalMatrix = mat4.normalFromMat4(mat4.create(), modelMatrix);

        const { modelUniformBuffer, modelBindGroup } = this.prepareNode(node);
        // @ts-ignore
        this.device.queue.writeBuffer(modelUniformBuffer, 0, modelMatrix);
        // @ts-ignore
        this.device.queue.writeBuffer(modelUniformBuffer, 64, normalMatrix);
        this.renderPass.setBindGroup(1, modelBindGroup);

        for (const model of getModels(node)) {
            for (const primitive of model.primitives) {
                if (!isInThisPass(opaque_pass, primitive.material.alphaMode)) {
                    continue; // skip rendering primitive if not in pass
                }
                this.renderPrimitive(primitive);
            }
        }

        for (const child of node.children) {
            this.renderNode(child, opaque_pass, modelMatrix);
        }
    }

    /**
     * @param {Primitive} primitive
     */
    renderPrimitive(primitive) {
        const { materialUniformBuffer, materialBindGroup } =
            this.prepareMaterial(primitive.material);
        this.device.queue.writeBuffer(
            materialUniformBuffer,
            0,
            new Float32Array(primitive.material.baseFactor),
        );
        // per GLTF spec alphaCutoff is only applied in MASK mode
        // (a<0.0) => always false (even when a=0.0) => no discard
        const alphaCutoff =
            primitive.material.alphaMode == "MASK"
                ? primitive.material.alphaCutoff
                : 0.0;
        this.device.queue.writeBuffer(
            materialUniformBuffer,
            16,
            new Float32Array([alphaCutoff, 0, 0, 0]),
        );
        this.renderPass.setBindGroup(2, materialBindGroup);
        const { vertexBuffer, indexBuffer } = this.prepareMesh(
            primitive.mesh,
            vertexBufferLayout,
        );
        this.renderPass.setVertexBuffer(0, vertexBuffer);
        this.renderPass.setIndexBuffer(indexBuffer, "uint32");

        this.renderPass.drawIndexed(primitive.mesh.indices.length);
    }
}

/**
 * Returns true if it sould be rendered in this pass given current pass and alphaMode
 * @param {boolean} opaque_pass
 * @param {import('../../engine/core/Material.js').AlphaMode} alphaMode
 * @returns {boolean}
 */
function isInThisPass(opaque_pass, alphaMode) {
    if (opaque_pass) {
        return alphaMode == "OPAQUE" || alphaMode == "MASK";
    } else {
        return alphaMode == "BLEND";
    }
}
