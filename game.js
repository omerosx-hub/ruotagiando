// ============================================================================
// Ruota della Fortuna - Logica completa di gioco (game.js)
// Include: Timer turno 15s, sintesi vocale (Web Speech API) e icone Unicode sicure
// ============================================================================

const CONFIG = {
  TURN_SECONDS: 15,
  VOWEL_COST: 250,
  SPEECH_LANG: "it-IT",
  ICONS: {
    SPIN: "?",      // Triangolo avvio
    TIMER: "?",     // Cronometro
    VOICE_ON: "?",  // Nota musicale
    VOICE_OFF: "?", // Croce
    TROPHY: "?",    // Stella piena
    WARN: "?",      // Avviso
    COIN: "?"       // Gettone
  }
};

const WHEEL_SEGMENTS = [
  { label: "500", type: "cash", value: 500, color: "#2563eb" },
  { label: "PASSA", type: "lose_turn", value: 0, color: "#64748b" },
  { label: "300", type: "cash", value: 300, color: "#059669" },
  { label: "750", type: "cash", value: 750, color: "#d97706" },
  { label: "BANCAROTTA", type: "bankrupt", value: 0, color: "#dc2626" },
  { label: "400", type: "cash", value: 400, color: "#7c3aed" },
  { label: "1000", type: "cash", value: 1000, color: "#db2777" },
  { label: "200", type: "cash", value: 200, color: "#0891b2" },
  { label: "600", type: "cash", value: 600, color: "#16a34a" },
  { label: "JOLLY", type: "jolly", value: 500, color: "#ea580c" },
  { label: "350", type: "cash", value: 350, color: "#4f46e5" },
  { label: "850", type: "cash", value: 850, color: "#0d9488" }
];

const PUZZLES = [
  { category: "PROVERBI ITALIANI", phrase: "CHI DORME NON PIGLIA PESCI" },
  { category: "GEOGRAFIA", phrase: "IL MONTE BIANCO E LA VETTA PIU ALTA" },
  { category: "CUCINA", phrase: "SPAGHETTI ALLA CARBONARA CON GUANCIALE" },
  { category: "SCIENZA", phrase: "LA VELOCITA DELLA LUCE NEL VUOTO" },
  { category: "CULTURA", phrase: "LA DIVINA COMMEDIA DI DANTE ALIGHIERI" }
];

const VOWELS = new Set(["A", "E", "I", "O", "U"]);

class VoiceAnnouncer {
  constructor(lang = CONFIG.SPEECH_LANG) {
    this.lang = lang;
    this.enabled = true;
    this.synth = typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis
      : null;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled && this.synth) {
      this.synth.cancel();
    }
  }

  say(text) {
    if (!this.enabled || !this.synth || !text) return;
    try {
      this.synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.lang;
      utterance.rate = 1.04;
      utterance.pitch = 1.0;
      this.synth.speak(utterance);
    } catch (_err) {
      // Ignora errori su browser con sintesi vocale bloccata
    }
  }
}

class TurnTimer {
  constructor(durationSec = CONFIG.TURN_SECONDS, onTick = () => {}, onExpire = () => {}) {
    this.durationSec = durationSec;
    this.remaining = durationSec;
    this.onTick = onTick;
    this.onExpire = onExpire;
    this.intervalId = null;
  }

  start() {
    this.stop();
    this.remaining = this.durationSec;
    this.onTick(this.remaining);
    this.intervalId = setInterval(() => {
      this.remaining -= 1;
      if (this.remaining <= 0) {
        this.remaining = 0;
        this.onTick(0);
        this.stop();
        this.onExpire();
      } else {
        this.onTick(this.remaining);
      }
    }, 1000);
  }

