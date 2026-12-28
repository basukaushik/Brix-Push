const LEVEL_MAPS = [
  ["##########", "##########", "####..P###", "##..BG.###", "##..GBG.##", "####.*B.##", "####...###", "##########", "##########", "##########"],
  ["##########", "##########", "####....##", "####BBB.##", "##P.BGG.##", "##.BGGG###", "#####..###", "##########", "##########", "##########"],
  ["##########", "##########", "####GG####", "####.G####", "###..BG###", "###.B..###", "##..#BB.##", "##..P...##", "##########", "##########"],
  ["##########", "##########", "##..#...##", "##.BGGB.##", "##PBG*.###", "##.BGGB.##", "##..#...##", "##########", "##########", "##########"],
  ["##########", "###....###", "###.B....#", "###.B.##.#", "#GGG.B...#", "#GGGB#B.##", "####.#.B.#", "####..P..#", "##########", "##########"],
  ["##########", "##########", "#....#####", "#.BBB#####", "#..#GG####", "##..GGB.##", "##.P....##", "##########", "##########", "##########"],
  ["##########", "###...#G.#", "###..BGGG#", "##..B.#*G#", "##.##B#.##", "#...B..B.#", "#...#....#", "#######P.#", "##########", "##########"],
  ["##########", "##########", "##GGGG.###", "###GGGB###", "#..B#B.B.#", "#.BB..#B.#", "#....#...#", "####.P.###", "##########", "##########"],
  ["##########", "##########", "##GG....##", "##GGB.BP##", "##B#BBB###", "##GGB.B.##", "##GG....##", "##########", "##########", "##########"],
  ["##########", "##......##", "##.#BB..##", "##.GGG#.##", "###GGGB.##", "###.##.B.#", "###B..B..#", "###..#..P#", "##########", "##########"],
  ["##########", "##########", "###...####", "#...B.B..#", "#.B...B.P#", "###BB#####", "###..GG###", "###GGGG###", "##########", "##########"],
  ["##########", "##########", "#...*...##", "#.BGBG.P##", "#.GBGBG.##", "#.BGBGB.##", "#...*...##", "##########", "##########", "##########"],
  ["##########", "##########", "##########", "##.......#", "#...#B#B.#", "#.BB..GBG#", "#.P###GGG#", "##########", "##########", "##########"],
  ["##########", "##########", "###G.GG###", "###G.BG###", "####..B###", "##.B..B.##", "##.#B##.##", "##...P..##", "##########", "##########"],
  ["##########", "##########", "##...#####", "##.#B...##", "#.B..BB.##", "#.#B#G*G##", "#...PGGG##", "##########", "##########", "##########"],
  ["##########", "##########", "#####...##", "##.B.B...#", "##P#G*G#.#", "##.#G*G#.#", "##...B.B.#", "###...####", "##########", "##########"],
  ["##########", "##########", "#####G..##", "##.BGBG..#", "##PB#.#B.#", "##.BG.G..#", "#####B#B.#", "####G.G..#", "##########", "##########"],
  ["##########", "##########", "#....#####", "#.B..#####", "#.B*GG*.##", "#.*GG*B.##", "####..B.##", "####.P..##", "##########", "##########"],
  ["##########", "##########", "#####G..P#", "##..BBB..#", "##G##G##G#", "##...B...#", "##..BG#.##", "#####...##", "##########", "##########"],
  ["##########", "##########", "##########", "##G..BG.P#", "##.GBGB..#", "###BGB.B##", "##.GBGB..#", "##G..BG..#", "##########", "##########"]
];

const SIZE = 10;
const DIRECTIONS = {
  up: -SIZE,
  down: SIZE,
  left: -1,
  right: 1
};
const boardElement = document.getElementById("board");
const messageElement = document.getElementById("message");
const effects = new Map();
for (const name of ["move", "push", "target", "complete", "undo", "restart"]) {
  const audio = new Audio("assets/sfx/" + name + ".wav");
  audio.preload = "auto";
  audio.volume = 0.7;
  effects.set(name, audio);
}

let levelIndex = 0;
let level;
let state;
let history = [];
const soundKey = "brix-push.soundEnabled";
const soundButton = document.getElementById("sound");
let soundEnabled = true;
try {
  soundEnabled = localStorage.getItem(soundKey) !== "false";
} catch {
  // Storage may be unavailable in private browsing or embedded games.
}
soundButton.setAttribute("aria-pressed", String(soundEnabled));
let soundError = "";

