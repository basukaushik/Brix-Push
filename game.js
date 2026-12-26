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
const rangeElement = document.getElementById("level-range");
const messageElement = document.getElementById("message");
const moveSound = new Audio("assets/knight-move.mp3");
moveSound.preload = "auto";
moveSound.volume = 0.25;
const completionSound = new Audio("assets/level-complete.mp3");
completionSound.preload = "auto";
completionSound.volume = 0.65;

let levelIndex = 0;
let level;
let state;
let history = [];
let soundEnabled = false;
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

function announceSoundError(error, label) {
  console.error(`Could not play ${label} sound:`, error);
  soundError = `Could not play ${label} sound.`;
  renderMessage();
}

function play(audio, label) {
  audio.currentTime = 0;
  audio.play().catch(error => announceSoundError(error, label));
}

function renderMessage() {
  messageElement.className = "message";
  if (soundError) {
    messageElement.textContent = soundError;
    messageElement.classList.add("error");
  } else if (isComplete()) {
    messageElement.textContent = `All boxes are home in ${history.length} moves!`;
    messageElement.classList.add("success");
  } else {
    messageElement.textContent = "Use the arrow keys or move pad to get started.";
  }
}

function renderBoard() {
  const cells = [];
  for (let index = 0; index < SIZE * SIZE; index += 1) {
    const cell = document.createElement("button");
    const isFloor = level.floor.has(index);
    const isGoal = level.goals.has(index);
    const hasBox = state.boxes.has(index);
    cell.type = "button";
    cell.className = `cell ${isFloor ? "floor" : "wall"}${isGoal ? " goal" : ""}`;
    cell.disabled = !isFloor || isComplete();
    let occupant = "floor";
    if (!isFloor) occupant = "wall";
    else if (hasBox) occupant = isGoal ? "box on target" : "box";
    else if (index === state.player) occupant = "player";
    else if (isGoal) occupant = "target";
    cell.setAttribute("aria-label", `Row ${Math.floor(index / SIZE) + 1}, column ${index % SIZE + 1}: ${occupant}`);
    if (hasBox || index === state.player || (isGoal && index !== state.player)) {
      const image = document.createElement("img");
      image.alt = "";
      if (hasBox) image.src = `assets/${isGoal ? "box-on-goal.png" : "box.png"}`;
      else if (index === state.player) {
        image.src = "assets/player.svg";
        image.className = "player";
      } else image.src = "assets/goal.png";
      cell.append(image);
    }
    cell.addEventListener("click", () => {
      if (index === state.player - SIZE) makeMove("up");
      else if (index === state.player + SIZE) makeMove("down");
      else if (index === state.player - 1 && state.player % SIZE !== 0) makeMove("left");
      else if (index === state.player + 1 && state.player % SIZE !== SIZE - 1) makeMove("right");
    });
    cells.push(cell);
  }
  boardElement.replaceChildren(...cells);
}

function render() {
  const finished = isComplete();
  const boxesOnTarget = [...state.boxes].filter(box => level.goals.has(box)).length;
  document.getElementById("level-stat").textContent = `${levelIndex + 1} / ${LEVEL_MAPS.length}`;
  document.getElementById("moves-stat").textContent = String(history.length);
  document.getElementById("boxes-stat").textContent = `${boxesOnTarget} / ${level.goals.size}`;
  document.getElementById("status-stat").textContent = finished ? "Complete" : "Playing";
  document.getElementById("undo").disabled = history.length === 0;
  document.getElementById("previous-level").disabled = levelIndex === 0;
  document.getElementById("next-level").disabled = levelIndex === LEVEL_MAPS.length - 1;
  document.getElementById("next-level").textContent = finished && levelIndex < LEVEL_MAPS.length - 1 ? "Next level" : "Next";
  rangeElement.value = String(levelIndex + 1);
  rangeElement.max = String(LEVEL_MAPS.length);
  document.getElementById("level-output").textContent = `${levelIndex + 1} / ${LEVEL_MAPS.length}`;
  document.querySelectorAll(".move-control").forEach(button => {
    button.disabled = finished || !canMove(button.dataset.dir);
  });
  renderBoard();
  renderMessage();
}

function makeMove(direction) {
  if (isComplete() || !canMove(direction)) return;
  soundError = "";
  const offset = DIRECTIONS[direction];
  const destination = state.player + offset;
  const next = cloneState(state);
  if (next.boxes.has(destination)) {
    next.boxes.delete(destination);
    next.boxes.add(destination + offset);
  }
  next.player = destination;
  history.push(state);
  state = next;
  if (soundEnabled) {
    play(moveSound, "move");
    if (isComplete()) play(completionSound, "completion");
  }
  render();
}

function startLevel(index) {
  levelIndex = Math.max(0, Math.min(LEVEL_MAPS.length - 1, index));
  level = parseLevel(LEVEL_MAPS[levelIndex]);
  state = cloneState(level.start);
  history = [];
  soundError = "";
  render();
}

document.querySelectorAll(".move-control").forEach(button => {
  button.addEventListener("click", () => makeMove(button.dataset.dir));
});
document.getElementById("undo").addEventListener("click", () => {
  if (!history.length) return;
  state = history.pop();
  soundError = "";
  render();
});
document.getElementById("restart").addEventListener("click", () => startLevel(levelIndex));
document.getElementById("sound").addEventListener("click", event => {
  soundEnabled = !soundEnabled;
  soundError = "";
  event.currentTarget.textContent = soundEnabled ? "Sound On" : "Sound Off";
  event.currentTarget.setAttribute("aria-pressed", String(soundEnabled));
  renderMessage();
});
rangeElement.addEventListener("input", () => startLevel(Number(rangeElement.value) - 1));
document.getElementById("previous-level").addEventListener("click", () => startLevel(levelIndex - 1));
document.getElementById("next-level").addEventListener("click", () => startLevel(levelIndex + 1));
window.addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
  const direction = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right"
  }[event.key];
  if (!direction) return;
  event.preventDefault();
  makeMove(direction);
});

startLevel(0);
