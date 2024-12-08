// @ts-check
export class BoostBar {
    /**
     * @param {HTMLElement} canvas
     * @param {Object} options
     * @param {string} options.color
     * @param {string} options.position
     */
    constructor(canvas, options = { color: "green", position: "left" }) {
        this.canvas = canvas;
        const { color, position } = options;

        this.container = document.createElement("div");
        this.container.classList.add("boost-bar-container", position);
        this.canvas.parentElement.appendChild(this.container);

        this.bar = document.createElement("div");
        this.bar.classList.add("boost-bar");
        this.bar.style.backgroundColor = color;
        this.container.appendChild(this.bar);

        if (position === "center") {
            this.centerBoostBar();
        }
    }
    centerBoostBar() {
        this.container.style.position = "absolute";
        this.container.style.top = "20%";
        this.container.style.left = "50%";
        this.container.style.transform = "translate(-50%, -50%)";
    }

    /**
     * @param {boolean} boostAvailable
     * @param {number} boostTimer
     * @param {number} boostDuration
     */
    update(boostAvailable, boostTimer, boostDuration) {
        if (boostAvailable) {
            const boostPercentage = 1 - boostTimer / boostDuration;
            this.bar.style.width = `${boostPercentage * 100}%`;
            this.container.style.display = "block";
        }
    }
}
