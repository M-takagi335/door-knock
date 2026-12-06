"use strict";

// Each clip specifies when opening starts, the door opens fully, closing starts, and the door shuts.
const doors = {
  wooden_door: ["木製の扉", [1.45, 1.98, 2.21, 3.39], [0.32, 1.14, 1.68, 2.19]],
  school_sliding_door: ["学校の引き戸", [2.49, 2.74, 3.09, 3.7], [0.48, 0.87, 1.11, 1.58], true],
  library_door: ["図書館の扉", [0.98, 1.39, 1.57, 1.81], [0.24, 0.89, 1.35, 1.83]],
  cafe_door: ["喫茶店の扉", [0.07, 0.42, 1.02, 1.52], [0.1, 0.3, 0.38, 0.59]],
  study_door: ["重厚な書斎の扉", [1.19, 1.41, 1.54, 1.83], [1, 1.33, 1.56, 1.91]],
  shoji: ["和室の障子", [0.18, 0.83, 1.42, 2.04], [0.15, 0.86, 1.36, 2.06], true],
  office_door: ["オフィスの扉", [0.32, 0.81, 1.16, 1.67], [0.19, 0.62, 1.19, 1.46]],
  automatic_door: ["自動ドア", [0.14, 0.71, 0.99, 1.49], [0.43, 0.93, 1.44, 1.88], true],
  old_mansion_door: ["古い洋館の扉", [0.51, 0.76, 1.19, 2.22], [0.23, 0.83, 1.24, 2.14]],
  metal_door: ["金属製の扉", [0.05, 0.19, 0.38, 0.6], [0.1, 0.26, 0.43, 0.67]],
  train_door: ["電車の扉", [0.28, 1.17, 1.81, 2.57], [0.36, 1.03, 1.72, 2.28], true],
  futuristic_door: ["近未来の扉", [0.05, 0.44, 0.82, 1.42], [0.08, 0.46, 0.95, 1.52], true],
};
const keys = Object.keys(doors);
const storageKey = "door-room.settings.v1";
const action = document.querySelector("#action");
const choice = document.querySelector("#choice");
const status = document.querySelector("#status");
const feedback = document.querySelector("#feedback");
const door = document.querySelector("#door");
const previewEnter = document.querySelector("#preview-enter");
const previewExit = document.querySelector("#preview-exit");
const audio = new Audio();
audio.preload = "none";
let busy = false;
let state = restore();

function restore() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    saved = null;
  }
  const manualDoor = keys.includes(saved?.manualDoor) ? saved.manualDoor : null;
  const activeDoor = saved?.inside && keys.includes(saved.activeDoor) ? saved.activeDoor : null;
  return {
    inside: activeDoor !== null,
    mode: saved?.mode === "manual" && manualDoor ? "manual" : "random",
    manualDoor,
    activeDoor,
    randomRemaining: Array.isArray(saved?.randomRemaining)
      ? [...new Set(saved.randomRemaining.filter(id => keys.includes(id)))]
      : [],
    lastRandomDoor: keys.includes(saved?.lastRandomDoor)
      ? saved.lastRandomDoor
      : saved?.mode !== "manual" ? activeDoor : null,
  };
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    feedback.textContent = "このブラウザでは入室状態を保存できません。";
  }
}

function render() {
  action.textContent = state.inside ? "退室する" : "入室する";
  status.textContent = state.inside ? "入室中 · " + doors[state.activeDoor][0] : "未入室";
  status.classList.toggle("inside", state.inside);
  choice.value = state.mode === "manual" ? state.manualDoor : "random";
  choice.disabled = state.inside || busy;
  action.disabled = previewEnter.disabled = previewExit.disabled = busy;
}

function drawRandomDoor() {
  if (state.randomRemaining.length === 0) {
    const shuffled = [...keys];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    if (shuffled[0] === state.lastRandomDoor) {
      const j = 1 + Math.floor(Math.random() * (shuffled.length - 1));
      [shuffled[0], shuffled[j]] = [shuffled[j], shuffled[0]];
    }
    state.randomRemaining = shuffled;
  }
  const id = state.randomRemaining.shift();
  state.lastRandomDoor = id;
  return id;
}

function previewDoor() {
  return state.activeDoor ?? (state.mode === "manual" ? state.manualDoor :
    keys[Math.floor(Math.random() * keys.length)]);
}

function animateDoor(id, direction) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const [, enter, exit, slides] = doors[id];
  const [start, opened, closing, close] = direction === "enter" ? enter : exit;
  const duration = close + .16;
  const closed = slides ? "translateX(0)" : "rotateY(0)";
  const open = slides ? "translateX(-76%)" : "rotateY(-69deg)";
  const animation = door.animate([
    { transform: closed, offset: 0 },
    { transform: closed, offset: start / duration, easing: "ease-in-out" },
    { transform: open, offset: opened / duration },
    { transform: open, offset: closing / duration, easing: "ease-in" },
    { transform: closed, offset: close / duration },
    { transform: closed, offset: 1 },
  ], { duration: duration * 1000 });
  animation.pause();
  return animation;
}

async function play(id, direction, transition) {
  if (busy) return;
  busy = true;
  feedback.textContent = "";
  if (transition) {
    state.inside = direction === "enter";
    state.activeDoor = state.inside ? id : null;
    save();
  }
  render();
  let animation;
  const syncAnimation = () => {
    if (animation) animation.currentTime = audio.currentTime * 1000;
    if (!audio.paused && !audio.ended && animation) frame = requestAnimationFrame(syncAnimation);
  };
  let frame;
  try {
    animation = transition ? animateDoor(id, direction) : null;
    audio.src = "audio/" + id + "_" + direction + ".wav?v=2";
    await new Promise((resolve, reject) => {
      audio.onended = resolve;
      audio.onerror = reject;
      audio.play().then(syncAnimation, reject);
    });
  } catch {
    feedback.textContent = "効果音を再生できませんでした。";
  } finally {
    cancelAnimationFrame(frame);
    animation?.cancel();
    audio.onended = audio.onerror = null;
    busy = false;
    render();
  }
}

for (const id of keys) choice.add(new Option(doors[id][0], id));
choice.addEventListener("change", () => {
  if (state.inside || busy) return;
  state.mode = choice.value === "random" ? "random" : "manual";
  if (state.mode === "manual") state.manualDoor = choice.value;
  feedback.textContent = "";
  save();
  render();
});
action.addEventListener("click", () => {
  if (busy) return;
  if (state.inside) return play(state.activeDoor, "exit", true);
  const id = state.mode === "manual" ? state.manualDoor : drawRandomDoor();
  return play(id, "enter", true);
});
previewEnter.addEventListener("click", () => play(previewDoor(), "enter", false));
previewExit.addEventListener("click", () => play(previewDoor(), "exit", false));
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  state = restore();
  render();
});
render();
