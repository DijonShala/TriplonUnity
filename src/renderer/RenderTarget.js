// @ts-check

import { ResizeSystem } from "../../engine/systems/ResizeSystem.js";
import { Camera } from "../../engine/core.js";

/**
 * Represents camera and it's associated canvas
 */
export class RenderTarget {
    /**
     * @param {GPUDevice} device
     * @param {HTMLCanvasElement} canvas
     * @param {import('../../engine/core.js').Node} camera
     */
    constructor(device, canvas, camera) {
        this.canvas = canvas;
        this.camera = camera;
        /**
         * @type {GPUCanvasContext}
         * @public
         */
        this.context = this.canvas.getContext("webgpu");
        this.device = device;
        // this is not ideal but we assume this is in sync with renderer
        const format = navigator.gpu.getPreferredCanvasFormat();
        this.context.configure({
            device,
            format,
            alphaMode: "premultiplied",
        });
        this.maybeRecreateDepthTexture(true);
        this.resize_system = new ResizeSystem({
            canvas,
            resize: ({ displaySize: { width, height } }) => {
                camera.getComponentOfType(Camera).aspect = width / height;
            },
        });
        this.resize_system.start();
    }

    maybeRecreateDepthTexture(force = false) {
        if (
            force ||
            this.depthTexture.width !== this.canvas.width ||
            this.depthTexture.height !== this.canvas.height
        ) {
            this.depthTexture?.destroy();
            this.depthTexture = this.device.createTexture({
                format: "depth24plus",
                size: [this.canvas.width, this.canvas.height],
                usage: GPUTextureUsage.RENDER_ATTACHMENT,
            });
        }
    }
}
