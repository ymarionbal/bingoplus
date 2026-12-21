// ============================================================
// BINGO+ — game.js  
// DATA -> HELPERS -> DRAWING -> CHALLENGE -> RULES -> START
// ============================================================


// ---------- 1. DATA ----------// 

let audioCtx = null;   // NEW: created lazily on first beep


const state = {
  board: [],
  called: [],
  marked: [],
  gameOver: false,
  question: null,
  pendingNumber: null,
  score: 0,
  linesScored: 0,

  botBoard: [],        // NEW
  botMarked: [],       // NEW
  botLinesScored: 0,   // NEW
  botScore: 0,         // NEW
};

const BOT_SKILL = 0.6;   // NEW: 60% chance the bot marks a called number

const POINTS = { mark: 1, line: 10, twoLines: 25, blackout: 100 };

const LINES = [
  [0,1,2,3], [4,5,6,7], [8,9,10,11], [12,13,14,15],   // rows
  [0,4,8,12], [1,5,9,13], [2,6,10,14], [3,7,11,15],   // columns
  [0,5,10,15], [3,6,9,12]                              // diagonals
];


const BOARD_SIZE = 4;
const TOTAL_CELLS = BOARD_SIZE * BOARD_SIZE;
const MAX_NUMBER = 75;
const CHALLENGE_TIME = 10;

let timerId = null;
let timeLeft = 0;


// ---------- 2. HELPERS ----------

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function makeBoard() {
  const pool = [];
  for (let n = 1; n <= MAX_NUMBER; n++) pool.push(n);
  shuffle(pool);
  return pool.slice(0, TOTAL_CELLS);
}

function makeQuestion() {
  const a = randomInt(2, 12);
  const b = randomInt(2, 12);
  return { text: `${a} + ${b} = ?`, answer: a + b };
}


// ---------- 2b. WIN DETECTION (new section) ----------

function markedIndices() {
  const indices = [];
  state.board.forEach((number, index) => {
    if (state.marked.includes(number)) indices.push(index);
  });
  return indices;
}

function countLinesFor(board, marked) {
  const indices = [];
  board.forEach((number, index) => {
    if (marked.includes(number)) indices.push(index);
  });
  let count = 0;
  LINES.forEach(line => {
    if (line.every(i => indices.includes(i))) count++;
  });
  return count;
}

function countLines() {
  return countLinesFor(state.board, state.marked);
}



function awardLines() {
  const lines = countLines();

  if (lines > state.linesScored) {
    const gained = lines - state.linesScored;
    state.score += gained * POINTS.line;
    state.linesScored = lines;
    drawStatus(gained > 1 ? `${gained} lines! +${gained * POINTS.line}` : `Line! +${POINTS.line}`);
    confetti();          // NEW
    chime();             // NEW
  }

  if (markedIndices().length === TOTAL_CELLS) {
    state.score += POINTS.blackout;
    state.gameOver = true;
    drawStatus(`BLACKOUT! +${POINTS.blackout} — final score ${state.score}`);
    confetti(80);        // NEW
    showResults();       // NEW
  }

  drawScore();
}


// ---------- 2c. POLISH (new section) ----------

function confetti(count = 30) {
  const colors = ["#f2b705", "#1a9aa8", "#e04b3a", "#8c2f2a", "#fdf6e3"];
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.background = colors[randomInt(0, colors.length - 1)];
    piece.style.animationDelay = Math.random() * 0.4 + "s";
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
  }
}

function beep(freq, duration = 0.12) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function chime() {
  beep(660); setTimeout(() => beep(880), 100); setTimeout(() => beep(1100), 200);
}



// ---------- 3. DRAWING ----------

function drawBoard() {
  const boardEl = document.getElementById("board");
  boardEl.innerHTML = "";

  state.board.forEach((number) => {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.textContent = number;
    if (state.marked.includes(number)) cell.classList.add("marked");
    boardEl.appendChild(cell);
  });
}

function drawCalledNumber(number) {
  document.getElementById("called-number").textContent = number;
}

function drawStatus(message) {
  document.getElementById("status").textContent = message;
}

function updateTimerDisplay() {
  const pct = Math.max(0, (timeLeft / CHALLENGE_TIME) * 100);
  document.getElementById("timer-fill").style.width = pct + "%";
  document.getElementById("timer-text").textContent = Math.ceil(timeLeft) + "s";
}


// ---------- 3b. DRAWING (add) ----------

function drawScore() {
  document.getElementById("score").textContent = "Score: " + state.score;
}



// ---------- 4. CHALLENGE ----------

function startTimer() {
  timeLeft = CHALLENGE_TIME;
  updateTimerDisplay();
  timerId = setInterval(() => {
    timeLeft -= 0.1;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      stopTimer();
      failChallenge();
    }
  }, 100);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

