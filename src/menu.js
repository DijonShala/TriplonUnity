import { add_p1, add_p2, game_loop } from "./main.js";
import { intro_music, ambient_music } from "./audio.js";
const singlePlayerButton = document.getElementById("singleplayer");
const multiplayerButton = document.getElementById("multiplayer");
const instructionsDiv = document.getElementById("instructions");
const playButton = document.getElementById("play");
const startscreenDiv = document.getElementById("startscreen");
const fullscreenDiv = document.querySelector(".fullscreen");
const survivalTimerDiv = document.getElementById("survival-timer");
const survivalTimeDiv = document.getElementById("survival-time");
const survivalTimeValueSpan = document.getElementById("survival-time-value");
const infoButton = document.getElementById("infoButton");
const overlay = document.getElementById("overlay");
const closeOverlay = document.getElementById("closeOverlay");

intro_music.play().catch((_) => {
    /*Ignore autoplay blocked errors*/
});

infoButton.addEventListener("click", () => {
    overlay.style.display = "flex";
});
closeOverlay.addEventListener("click", () => {
    overlay.style.display = "none";
});
overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
        overlay.style.display = "none";
    }
});

/**
 * @typedef {'single'|'multi'} GameMode
 * @type {GameMode?}
 */
let gameMode = null;

let survivalTime = 0;
let timeInterval = null;

/**
 *
 * @param {GameMode} mode
 */
function displayInstructions(mode) {
    if (mode === "single") {
        instructionsDiv.textContent = "Use WASD to move and Space to boost.";
    } else if (mode === "multi") {
        instructionsDiv.textContent =
            "Player 1: (WASD) to move and Space to Boost | Player 2: (Arrow Keys) and right shift to Boost.";
    }
    instructionsDiv.style.display = "flex";
    playButton.style.display = "block";
}

function startSurvivalTimer() {
    survivalTime = 0;
    survivalTimerDiv.style.display = "block";
    timeInterval = setInterval(() => {
        survivalTime++;
        const minutes = Math.floor(survivalTime / 60);
        const seconds = survivalTime % 60;
        survivalTimeValueSpan.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }, 1000);
}

function stopSurvivalTimer() {
    clearInterval(timeInterval);
    survivalTimerDiv.style.display = "none";
}

singlePlayerButton.addEventListener("click", () => {
    gameMode = "single";
    intro_music.ensure_playing();
    displayInstructions(gameMode);
});

multiplayerButton.addEventListener("click", () => {
    gameMode = "multi";
    intro_music.ensure_playing();
    displayInstructions(gameMode);
});

playButton.addEventListener("click", () => {
    startscreenDiv.style.display = "none";
    fullscreenDiv.style.display = "block";
    intro_music.stop();
    ambient_music.play();
    if (gameMode == "single") {
        startSurvivalTimer();
        add_p1();
    } else if (gameMode == "multi") {
        add_p1();
        add_p2();
    }
    game_loop.start();
});

export function showEndGameDisplay(loser) {
    const endGameDisplay = document.getElementById("end-game-display");
    const endGameMessage = document.getElementById("end-game-message");
    const timeValue = document.getElementById("time-value");
    endGameDisplay.style.display = "flex";
    if (gameMode == "single") {
        endGameMessage.textContent = "Game Over";
        survivalTimeDiv.hidden = false;
        stopSurvivalTimer();
        if (timeValue) {
            const minutes = Math.floor(survivalTime / 60);
            const seconds = survivalTime % 60;
            timeValue.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
        }
    } else {
        survivalTimeDiv.hidden = true;
        if (loser == "p1") loser = "Player 1";
        if (loser == "p2") loser = "Player 2";
        endGameMessage.textContent = `${loser} LOST`;
    }

    document.getElementById("restart-button").onclick = () => {
        location.reload();
    };
}