function parseLevel(rows) {
  if (rows.length !== SIZE || rows.some(row => row.length !== SIZE)) {
    throw new Error("A level must be a 10-by-10 map.");
  }
  const floor = new Set();
  const goals = new Set();
  const boxes = new Set();
  let player = null;
  [...rows.join("")].forEach((tile, index) => {
    if (tile === "#") return;
    floor.add(index);
    if (tile === "G" || tile === "*" || tile === "+") goals.add(index);
    if (tile === "B" || tile === "*") boxes.add(index);
    if (tile === "P" || tile === "+") {
      if (player !== null) throw new Error("A level must have exactly one player.");
      player = index;
    }
  });
  if (player === null || boxes.size === 0 || boxes.size !== goals.size) {
    throw new Error("A level needs one player and matching boxes and goals.");
  }
  return { floor, goals, start: { player, boxes } };
}

function cloneState(current) {
  return { player: current.player, boxes: new Set(current.boxes) };
}

function isComplete(current = state) {
  return current.boxes.size === level.goals.size && [...current.boxes].every(box => level.goals.has(box));
}

function canMove(direction) {
  const offset = DIRECTIONS[direction];
  const destination = state.player + offset;
  if (direction === "left" && state.player % SIZE === 0) return false;
  if (direction === "right" && state.player % SIZE === SIZE - 1) return false;
  if (!level.floor.has(destination)) return false;
  if (!state.boxes.has(destination)) return true;
  const beyond = destination + offset;
  if (direction === "left" && destination % SIZE === 0) return false;
  if (direction === "right" && destination % SIZE === SIZE - 1) return false;
  return level.floor.has(beyond) && !state.boxes.has(beyond);
}

function stopEffects() {
  for (const audio of effects.values()) audio.pause();
}

function playEffect(name) {
  if (!soundEnabled) return;
  const audio = effects.get(name);
  audio.currentTime = 0;
  audio.play().catch(error => {
    // Muting or switching levels can interrupt a pending play request.
    if (error.name === "AbortError" || !soundEnabled) return;
    console.error("Could not play sound:", name, error);
    soundError = "Could not play the " + name + " sound.";
    renderMessage();
  });
}

const picker = document.getElementById("picker");
const win = document.getElementById("win");
const choices = document.getElementById("choices");
const undo = document.getElementById("undo");
const completed = new Set();
const cells = new Map();

function renderMessage() {
  messageElement.textContent = soundError;
}

// Keep one ring of solid tiles around the walkable area.
function buildBoard() {
  cells.clear();
  boardElement.replaceChildren();
  const xs = [...level.floor].map(i => i % SIZE);
  const ys = [...level.floor].map(i => Math.floor(i / SIZE));
  const left = Math.min(...xs)-1, top = Math.min(...ys)-1;
  const cols = Math.max(...xs)-left+2, rows = Math.max(...ys)-top+2;
  boardElement.style.setProperty("--cols", cols);
  boardElement.style.setProperty("--rows", rows);
  for (let y=0; y<rows; y++) {
    for (let x=0; x<cols; x++) {
      const index = (y+top)*SIZE+x+left;
      const floor = level.floor.has(index);
      if (!floor && !xs.some((v,i)=>Math.abs(v-x-left)<=1 && Math.abs(ys[i]-y-top)<=1)) continue;
      const cell = document.createElement(floor ? "button" : "div");
      cell.style.gridArea = (y+1)+" / "+(x+1);
      if (floor) {
        cell.className = "floor";
        const marker = document.createElement("span");
        marker.className = "marker";
        cell.append(marker);
        cell.addEventListener("click", () => {
          for (const [dir, offset] of Object.entries(DIRECTIONS)) {
            if (state.player + offset === index) makeMove(dir);
          }
        });
        cells.set(index,cell);
      } else {
        cell.className = "wall";
      }
      boardElement.append(cell);
    }
  }
}

function slidePiece(from, to) {
  const x = from % SIZE - to % SIZE;
  const y = Math.floor(from / SIZE) - Math.floor(to / SIZE);
  cells.get(to).animate([
    {translate: (x * 100) + "% " + (y * 100) + "%"},
    {translate: "0% 0%"}
  ], {pseudoElement: "::after", duration: 115, easing: "ease-out"});
}

function render(previous) {
  const finished = isComplete();
  const count = [...state.boxes].filter(box => level.goals.has(box)).length;
  document.getElementById("level-stat").textContent = String(levelIndex+1).padStart(2,"0");
  document.getElementById("moves-stat").textContent = history.length;
  document.getElementById("boxes-stat").textContent = count + "/" + level.goals.size;
  undo.disabled = !history.length;
  document.getElementById("previous-level").disabled = levelIndex === 0;
  document.getElementById("next-level").disabled = levelIndex === LEVEL_MAPS.length-1;
  for (const [index,cell] of cells) {
    const goal = level.goals.has(index);
    const box = state.boxes.has(index);
    const piece = box ? (goal ? "done" : "block") : index === state.player ? "player" : "";
    cell.className = "floor " + piece + (goal ? " goal" : "");
    const label = {done:"block on target",block:"red block",player:goal?"player on target":"player"}[piece] || (goal ? "gold target" : "floor");
    cell.setAttribute("aria-label", "Row "+(Math.floor(index/SIZE)+1)+", column "+(index%SIZE+1)+", "+label);
  }
  if (previous && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    slidePiece(previous.player, state.player);
    const from = [...previous.boxes].find(i => !state.boxes.has(i));
    if (from !== undefined) {
      const to = [...state.boxes].find(i => !previous.boxes.has(i));
      slidePiece(from, to);
    }
  }
  renderMessage();
  if (finished) {
    completed.add(levelIndex);
    document.getElementById("result").textContent = "Level "+(levelIndex+1)+" solved in "+history.length+" moves.";
    document.getElementById("advance").textContent = levelIndex===LEVEL_MAPS.length-1 ? "Select level" : "Next level";
    win.showModal();
  }
}

