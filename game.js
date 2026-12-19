const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const ALPHABET = ['A','B','C','D','E','F','G','H','I','L','M','N','O','P','Q','R','S','T','U','V','Z'];
const EXTRA_LETTERS = ['J', 'K', 'W', 'X', 'Y'];
const FULL_KEYBOARD = [...ALPHABET, ...EXTRA_LETTERS].sort();
const VOWEL_COST = 500;
const EXPRESS_VALUE = 1000;

const ICON_TROPHY = '\uD83C\uDFC6';
const ICON_TIMER = '\u23F1';
const ICON_PARTY = '\uD83C\uDF89';
const ICON_TRAIN = '\uD83D\uDE82';
const ICON_BOOM = '\uD83D\uDCA5';
const ICON_JOKER = '\uD83C\uDCCF';
const ICON_SOUND_ON = '\uD83D\uDD0A';
const ICON_SOUND_OFF = '\uD83D\uDD07';
const ICON_VOICE = '\uD83D\uDDE3';
const EURO = '\u20AC';

let cutHostCanvas = null;
const rawHostImg = new Image();
rawHostImg.src = 'conduttore.png';
rawHostImg.onload = () => {
    const off = document.createElement('canvas');
    off.width = rawHostImg.naturalWidth;
    off.height = rawHostImg.naturalHeight;
    const octx = off.getContext('2d');
    octx.drawImage(rawHostImg, 0, 0);
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) {
            d[i + 3] = 0;
        }
    }
    octx.putImageData(imgData, 0, 0);
    cutHostCanvas = off;
    if (state.turnPhase === 'GAME_OVER') drawWheel();
};

const BASE_WHEEL_WEDGES = [
    { label: '500' + EURO, value: 500, color: '#e63946' },
    { label: '300' + EURO, value: 300, color: '#457b9d' },
    { label: 'PASSA', value: 'PASS', color: '#f4a261' },
    { label: '1000' + EURO, value: 1000, color: '#f5b800' },
    { label: '400' + EURO, value: 400, color: '#2a9d8f' },
    { label: 'JOLLY', value: 'JOLLY', color: '#9b5de5' },
    { label: '200' + EURO, value: 200, color: '#1d3557' },
    { label: '700' + EURO, value: 700, color: '#e76f51' },
    { label: 'BANCAROTTA', value: 'BANKRUPT', color: '#111111', textColor: '#ffffff' },
    { label: '600' + EURO, value: 600, color: '#3a86ff' },
    { label: '300' + EURO, value: 300, color: '#8338ec' },
    { label: '800' + EURO, value: 800, color: '#fb5607' },
    { label: 'PASSA', value: 'PASS', color: '#f4a261' },
    { label: '400' + EURO, value: 400, color: '#06d6a0' },
    { label: '500' + EURO, value: 500, color: '#ef476f' },
    { label: 'BANCAROTTA', value: 'BANKRUPT', color: '#111111', textColor: '#ffffff' }
];
let wheelWedges = JSON.parse(JSON.stringify(BASE_WHEEL_WEDGES));
let state = {
    players: [], currentPlayer: 0, totalRounds: 3, currentRound: 1, isFinalRound: false,
    usedPhrases: new Set(), currentPhraseObj: null, boardGrid: [], guessedLetters: new Set(),
    wheelAngle: 0, isSpinning: false, currentWedge: null, turnPhase: 'SPIN',
    isExpressMode: false, jollyClaimedInGame: false, pendingJolly: false,
    finalPicks: { consonants: [], vowel: null }
};
let finalTimerInterval = null;
let finalTimeLeft = 15;
let turnTimerInterval = null;
let turnTimeLeft = 15;

function aggiornaCaselleNomi(valore) {
    const count = parseInt(valore) || 3;
    const container = document.getElementById('player-names-container');
    if (!container) return;
    const currentValues = [];
    for (let i = 0; i < 6; i++) {
        const el = document.getElementById('p-name-' + i);
        currentValues.push(el ? el.value : ('Giocatore ' + (i + 1)));
    }
    container.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const input = document.createElement('input');
        input.type = 'text'; input.id = 'p-name-' + i;
        input.placeholder = 'Giocatore ' + (i + 1);
        input.value = currentValues[i] || ('Giocatore ' + (i + 1));
        container.appendChild(input);
    }
}

