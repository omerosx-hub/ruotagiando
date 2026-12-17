class SoundFX {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    playTone(freq, type, duration, vol = 0.15) {
        if (!this.enabled) return;
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    tick() {
        this.playTone(600, 'triangle', 0.04, 0.08);
    }

    ding() {
        this.playTone(880, 'sine', 0.4, 0.2);
        setTimeout(() => this.playTone(1318.5, 'sine', 0.6, 0.2), 120);
    }

    buzz() {
        this.playTone(140, 'sawtooth', 0.45, 0.2);
    }

    bankrupt() {
        this.playTone(300, 'sawtooth', 0.25, 0.2);
        setTimeout(() => this.playTone(220, 'sawtooth', 0.25, 0.2), 200);
        setTimeout(() => this.playTone(130, 'sawtooth', 0.6, 0.25), 400);
    }

    winRound() {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((n, i) => {
            setTimeout(() => this.playTone(n, 'triangle', 0.35, 0.2), i * 130);
        });
    }
}

const sfx = new SoundFX();