function makeMove(direction) {
  if (isComplete() || !canMove(direction)) return;
  soundError = "";
  const offset = DIRECTIONS[direction];
  const destination = state.player + offset;
  const next = cloneState(state);
  const pushed = next.boxes.delete(destination);
  const landing = destination + offset;
  if (pushed) next.boxes.add(landing);
  next.player = destination;
  history.push(state);
  state = next;
  if (isComplete()) {
    stopEffects();
    playEffect("complete");
  } else if (pushed) {
    playEffect(level.goals.has(landing) ? "target" : "push");
  } else {
    playEffect("move");
  }
  render(history.at(-1));
}

function startLevel(index) {
  stopEffects();
  levelIndex = index;
  level = parseLevel(LEVEL_MAPS[index]);
  state = cloneState(level.start);
  history = [];
  soundError = "";
  buildBoard();
  render();
}

function openPicker() {
  choices.replaceChildren();
  LEVEL_MAPS.forEach((_,i) => {
    const button = document.createElement("button");
    button.textContent = i+1;
    if (completed.has(i)) {
      button.className = "solved";
      button.setAttribute("aria-label","Level "+(i+1)+", solved");
    }
    if (i===levelIndex) button.setAttribute("aria-current","true");
    button.onclick = () => selectLevel(i);
    choices.append(button);
  });
  picker.showModal();
}

function selectLevel(index) {
  picker.close();
  if (index!==levelIndex) startLevel(index);
}
document.getElementById("levels").onclick = openPicker;
document.getElementById("choose").onclick = openPicker;
document.getElementById("previous-level").onclick = () => selectLevel(levelIndex-1);
document.getElementById("next-level").onclick = () => selectLevel(levelIndex+1);
document.getElementById("help").onclick = () => document.getElementById("guide").showModal();
document.querySelectorAll(".close").forEach(button => button.onclick = () => button.closest("dialog").close());
document.getElementById("advance").onclick = () => {
  win.close();
  if (levelIndex===LEVEL_MAPS.length-1) openPicker();
  else startLevel(levelIndex+1);
};
document.querySelectorAll("[data-dir]").forEach(button => {
  button.onclick = () => makeMove(button.dataset.dir);
});
undo.onclick = () => {
  if (!history.length) return;
  const previous = state;
  state = history.pop();
  soundError = "";
  stopEffects();
  playEffect("undo");
  render(previous);
};
document.getElementById("restart").onclick = () => {
  startLevel(levelIndex);
  playEffect("restart");
};
soundButton.onclick = () => {
  soundEnabled = !soundEnabled;
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
  try {
    localStorage.setItem(soundKey, String(soundEnabled));
  } catch {
    // The toggle still works for this session.
  }
  soundError = "";
  if (soundEnabled) playEffect("move");
  else stopEffects();
  renderMessage();
};
window.addEventListener("keydown", event => {
  if (document.querySelector("dialog[open]")) return;
  const direction = {ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right"}[event.key];
  if (!direction) return;
  event.preventDefault();
  makeMove(direction);
});

const swipeThreshold = 18;
let gesture;
let suppressClick = false;

document.addEventListener("pointerdown", event => {
  gesture = null;
  suppressClick = false;
  if (!event.isPrimary || event.button !== 0 || document.querySelector("dialog[open]")) return;

  // Floor tiles are buttons too, and support both taps and swipes.
  const control = event.target.closest("button:not(.floor)");
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, control };
  event.target.setPointerCapture(event.pointerId);
});

document.addEventListener("pointercancel", () => { gesture = null; });
document.addEventListener("pointerup", event => {
  if (gesture?.id !== event.pointerId) return;
  const {x, y, control} = gesture;
  gesture = null;
  const dx = event.clientX - x;
  const dy = event.clientY - y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < swipeThreshold) return;

  // A drag must not also activate a tile or control on release.
  suppressClick = true;
  if (control || document.querySelector("dialog[open]")) return;
  makeMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
});

document.addEventListener("click", event => {
  if (suppressClick && event.detail) event.stopPropagation();
  suppressClick = false;
}, true);
startLevel(0);