function getAllPhrases() {
    const l1 = (typeof FRASI_DB_1 !== 'undefined' && Array.isArray(FRASI_DB_1)) ? FRASI_DB_1 : [];
    const l2 = (typeof FRASI_DB_2 !== 'undefined' && Array.isArray(FRASI_DB_2)) ? FRASI_DB_2 : [];
    const l3 = (typeof FRASI_DB_3 !== 'undefined' && Array.isArray(FRASI_DB_3)) ? FRASI_DB_3 : [];
    return [...l1, ...l2, ...l3];
}

function avviaPartita() {
    if (getAllPhrases().length === 0) {
        alert("ERRORE: Nessun database frasi caricato! Controlla frasi1.js, frasi2.js e frasi3.js.");
        return;
    }
    const count = parseInt(document.getElementById('num-players').value) || 3;
    state.totalRounds = parseInt(document.getElementById('num-rounds').value) || 3;
    state.players = []; state.currentPlayer = 0;
    state.jollyClaimedInGame = false; state.pendingJolly = false;

    for (let i = 0; i < count; i++) {
        const inputEl = document.getElementById('p-name-' + i);
        const val = inputEl ? inputEl.value.trim() : '';
        state.players.push({ name: val || ('Giocatore ' + (i + 1)), roundScore: 0, totalScore: 0, hasJolly: false, usedJolly: false });
    }
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    drawWheel();
    startRound(1);
}
document.addEventListener('DOMContentLoaded', () => {
    const numSelect = document.getElementById('num-players');
    if (numSelect) aggiornaCaselleNomi(numSelect.value);

    const voiceBtn = document.getElementById('voice-toggle');
    if (voiceBtn) {
        voiceBtn.addEventListener('click', (e) => {
            if (typeof voiceFX === 'undefined') return;
            voiceFX.enabled = !voiceFX.enabled;
            e.target.textContent = voiceFX.enabled ? (ICON_VOICE + ' Parlato ON') : (ICON_VOICE + ' Parlato OFF');
            if (voiceFX.enabled) voiceFX.speak('Parlato attivato! Buona partita a tutti!');
            else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
        });
    }

    document.getElementById('sound-toggle').addEventListener('click', (e) => {
        sfx.enabled = !sfx.enabled;
        e.target.textContent = sfx.enabled ? (ICON_SOUND_ON + ' Audio ON') : (ICON_SOUND_OFF + ' Audio OFF');
    });

    document.getElementById('btn-spin').addEventListener('click', () => {
        if (state.isSpinning || state.turnPhase !== 'SPIN') return;
        if (!hasRemainingConsonants()) { updateStatus('CONSONANTI TERMINATE: compra una vocale o risolvi!'); setPhase('SPIN'); return; }
        state.isSpinning = true; setPhase('SPINNING');
        let velocity = 0.35 + Math.random() * 0.25;
        const friction = 0.985;
        let lastTickIndex = -1;
        const arc = (2 * Math.PI) / wheelWedges.length;

        function animate() {
            state.wheelAngle = (state.wheelAngle + velocity) % (2 * Math.PI);
            velocity *= friction; drawWheel();
            const pointerAngle = (1.5 * Math.PI - state.wheelAngle + 2 * Math.PI) % (2 * Math.PI);
            const currentIndex = Math.floor(pointerAngle / arc) % wheelWedges.length;
            if (currentIndex !== lastTickIndex) { sfx.tick(); lastTickIndex = currentIndex; }
            if (velocity > 0.002) requestAnimationFrame(animate);
            else { state.isSpinning = false; handleWheelStop(wheelWedges[currentIndex]); }
        }
        requestAnimationFrame(animate);
    });

    document.getElementById('btn-jolly').addEventListener('click', () => {
        const player = state.players[state.currentPlayer];
        player.hasJolly = false; player.usedJolly = true;
        hideJollyChoices(); renderPlayers();
        updateStatus('Jolly giocato! Tocca ancora a ' + player.name + ': gira la ruota.');
        setPhase('SPIN');
    });

    document.getElementById('btn-decline-jolly').addEventListener('click', () => {
        const player = state.players[state.currentPlayer];
        hideJollyChoices(); stopTurnTimer();
        if (state.currentWedge && state.currentWedge.value === 'BANKRUPT') {
            player.roundScore = 0; player.totalScore = 0; renderPlayers();
            updateStatus(player.name + ' non usa il Jolly: BANCAROTTA TOTALE (0' + EURO + ')!');
        } else {
            updateStatus(player.name + ' conserva il Jolly! Il turno passa.');
        }
        setTimeout(nextTurn, 1600);
    });

    document.getElementById('btn-vowel').addEventListener('click', () => {
        updateStatus(state.players[state.currentPlayer].name + ', seleziona una vocale da acquistare (-500' + EURO + ').');
        setPhase('VOWEL');
    });

    const solveModal = document.getElementById('solve-modal');
    document.getElementById('btn-solve').addEventListener('click', () => {
        document.getElementById('modal-category').textContent = 'CATEGORIA: ' + state.currentPhraseObj.categoria;
        document.getElementById('solve-input').value = '';
        solveModal.classList.add('active');
        document.getElementById('solve-input').focus();
    });
    document.getElementById('cancel-solve-btn').addEventListener('click', () => solveModal.classList.remove('active'));
    document.getElementById('confirm-solve-btn').addEventListener('click', checkSolution);
    document.getElementById('solve-input').addEventListener('keypress', (e) => { if (e.key === 'Enter') checkSolution(); });

    document.getElementById('btn-new-game').addEventListener('click', () => {
        stopFinalTimer(); stopTurnTimer();
        document.getElementById('btn-new-game').style.display = 'none';
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('setup-screen').classList.add('active');
    });
});
function hideJollyChoices() {
    document.getElementById('btn-jolly').style.display = 'none';
    document.getElementById('btn-decline-jolly').style.display = 'none';
}