function showChallenge(number) {
  state.pendingNumber = number;
  state.question = makeQuestion();

  document.getElementById("question").textContent = state.question.text;
  const input = document.getElementById("answer");
  input.value = "";
  document.getElementById("challenge").classList.remove("hidden");
  input.focus();

  startTimer();
}

function hideChallenge() {
  document.getElementById("challenge").classList.add("hidden");
}

function checkAnswer() {
  if (state.question === null) return;

  const value = Number(document.getElementById("answer").value);
  if (value === state.question.answer) {
    stopTimer();
    passChallenge();
  }
}


// ---------- 4b. passChallenge / failChallenge (changed) ----------

function passChallenge() {
  state.marked.push(state.pendingNumber);
  state.score += POINTS.mark;

  state.question = null;
  state.pendingNumber = null;
  hideChallenge();
  drawBoard();
  beep(880);             // NEW
  awardLines();
  drawScore();
}

function failChallenge() {
  state.question = null;
  state.pendingNumber = null;
  hideChallenge();
  beep(220);             // NEW
  drawStatus("Missed it. Wait for that number to come back.");
}


// ---------- 4c. BOT (rebuilt: build once, toggle after) ----------

function buildBotBoard() {
  const el = document.getElementById("bot-board");
  el.innerHTML = "";
  state.botBoard.forEach((number) => {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.textContent = number;
    el.appendChild(cell);
  });
}

function updateBotBoard() {
  document.querySelectorAll("#bot-board .cell").forEach(cell => {
    const marked = state.botMarked.includes(Number(cell.textContent));
    cell.classList.toggle("bot-marked", marked);
  });
}

function botTurn(number) {
  if (!state.botBoard.includes(number)) return;
  if (Math.random() > BOT_SKILL) return;

  state.botMarked.push(number);
  state.botScore += POINTS.mark;

  const lines = countLinesFor(state.botBoard, state.botMarked);
  if (lines > state.botLinesScored) {
    const gained = lines - state.botLinesScored;
    state.botScore += gained * POINTS.line;
    state.botLinesScored = lines;
    drawStatus(`Bot got a line! +${gained * POINTS.line}`);
  }

  if (state.botMarked.length === TOTAL_CELLS) {
    state.botScore += POINTS.blackout;
    state.gameOver = true;
    drawStatus(`Bot blacked out! You lose. You ${state.score} — bot ${state.botScore}`);
    showResults();
  }

  updateBotBoard();      // was drawBotBoard()
}


// ---------- 4d. RESULTS (new section) ----------

function showResults() {
  const youWin = state.score >= state.botScore;
  document.getElementById("result-title").textContent = youWin ? "You win!" : "Bot wins!";
  document.getElementById("result-score").textContent =
    `You ${state.score} — Bot ${state.botScore}`;
  document.getElementById("results").classList.remove("hidden");
}


// ---------- 5. RULES ----------

function callNumber() {
  if (state.gameOver) return;
  if (state.question !== null) return;

  const cells = document.querySelectorAll(".cell");
  cells.forEach(cell => cell.classList.remove("calling"));

  const available = state.board.filter(n => !state.called.includes(n));

  if (available.length === 0) {
    state.gameOver = true;
    drawStatus("Every number has been called. Game over!");
    return;
  }

  const number = available[randomInt(0, available.length - 1)];
  state.called.push(number);
  drawCalledNumber(number);

  cells.forEach(cell => {
    if (Number(cell.textContent) === number) cell.classList.add("calling");
  });

  const onBoard = state.board.includes(number);

  if (onBoard) {
    drawStatus(`${number} — on your board!`);
    showChallenge(number);
  } else {
    drawStatus(`${number} — not on your board.`);
  }

  botTurn(number);        // NEW: bot acts on every call
}



// ---------- 6. START ----------

function startGame() {
  state.board = makeBoard();
  state.called = [];
  state.marked = [];
  state.gameOver = false;
  state.question = null;
  state.pendingNumber = null;
  state.score = 0;
  state.linesScored = 0;

  state.botBoard = makeBoard();
  state.botMarked = [];
  state.botLinesScored = 0;
  state.botScore = 0;

  drawBoard();
  buildBotBoard();       // was drawBotBoard()
  drawCalledNumber("--");
  drawStatus("Press CALL NUMBER to start.");
  drawScore();
}

document.getElementById("call-btn").addEventListener("click", callNumber);
document.getElementById("answer").addEventListener("input", checkAnswer);
document.getElementById("answer").addEventListener("keydown", e => {
  if (e.key === "Enter") checkAnswer();
});
document.getElementById("play-again").addEventListener("click", () => {
  document.getElementById("results").classList.add("hidden");
  startGame();
});

startGame();

