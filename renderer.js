// renderer.js

// ---- helpers / estado ----
const metaEl = document.getElementById("meta");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const levelEl = document.getElementById("level");
const gridInfoEl = document.getElementById("gridInfo");

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const btnStart = document.getElementById("btnStart");
const btnPause = document.getElementById("btnPause");
const btnReset = document.getElementById("btnReset");
const chkWalls = document.getElementById("chkWalls");
const chkEndless = document.getElementById("chkEndless");
const speedSel = document.getElementById("speed");
const skinSel = document.getElementById("skin");
const chkSound = document.getElementById("chkSound");
const volRange = document.getElementById("vol");

if (window.App) metaEl.textContent = `${window.App.name} v${window.App.version}`;

const CANVAS_SIZE = canvas.width; // 520
let GRID = 20;                     // cresce no modo sem fim
let CELL = Math.floor(CANVAS_SIZE / GRID);

const Dir = { Up: 0, Down: 1, Left: 2, Right: 3 };

function RNGint(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ---- áudio (WebAudio) ----
class SFX {
  constructor() {
    this.ctx = null;
    this.gain = null;
    this.enabled = true;
  }
  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = Number(volRange.value);
      this.gain.connect(this.ctx.destination);
    }
  }
  setVolume(v) { if (this.gain) this.gain.gain.value = v; }
  beep(freq, durMs = 80, type = "square") {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = 0.00001;
    osc.connect(gain); gain.connect(this.gain);
    const t = this.ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.6, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.00001, t + durMs / 1000);
    osc.start(t);
    osc.stop(t + durMs / 1000 + 0.02);
  }
  move(){ this.beep(180, 35, "square"); }
  eat(){ this.beep(420, 90, "sawtooth"); }
  gold(){ this.beep(640, 120, "triangle"); }
  levelUp(){ this.beep(520, 160, "square"); setTimeout(()=>this.beep(660, 160, "square"), 90); }
  over(){ this.beep(140, 300, "sawtooth"); }
}
const S = new SFX();
chkSound.addEventListener("change", ()=> S.enabled = chkSound.checked);
volRange.addEventListener("input", ()=> S.setVolume(Number(volRange.value)));

// ---- estado do jogo ----
let snake = [];
let dir = Dir.Right;
let pendingDir = null;
let food = { x: 10, y: 10 };
let gold = null;
let running = false;
let paused = false;
let score = 0;
let best = Number(localStorage.getItem("snake_best") || "0");
let tick = 0;
let level = 1;

let skin = localStorage.getItem("snake_skin") || "classic";
skinSel.value = skin;
skinSel.addEventListener("change", ()=>{
  skin = skinSel.value;
  localStorage.setItem("snake_skin", skin);
  render();
});

function baseSpeed(){ return Number(speedSel.value); }
function levelSpeed(){
  const base = baseSpeed();
  const bonus = Math.min(level - 1, 10) * 0.7;
  return base + bonus;
}

// ---- init ----
resetGame();
render();

btnStart.addEventListener("click", () => startGame());
btnPause.addEventListener("click", () => togglePause());
btnReset.addEventListener("click", () => resetGame());
speedSel.addEventListener("change", () => { if (running && !paused) startLoop(); });

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup","w"].includes(k)) queueDir(Dir.Up);
  else if (["arrowdown","s"].includes(k)) queueDir(Dir.Down);
  else if (["arrowleft","a"].includes(k)) queueDir(Dir.Left);
  else if (["arrowright","d"].includes(k)) queueDir(Dir.Right);
  else if (k === " " || k === "p") togglePause();
  else if (k === "r") resetGame();
});

function queueDir(next){
  if (!snake.length) return;
  const current = (pendingDir ?? dir);
  if (
    (current === Dir.Up && next === Dir.Down) ||
    (current === Dir.Down && next === Dir.Up) ||
    (current === Dir.Left && next === Dir.Right) ||
    (current === Dir.Right && next === Dir.Left)
  ) return;
  pendingDir = next;
}

function resetGame(){
  running = false; paused = false; score = 0; level = 1;
  GRID = 20; CELL = Math.floor(CANVAS_SIZE / GRID);

  snake = [ {x:5,y:10}, {x:4,y:10}, {x:3,y:10} ];
  dir = Dir.Right; pendingDir = null;
  food = randomEmptyCell();
  gold = null;
  tick = 0;
  updateHUD(); render();
}

function startGame(){
  if (!running) { running = true; paused = false; startLoop(); }
  else if (paused) { paused = false; startLoop(); }
}

let loopHandle = null;
function startLoop(){
  if (loopHandle) clearInterval(loopHandle);
  const speed = levelSpeed();
  const interval = Math.max(30, Math.floor(1000 / speed));
  loopHandle = setInterval(step, interval);
}

function togglePause(){
  if (!running) return;
  paused = !paused;
  if (paused){
    if (loopHandle) clearInterval(loopHandle);
    loopHandle = null;
    drawPauseOverlay();
  } else startLoop();
}