function buildWheelForRound(roundNum) {
    wheelWedges = JSON.parse(JSON.stringify(BASE_WHEEL_WEDGES));
    if (state.jollyClaimedInGame) {
        const jollyIdx = wheelWedges.findIndex(w => w.value === 'JOLLY');
        if (jollyIdx !== -1) wheelWedges[jollyIdx] = { label: '500' + EURO, value: 500, color: '#2a9d8f' };
    }
    if (roundNum === 3 && state.totalRounds > 3) {
        wheelWedges[10] = { label: 'EXPRESS', value: 'EXPRESS', color: '#00b4d8', textColor: '#091534' };
    }
}

function startRound(roundNum) {
    stopTurnTimer();
    state.currentRound = roundNum;
    state.isFinalRound = roundNum > state.totalRounds;
    state.guessedLetters.clear();
    state.currentWedge = null; state.isExpressMode = false; state.pendingJolly = false;
    state.players.forEach(p => p.roundScore = 0);
    hideJollyChoices(); buildWheelForRound(roundNum); drawWheel();

    const allPhrases = getAllPhrases();
    let available = allPhrases.filter((_, idx) => !state.usedPhrases.has(idx));
    if (available.length === 0) { state.usedPhrases.clear(); available = allPhrases; }
    const chosen = available[Math.floor(Math.random() * available.length)];
    state.usedPhrases.add(allPhrases.indexOf(chosen));
    state.currentPhraseObj = chosen;

    buildBoardMatrix(chosen.frase.toUpperCase());
    renderBoard(); renderKeyboard(); renderPlayers();

    if (state.isFinalRound) setupFinalRound();
    else {
        document.getElementById('round-info').textContent = 'MANCHE ' + state.currentRound + ' DI ' + state.totalRounds;
        document.getElementById('category-banner').textContent = 'CATEGORIA: ' + chosen.categoria;
        setPhase('SPIN');
        updateStatus('Tocca a ' + state.players[state.currentPlayer].name + '! Gira la ruota.');
    }
}

function buildBoardMatrix(phrase) {
    state.boardGrid = Array.from({ length: 4 }, () => Array(14).fill(null));
    const words = phrase.split(' ');
    let lines = [''];
    words.forEach(word => {
        let currentLine = lines[lines.length - 1];
        if ((currentLine + (currentLine ? ' ' : '') + word).length <= 14) lines[lines.length - 1] = currentLine + (currentLine ? ' ' : '') + word;
        else lines.push(word);
    });
    const startRow = lines.length <= 2 ? 1 : 0;
    lines.slice(0, 4).forEach((line, rIdx) => {
        const startCol = Math.floor((14 - line.length) / 2);
        for (let c = 0; c < line.length; c++) {
            const char = line[c];
            if (char !== ' ') state.boardGrid[startRow + rIdx][startCol + c] = { char: char, revealed: !/[A-ZÀÈÉÌÒÙ]/.test(char) };
        }
    });
}

