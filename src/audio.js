// @ts-check

export class AudioPlayer {
    /**
     * @param {string} src
     * @param {number} [volume=0.5]
     * @param {boolean} [loop=false]
     */
    constructor(src, volume = 0.5, loop = false) {
        this.src = src;
        this.audio = new Audio(src);
        this.audio.loop = loop;
        this.audio.volume = volume;
    }

    /**
     * Plays audio from start
     * @returns {Promise<void>}
     */
    play() {
        this.audio.currentTime = 0;
        return this.audio.play();
    }

    /**
     * starts playing if not already
     */
    ensure_playing() {
        if (intro_music.audio.paused) {
            this.audio.play();
        }
    }

    stop() {
        this.audio.pause();
    }
}

export const intro_music = new AudioPlayer(
    new URL(
        "../assets/Karl Casey - White Bat X - 14 Midnight.ogg",
        import.meta.url,
    ).toString(),
    0.05,
    true,
);
export const ambient_music = new AudioPlayer(
    new URL("../assets/Arena (Ambient remix).opus", import.meta.url).toString(),
    0.7,
    true,
);
export const disc_fx = new AudioPlayer(
    new URL("../assets/eol_low_synth.opus", import.meta.url).toString(),
    0.25,
);
//export const eol_low_fx = new AudioPlayer("../assets/eol_synth.opus", 0.25);
//export const disc_fx = new AudioPlayer("../assets/The Son Of Disc.opus", 0.1);
export const end_fx = new AudioPlayer(
    new URL("../assets/Armory end.opus", import.meta.url).toString(),
    0.25,
);