  stop() {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

class WheelOfFortuneGame {
  constructor(players = ["Giocatore 1", "Giocatore 2"], listeners = {}) {
    this.players = players.map((name) => ({
      name,
      roundScore: 0,
      totalScore: 0,
      hasJolly: false
    }));
    this.listeners = listeners;
    this.announcer = new VoiceAnnouncer();
    this.currentPlayerIndex = 0;
    this.puzzleIndex = 0;
    this.revealedLetters = new Set();
    this.usedLetters = new Set();
    this.currentSegment = null;
    this.wheelAngle = 0;
    this.phase = "IDLE"; // IDLE | SPINNING | GUESS_CONSONANT | BUY_OR_SOLVE | ROUND_OVER
    this.timer = new TurnTimer(
      CONFIG.TURN_SECONDS,
      (sec) => this.emit("timer", { remaining: sec, icon: CONFIG.ICONS.TIMER }),
      () => this.handleTimeout()
    );
    this.loadPuzzle(0);
  }

  emit(event, payload) {
    if (typeof this.listeners[event] === "function") {
      this.listeners[event](payload, this.getState());
    }
  }

  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  get currentPuzzle() {
    return PUZZLES[this.puzzleIndex % PUZZLES.length];
  }

  loadPuzzle(index) {
    this.puzzleIndex = index;
    this.revealedLetters.clear();
    this.usedLetters.clear();
    this.currentSegment = null;
    this.phase = "IDLE";
    this.players.forEach((p) => { p.roundScore = 0; });
    this.timer.stop();
    const msg = "Nuovo round! Categoria: " + this.currentPuzzle.category;
    this.announcer.say(msg);
    this.emit("status", { text: msg });
  }

  spinWheel() {
    if (this.phase !== "IDLE" && this.phase !== "BUY_OR_SOLVE") return null;
    this.timer.stop();
    this.phase = "SPINNING";
    const segmentIndex = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segment = WHEEL_SEGMENTS[segmentIndex];
    const sliceDeg = 360 / WHEEL_SEGMENTS.length;
    const extraSpins = (4 + Math.floor(Math.random() * 3)) * 360;
    this.wheelAngle = (this.wheelAngle + extraSpins + segmentIndex * sliceDeg) % 36000;
    this.currentSegment = segment;

    this.emit("spin", { segment, angle: this.wheelAngle, icon: CONFIG.ICONS.SPIN });

    setTimeout(() => {
      this.resolveSpin(segment);
    }, 1800);

    return segment;
  }

  resolveSpin(segment) {
    const player = this.currentPlayer;
    if (segment.type === "bankrupt") {
      player.roundScore = 0;
      const msg = CONFIG.ICONS.WARN + " Bancarotta per " + player.name + "!";
      this.announcer.say("Oh no, bancarotta! Il turno passa.");
      this.emit("status", { text: msg });
      this.nextTurn();
      return;
    }

    if (segment.type === "lose_turn") {
      const msg = CONFIG.ICONS.WARN + " Passa il turno, " + player.name + ".";
      this.announcer.say("Passa il turno!");
      this.emit("status", { text: msg });
      this.nextTurn();
      return;
    }

    this.phase = "GUESS_CONSONANT";
    const msg = player.name + ", hai 15 secondi per chiamare una consonante da " + segment.value + " punti.";
    this.announcer.say(segment.label + " punti! Chiama una consonante.");
    this.emit("status", { text: msg });
    this.timer.start();
  }

  guessConsonant(rawLetter) {
    if (this.phase !== "GUESS_CONSONANT") return false;
    const letter = String(rawLetter || "").trim().toUpperCase();
    if (!/^[A-Z]$/.test(letter) || VOWELS.has(letter) || this.usedLetters.has(letter)) {
      this.announcer.say("Consonante non valida o gia chiamata.");
      return false;
    }

    this.timer.stop();
    this.usedLetters.add(letter);
    const matches = this.countOccurrences(letter);

    if (matches > 0) {
      this.revealedLetters.add(letter);
      const earned = matches * (this.currentSegment ? this.currentSegment.value : 0);
      this.currentPlayer.roundScore += earned;
      if (this.currentSegment && this.currentSegment.type === "jolly") {
        this.currentPlayer.hasJolly = true;
      }
      this.phase = "BUY_OR_SOLVE";
      const msg = "Ci sono " + matches + " " + letter + "! +" + earned + " punti.";
      this.announcer.say(msg);
      this.emit("status", { text: msg });
      this.timer.start();
      return true;
    }

    const msg = "Nessuna " + letter + " nel tabellone.";
    this.announcer.say(msg);
    this.emit("status", { text: msg });
    this.nextTurn();
    return false;
  }

  buyVowel(rawVowel) {
    if (this.phase !== "BUY_OR_SOLVE" && this.phase !== "IDLE") return false;
    const vowel = String(rawVowel || "").trim().toUpperCase();
    if (!VOWELS.has(vowel) || this.usedLetters.has(vowel)) return false;
    if (this.currentPlayer.roundScore < CONFIG.VOWEL_COST) {
      this.announcer.say("Punti insufficienti per comprare una vocale.");
      return false;
    }

    this.timer.stop();
    this.currentPlayer.roundScore -= CONFIG.VOWEL_COST;
    this.usedLetters.add(vowel);
    const matches = this.countOccurrences(vowel);

    if (matches > 0) {
      this.revealedLetters.add(vowel);
      const msg = "Vocale " + vowel + " presente (" + matches + ").";
      this.announcer.say("Trovata la vocale " + vowel);
      this.emit("status", { text: msg });
      this.timer.start();
      return true;
    }

    const msg = "Nessuna vocale " + vowel + ".";
    this.announcer.say(msg);
    this.emit("status", { text: msg });
    this.nextTurn();
    return false;
  }

  attemptSolve(candidatePhrase) {
    if (this.phase === "ROUND_OVER" || this.phase === "SPINNING") return false;
    this.timer.stop();
    const normalizedGuess = String(candidatePhrase || "").trim().toUpperCase().replace(/\s+/g, " ");
    const target = this.currentPuzzle.phrase.toUpperCase();

    if (normalizedGuess === target) {
      for (const ch of target) {
        if (/[A-Z]/.test(ch)) this.revealedLetters.add(ch);
      }
      const winner = this.currentPlayer;
      winner.totalScore += Math.max(winner.roundScore, 1000);
      this.phase = "ROUND_OVER";
      const msg = CONFIG.ICONS.TROPHY + " " + winner.name + " ha risolto la frase!";
      this.announcer.say("Complimenti " + winner.name + ", soluzione esatta!");
      this.emit("roundWin", { winner, phrase: target });
      this.emit("status", { text: msg });
      return true;
    }

    const msg = CONFIG.ICONS.WARN + " Soluzione errata, il turno passa.";
    this.announcer.say("Soluzione errata!");
    this.emit("status", { text: msg });
    this.nextTurn();
    return false;
  }

  handleTimeout() {
    const msg = CONFIG.ICONS.TIMER + " Tempo scaduto (15s) per " + this.currentPlayer.name + "!";
    this.announcer.say("Tempo scaduto! Passa il turno.");
    this.emit("status", { text: msg });
    this.nextTurn();
  }

  nextTurn() {
    this.timer.stop();
    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    this.phase = "IDLE";
    const msg = "Tocca a " + this.currentPlayer.name + ".";
    this.announcer.say(msg);
    this.emit("turnChange", { player: this.currentPlayer });
    this.emit("status", { text: msg });
  }

  countOccurrences(letter) {
    let count = 0;
    for (const ch of this.currentPuzzle.phrase) {
      if (ch === letter) count += 1;
    }
    return count;
  }

  getMaskedBoard() {
    return this.currentPuzzle.phrase
      .split("")
      .map((ch) => (!/[A-Z]/.test(ch) || this.revealedLetters.has(ch) ? ch : "_"))
      .join("");
  }

  getState() {
    return {
      phase: this.phase,
      category: this.currentPuzzle.category,
      board: this.getMaskedBoard(),
      currentPlayer: this.currentPlayer,
      players: this.players.map((p) => ({ ...p })),
      usedLetters: Array.from(this.usedLetters),
      remainingTime: this.timer.remaining,
      currentSegment: this.currentSegment
    };
  }
}

if (typeof window !== "undefined") {
  window.WheelOfFortuneGame = WheelOfFortuneGame;
}