function renderBoard() {
    const gridEl = document.getElementById('board-grid');
    gridEl.innerHTML = '';
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 14; c++) {
            const cell = state.boardGrid[r][c];
            const div = document.createElement('div');
            div.className = 'tile';
            if (cell) {
                if (cell.revealed) { div.classList.add('revealed'); div.textContent = cell.char; }
                else div.classList.add('hidden-letter');
            }
            gridEl.appendChild(div);
        }
    }
}

function hasRemainingConsonants() {
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 14; c++) {
            const cell = state.boardGrid[r][c];
            if (cell && !cell.revealed) {
                const norm = normalizeChar(cell.char);
                if (/[A-Z]/.test(norm) && !VOWELS.includes(norm)) return true;
            }
        }
    }
    return false;
}
function drawWheel() {
    const canvas = document.getElementById('wheel-canvas');
    const ctx = canvas.getContext('2d');
    const cx = canvas.width / 2, cy = canvas.height / 2, radius = cx - 8;
    const arc = (2 * Math.PI) / wheelWedges.length;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    wheelWedges.forEach((wedge, i) => {
        const angle = state.wheelAngle + i * arc;
        ctx.beginPath(); ctx.fillStyle = wedge.color; ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, angle, angle + arc); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle + arc / 2);
        ctx.textAlign = 'right'; ctx.fillStyle = wedge.textColor || '#ffffff';
        ctx.font = 'bold 14px Segoe UI, sans-serif'; ctx.fillText(wedge.label, radius - 16, 5);
        ctx.restore();
    });
    if (state.turnPhase === 'GAME_OVER' && cutHostCanvas) {
        const imgRadius = 120;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, imgRadius, 0, 2 * Math.PI);
        ctx.fillStyle = '#091534';
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#f5b800';
        ctx.stroke();
        ctx.clip();

        const ratio = cutHostCanvas.width / cutHostCanvas.height;
        const drawH = imgRadius * 2.15;
        const drawW = drawH * ratio;
        ctx.drawImage(cutHostCanvas, cx - drawW / 2, cy - imgRadius + 8, drawW, drawH);
        ctx.restore();
    } else {
        ctx.beginPath(); ctx.arc(cx, cy, 35, 0, 2 * Math.PI);
        ctx.fillStyle = '#f5b800'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#091534'; ctx.stroke();
    }

}

function handleWheelStop(wedge) {
    state.currentWedge = wedge; state.pendingJolly = false;
    const player = state.players[state.currentPlayer];
    if (wedge.value === 'BANKRUPT') {
        sfx.bankrupt();
        if (player.hasJolly) {
            updateStatus('BANCAROTTA! ' + player.name + ', vuoi usare il JOLLY per salvare tutto?');
            document.getElementById('btn-jolly').style.display = 'inline-block';
            document.getElementById('btn-decline-jolly').style.display = 'inline-block';
            setPhase('JOLLY_CHOICE');
        } else {
            player.roundScore = 0; player.totalScore = 0; renderPlayers();
            updateStatus('BANCAROTTA TOTALE! ' + player.name + ' perde sia la manche sia il salvadanaio (0' + EURO + ')!');
            setTimeout(nextTurn, 2000);
        }
    } else if (wedge.value === 'PASS') {
        sfx.buzz();
        if (player.hasJolly) {
            updateStatus('PASSA! ' + player.name + ', vuoi usare il JOLLY per restare di turno?');
            document.getElementById('btn-jolly').style.display = 'inline-block';
            document.getElementById('btn-decline-jolly').style.display = 'inline-block';
            setPhase('JOLLY_CHOICE');
        } else {
            updateStatus('PASSA! Il turno passa al giocatore successivo.');
            setTimeout(nextTurn, 1500);
        }
    } else if (wedge.value === 'JOLLY') {
        sfx.ding(); state.pendingJolly = true;
        state.currentWedge = { label: '500' + EURO, value: 500 };
        updateStatus('JOLLY! ' + player.name + ', indovina una consonante per conquistarlo (+500' + EURO + ' a lettera)!');
        setPhase('CONSONANT');
    } else if (wedge.value === 'EXPRESS') {
        sfx.ding(); state.isExpressMode = true;
        state.currentWedge = { label: '1000' + EURO, value: EXPRESS_VALUE };
        updateStatus(ICON_TRAIN + ' EXPRESS ATTIVO! ' + player.name + ', chiama consonanti a raffica a 1.000' + EURO + ' (ma se sbagli e Bancarotta)!');
        setPhase('EXPRESS_CONSONANT');
    } else {
        updateStatus('Uscito ' + wedge.label + '! ' + player.name + ', scegli una consonante.');
        setPhase('CONSONANT');
    }
}