// ---- game loop ----
function step(){
  tick++;
  if (pendingDir !== null){ dir = pendingDir; pendingDir = null; }

  const head = {...snake[0]};
  if (dir===Dir.Up) head.y -= 1;
  else if (dir===Dir.Down) head.y += 1;
  else if (dir===Dir.Left) head.x -= 1;
  else head.x += 1;

  if (chkWalls.checked){
    if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID){
      S.over(); return gameOver();
    }
  } else {
    head.x = (head.x + GRID) % GRID;
    head.y = (head.y + GRID) % GRID;
  }

  if (snake.some(seg => seg.x===head.x && seg.y===head.y)){
    S.over(); return gameOver();
  }

  snake.unshift(head);

  if (head.x===food.x && head.y===food.y){
    score += 10; S.eat();
    maybeLevelUp();
    food = randomEmptyCell();
    if (!gold && RNGint(1,7)===1) gold = randomEmptyCell();
  } else if (gold && head.x===gold.x && head.y===gold.y){
    score += 30; S.gold();
    gold = null;
    maybeLevelUp(true);
  } else {
    snake.pop();
    if (S.enabled) S.move();
  }

  updateHUD();
  render();
}

function maybeLevelUp(fromGold=false){
  const before = level;
  level = 1 + Math.floor(score / 60); // 6 maçãs = +1 nível
  if (level > before){
    S.levelUp();
    if (chkEndless.checked){
      const newGrid = Math.min(40, GRID + 2);
      if (newGrid !== GRID){
        GRID = newGrid;
        CELL = Math.floor(CANVAS_SIZE / GRID);
      }
    }
    if (running && !paused) startLoop();
  }
}

function gameOver(){
  running = false;
  if (loopHandle) clearInterval(loopHandle);
  loopHandle = null;
  if (score > best){
    best = score;
    localStorage.setItem("snake_best", String(best));
  }
  updateHUD();
  drawGameOverOverlay();
}

// ---- utils ----
function randomEmptyCell(){
  let v;
  do {
    v = { x: RNGint(0, GRID-1), y: RNGint(0, GRID-1) };
  } while (
    snake.some(s=>s.x===v.x && s.y===v.y) ||
    (gold && gold.x===v.x && gold.y===v.y)
  );
  return v;
}

function updateHUD(){
  scoreEl.textContent = String(score);
  bestEl.textContent = String(best);
  levelEl.textContent = String(level);
  gridInfoEl.textContent = `${GRID}×${GRID}`;
}

// ---- render (skins) ----
function render(){
  ctx.fillStyle = (skin==="neon") ? "#03040a" : "#041022";
  ctx.fillRect(0,0,CANVAS_SIZE,CANVAS_SIZE);

  ctx.strokeStyle = (skin==="neon") ? "rgba(0,255,255,0.06)" : "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let i=0;i<=GRID;i++){
    const p = i*CELL + 0.5;
    ctx.beginPath(); ctx.moveTo(p,0); ctx.lineTo(p,CANVAS_SIZE); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,p); ctx.lineTo(CANVAS_SIZE,p); ctx.stroke();
  }

  drawCell(food, skin==="neon" ? "#00e5ff" : "#ef4444", false, skin==="neon");
  if (gold) drawCell(gold, skin==="neon" ? "#ffd600" : "#f59e0b", false, skin==="neon");

  snake.forEach((seg, i)=>{
    const headColor = skin==="neon" ? "#39ff14" : "#22c55e";
    const bodyColor = skin==="neon" ? "#00ff85" : "#16a34a";
    drawCell(seg, i===0 ? headColor : bodyColor, true, skin==="neon");
  });

  if (!running && !paused) drawReadyOverlay();
  if (paused) drawPauseOverlay();
}

function drawCell(v, color, rounded=false, glow=false){
  const x = v.x * CELL;
  const y = v.y * CELL;
  const pad = Math.max(1, Math.floor(CELL * 0.12));
  const w = CELL - pad*2;
  const h = CELL - pad*2;

  if (glow){ ctx.shadowColor = color; ctx.shadowBlur = Math.max(4, Math.floor(CELL*0.5)); }
  else { ctx.shadowBlur = 0; }

  ctx.fillStyle = color;
  if (rounded){ roundRect(x+pad,y+pad,w,h, Math.max(4, Math.floor(CELL*0.25))); ctx.fill(); }
  else { ctx.fillRect(x+pad,y+pad,w,h); }

  ctx.shadowBlur = 0;
}

function roundRect(x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

function drawOverlay(text, sub){
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(0,0,CANVAS_SIZE,CANVAS_SIZE);

  ctx.fillStyle = "#e5e7eb";
  ctx.font = "bold 32px system-ui, Segoe UI, Roboto";
  ctx.textAlign = "center";
  ctx.fillText(text, CANVAS_SIZE/2, CANVAS_SIZE/2 - 10);

  if (sub){
    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px system-ui, Segoe UI, Roboto";
    ctx.fillText(sub, CANVAS_SIZE/2, CANVAS_SIZE/2 + 24);
  }
}

function drawReadyOverlay(){ drawOverlay("Pronto!", "Pressione Jogar ou Espaço"); }
function drawPauseOverlay(){ drawOverlay("Pausado", "Pressione Pausar/Espaço para continuar"); }
function drawGameOverOverlay(){ drawOverlay("Fim de jogo", "R para reiniciar"); }