function renderKeyboard() {
    const kb = document.getElementById('keyboard');
    kb.innerHTML = '';
    FULL_KEYBOARD.forEach(letter => {
        const btn = document.createElement('button');
        btn.className = 'key-btn' + (VOWELS.includes(letter) ? ' vowel' : '');
        btn.textContent = letter; btn.dataset.letter = letter;
        btn.addEventListener('click', () => handleLetterClick(letter));
        kb.appendChild(btn);
    });
}

function updateKeyboardState() {
    const player = state.players[state.currentPlayer];
    const consonantsLeft = hasRemainingConsonants();
    document.querySelectorAll('.key-btn').forEach(btn => {
        const l = btn.dataset.letter;
        const isVowel = VOWELS.includes(l);
        if (state.guessedLetters.has(l)) { btn.disabled = true; return; }
        if (state.turnPhase === 'CONSONANT' || state.turnPhase === 'EXPRESS_CONSONANT') btn.disabled = isVowel || !consonantsLeft;
        else if (state.turnPhase === 'VOWEL') btn.disabled = !isVowel;
        else if (state.turnPhase === 'FINAL_PICK') {
            if (state.finalPicks.consonants.length < 3) btn.disabled = isVowel;
            else if (!state.finalPicks.vowel) btn.disabled = !isVowel;
            else btn.disabled = true;
        } else btn.disabled = true;
    });
    const canBuyVowel = !state.isFinalRound && (state.turnPhase === 'SPIN' || state.turnPhase === 'EXPRESS_CONSONANT') && player.roundScore >= VOWEL_COST && VOWELS.some(v => !state.guessedLetters.has(v));
    document.getElementById('btn-vowel').disabled = !canBuyVowel;
}

function normalizeChar(c) { return c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
function cleanPhraseForCompare(str) { return str.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]/g, ""); }

function handleLetterClick(letter) {
    if (state.isFinalRound && state.turnPhase === 'FINAL_PICK') { handleFinalLetterPick(letter); return; }
    stopTurnTimer();
    state.guessedLetters.add(letter);
    const isVowel = VOWELS.includes(letter);
    const player = state.players[state.currentPlayer];
    if (isVowel) { player.roundScore -= VOWEL_COST; renderPlayers(); }

    let count = 0;
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 14; c++) {
            const cell = state.boardGrid[r][c];
            if (cell && !cell.revealed && normalizeChar(cell.char) === letter) { cell.revealed = true; count++; }
        }
    }
    renderBoard();
    const stillHasConsonants = hasRemainingConsonants();

    if (count > 0) {
        sfx.ding();
        if (!isVowel) {
            const unitValue = state.isExpressMode ? EXPRESS_VALUE : state.currentWedge.value;
            const earned = count * unitValue;
            player.roundScore += earned;
            let jollyMsg = '';
            if (state.pendingJolly) {
                state.pendingJolly = false; state.jollyClaimedInGame = true; player.hasJolly = true;
                const jollyIdx = wheelWedges.findIndex(w => w.value === 'JOLLY');
                if (jollyIdx !== -1) { wheelWedges[jollyIdx] = { label: '500' + EURO, value: 500, color: '#2a9d8f' }; drawWheel(); }
                jollyMsg = ' E HAI VINTO IL JOLLY!';
            }
            renderPlayers();
            if (state.isExpressMode) {
                if (!stillHasConsonants) { state.isExpressMode = false; updateStatus('EXPRESS COMPLETATO! Consonanti terminate: compra una vocale o risolvi!'); setPhase('SPIN'); }
                else { updateStatus(ICON_TRAIN + ' EXPRESS! ' + count + ' "' + letter + '" (+' + earned + EURO + ')! Chiama un altra consonante, compra vocale o risolvi!'); setPhase('EXPRESS_CONSONANT'); }
            } else {
                updateStatus(stillHasConsonants ? ('Ottimo! Ci sono ' + count + ' "' + letter + '" (+' + earned + EURO + ')' + jollyMsg + ' Gira, compra vocale o risolvi!') : ('Ottimo! ' + count + ' "' + letter + '" (+' + earned + EURO + ')' + jollyMsg + ' CONSONANTI TERMINATE!'));
                setPhase('SPIN');
            }
        } else {
            if (state.isExpressMode && stillHasConsonants) { updateStatus(ICON_TRAIN + ' Trovate ' + count + ' "' + letter + '"! Continua EXPRESS!'); setPhase('EXPRESS_CONSONANT'); }
            else { state.isExpressMode = false; updateStatus('Trovate ' + count + ' "' + letter + '"!'); setPhase('SPIN'); }
        }
    } else {
        if (state.pendingJolly) {
            state.pendingJolly = false;
            setPhase('WAIT');
            sfx.buzz();
            updateStatus('Nessuna "' + letter + '"! Niente Jolly: il turno passa.');
            setTimeout(nextTurn, 1400);
        } else if (state.isExpressMode) {
            setPhase('WAIT');
            sfx.bankrupt();
            state.isExpressMode = false;
            player.roundScore = 0;
            player.totalScore = 0;
            renderPlayers();
            updateStatus(ICON_BOOM + ' DERAGLIAMENTO EXPRESS! BANCAROTTA TOTALE (0' + EURO + ')!');
            setTimeout(nextTurn, 2200);
        } else if (player.hasJolly && !isVowel) {
            sfx.buzz();
            state.currentWedge = { label: 'PASS', value: 'PASS' };
            updateStatus('Nessuna "' + letter + '"! ' + player.name + ', vuoi usare il JOLLY per restare di turno?');
            document.getElementById('btn-jolly').style.display = 'inline-block';
            document.getElementById('btn-decline-jolly').style.display = 'inline-block';
            setPhase('JOLLY_CHOICE');
        } else {
            setPhase('WAIT');
            sfx.buzz();
            updateStatus('Nessuna "' + letter + '" nel tabellone! Il turno passa.');
            setTimeout(nextTurn, 1400);
        }
    }
}

function startTurnTimer() {
    stopTurnTimer();
    if (state.isFinalRound) return;
    turnTimeLeft = 15;
    const timerEl = document.getElementById('final-timer');
    timerEl.style.display = 'inline-block';
    timerEl.textContent = ICON_TIMER + ' ' + turnTimeLeft + 's';

    turnTimerInterval = setInterval(() => {
        if (document.getElementById('solve-modal').classList.contains('active')) return;
        turnTimeLeft--;
        timerEl.textContent = ICON_TIMER + ' ' + turnTimeLeft + 's';
        if (turnTimeLeft <= 5 && turnTimeLeft > 0) sfx.tick();

        if (turnTimeLeft <= 0) {
            stopTurnTimer();
            const player = state.players[state.currentPlayer];
            if (state.isExpressMode) {
                sfx.bankrupt(); state.isExpressMode = false;
                player.roundScore = 0; player.totalScore = 0; renderPlayers();
                updateStatus(ICON_BOOM + ' TEMPO SCADUTO IN EXPRESS! BANCAROTTA TOTALE (0' + EURO + ')!');
                setTimeout(nextTurn, 2200);
            } else {
                sfx.buzz(); state.pendingJolly = false;
                updateStatus(ICON_TIMER + ' TEMPO SCADUTO per ' + player.name + '! Il turno passa.');
                setTimeout(nextTurn, 1500);
            }
        }
    }, 1000);
}

function stopTurnTimer() {
    if (turnTimerInterval) { clearInterval(turnTimerInterval); turnTimerInterval = null; }
    if (!state.isFinalRound) {
        const timerEl = document.getElementById('final-timer');
        if (timerEl) timerEl.style.display = 'none';
    }
}

function startFinalTimer() {
    clearInterval(finalTimerInterval); finalTimeLeft = 15;
    const timerEl = document.getElementById('final-timer');
    timerEl.style.display = 'inline-block'; timerEl.textContent = ICON_TIMER + ' ' + finalTimeLeft + 's';
    finalTimerInterval = setInterval(() => {
        if (document.getElementById('solve-modal').classList.contains('active')) return;
        finalTimeLeft--; timerEl.textContent = ICON_TIMER + ' ' + finalTimeLeft + 's'; sfx.tick();
        if (finalTimeLeft <= 0) {
            stopFinalTimer(); sfx.buzz(); revealAllBoard();
            updateStatus('TEMPO SCADUTO! Era: ' + state.currentPhraseObj.frase + '. Vince con ' + state.players[state.currentPlayer].totalScore + EURO + '!');
            setPhase('GAME_OVER');
        }
    }, 1000);
}

function stopFinalTimer() { clearInterval(finalTimerInterval); document.getElementById('final-timer').style.display = 'none'; }

function checkSolution() {
    const solveModal = document.getElementById('solve-modal');
    const attempt = cleanPhraseForCompare(document.getElementById('solve-input').value);
    const target = cleanPhraseForCompare(state.currentPhraseObj.frase);
    solveModal.classList.remove('active');

    if (attempt.length > 0 && attempt === target) {
        stopFinalTimer(); stopTurnTimer(); state.isExpressMode = false; revealAllBoard(); sfx.winRound();
        const winner = state.players[state.currentPlayer];
        if (state.isFinalRound) {
            winner.totalScore += 10000; renderPlayers();
            updateStatus(ICON_TROPHY + ' INCREDIBILE! ' + winner.name + ' VINCE LA RUOTA DELLE MERAVIGLIE (+10.000' + EURO + ')! Totale: ' + winner.totalScore + EURO);
            setPhase('GAME_OVER');
        } else {
            const prize = Math.max(winner.roundScore, 1000); winner.totalScore += prize; renderPlayers();
            updateStatus(ICON_PARTY + ' ESATTO! ' + winner.name + ' vince la manche e incassa ' + prize + EURO + '!');
            setPhase('ROUND_END');
            setTimeout(() => startRound(state.currentRound + 1), 3500);
        }
    } else {
        if (state.isFinalRound) { sfx.buzz(); updateStatus('Errato! Riprova subito finche hai tempo!'); }
        else if (state.isExpressMode) {
            stopTurnTimer(); sfx.bankrupt(); state.isExpressMode = false;
            const player = state.players[state.currentPlayer]; player.roundScore = 0; player.totalScore = 0; renderPlayers();
            updateStatus(ICON_BOOM + ' SOLUZIONE ERRATA IN EXPRESS! BANCAROTTA TOTALE (0' + EURO + ')!');
            setTimeout(nextTurn, 2200);
        } else { stopTurnTimer(); sfx.buzz(); updateStatus('Soluzione errata! Il turno passa.'); setTimeout(nextTurn, 1500); }
    }
}

function revealAllBoard() {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) if (state.boardGrid[r][c]) state.boardGrid[r][c].revealed = true;
    renderBoard();
}

function setupFinalRound() {
    stopTurnTimer();
    let bestIdx = 0;
    state.players.forEach((p, i) => { if (p.totalScore > state.players[bestIdx].totalScore) bestIdx = i; });
    state.currentPlayer = bestIdx; renderPlayers();
    document.getElementById('round-info').textContent = ICON_TROPHY + ' RUOTA DELLE MERAVIGLIE (FINALE)';
    document.getElementById('category-banner').textContent = 'CATEGORIA: ' + state.currentPhraseObj.categoria;
    ['R', 'S', 'T', 'L', 'N', 'E'].forEach(l => {
        state.guessedLetters.add(l);
        for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) {
            const cell = state.boardGrid[r][c];
            if (cell && normalizeChar(cell.char) === l) cell.revealed = true;
        }
    });
    renderBoard();
    state.finalPicks = { consonants: [], vowel: null };
    setPhase('FINAL_PICK');
    updateStatus('FINALISTA: ' + state.players[bestIdx].name + '! Date R-S-T-L-N-E. Scegli 3 CONSONANTI e 1 VOCALE.');
}

function handleFinalLetterPick(letter) {
    state.guessedLetters.add(letter);
    if (VOWELS.includes(letter)) state.finalPicks.vowel = letter;
    else state.finalPicks.consonants.push(letter);

    if (state.finalPicks.consonants.length === 3 && state.finalPicks.vowel) {
        [...state.finalPicks.consonants, state.finalPicks.vowel].forEach(l => {
            for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) {
                const cell = state.boardGrid[r][c];
                if (cell && normalizeChar(cell.char) === l) cell.revealed = true;
            }
        });
        renderBoard(); sfx.ding(); setPhase('FINAL_SOLVE');
        updateStatus('HAI 15 SECONDI! ' + state.players[state.currentPlayer].name + ', clicca su DAI LA SOLUZIONE!');
        startFinalTimer();
    } else {
        updateStatus('Scegli ancora ' + (3 - state.finalPicks.consonants.length) + ' consonanti e ' + (state.finalPicks.vowel ? 0 : 1) + ' vocale.');
        updateKeyboardState();
    }
}

function nextTurn() {
    hideJollyChoices(); state.isExpressMode = false; state.pendingJolly = false;
    state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
    renderPlayers(); setPhase('SPIN');
    updateStatus(hasRemainingConsonants() ? ('Tocca a ' + state.players[state.currentPlayer].name + '! Gira la ruota.') : ('Tocca a ' + state.players[state.currentPlayer].name + '! Consonanti terminate: compra vocale o risolvi!'));
}

function setPhase(phase) {
    state.turnPhase = phase;
    document.getElementById('btn-spin').disabled = !((phase === 'SPIN') && !state.isFinalRound && hasRemainingConsonants());
    document.getElementById('btn-solve').disabled = !['SPIN', 'CONSONANT', 'VOWEL', 'EXPRESS_CONSONANT', 'FINAL_SOLVE'].includes(phase);
    document.getElementById('btn-new-game').style.display = (phase === 'GAME_OVER') ? 'inline-block' : 'none';
    updateKeyboardState();

    if (!state.isFinalRound && ['CONSONANT', 'VOWEL', 'EXPRESS_CONSONANT', 'JOLLY_CHOICE'].includes(phase)) startTurnTimer();
    else stopTurnTimer();

    drawWheel();
}


function updateStatus(msg) {
    document.getElementById('wheel-result').textContent = msg;
    if (typeof voiceFX !== 'undefined') {
        let textToRead = msg;
        if (msg.startsWith('Tocca a ') && msg.endsWith('Gira la ruota.') && state.currentPhraseObj) {
            textToRead = 'Categoria: ' + state.currentPhraseObj.categoria + '. ' + msg;
        }
        if ((msg.includes('vince la manche') || msg.includes('VINCE LA RUOTA DELLE MERAVIGLIE')) && state.currentPhraseObj) {
            textToRead = msg + ' La frase era: ' + state.currentPhraseObj.frase;
        }
        voiceFX.speak(textToRead);
    }
}

function renderPlayers() {
    const bar = document.getElementById('players-bar');
    bar.innerHTML = '';
    state.players.forEach((p, idx) => {
        const card = document.createElement('div');
        card.className = 'player-card' + (idx === state.currentPlayer ? ' active-turn' : '');

        const nameDiv = document.createElement('div');
        nameDiv.className = 'player-name';
        nameDiv.textContent = p.name;
        card.appendChild(nameDiv);

        const roundDiv = document.createElement('div');
        roundDiv.className = 'player-round-score';
        roundDiv.textContent = 'Manche: ' + p.roundScore + EURO;
        card.appendChild(roundDiv);

        const totalDiv = document.createElement('div');
        totalDiv.className = 'player-total-score';
        totalDiv.textContent = 'Totale: ' + p.totalScore + EURO;
        card.appendChild(totalDiv);

        if (p.hasJolly) {
            const jollyDiv = document.createElement('div');
            jollyDiv.className = 'jolly-badge';
            jollyDiv.textContent = ICON_JOKER + ' JOLLY';
            card.appendChild(jollyDiv);
        } else if (p.usedJolly) {
            const usedDiv = document.createElement('div');
            usedDiv.className = 'jolly-used-badge';
            usedDiv.textContent = 'Jolly usato';
            card.appendChild(usedDiv);
        }
        bar.appendChild(card);
    });
}
