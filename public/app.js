"use strict";

// Each clip specifies when opening starts, the door opens fully, closing starts, and the door shuts.
const doors = {
  wooden_door: ["木製の扉", [1.42,2.46,2.96,3.36], [.34,1.38,1.73,2.13]],
  school_sliding_door: ["学校の引き戸", [1.05,1.883,2.333,3.068], [.12,.953,1.253,1.988], true],
  library_door: ["図書館の扉", [1.67,2.71,3.26,3.86], [.44,1.48,1.88,2.48]],
  cafe_door: ["喫茶店の扉", [.26,.85,1.40,1.78], [.26,.85,1.15,1.53]],
  study_door: ["重厚な書斎の扉", [1.57,2.61,3.06,3.56], [.44,1.48,1.83,2.33]],
  shoji: ["和室の障子", [.12,1.09,1.59,2.4145], [.12,.9445,1.2445,1.972], true],
  office_door: ["オフィスの扉", [1.13,1.87,2.32,2.67], [.25,.99,1.29,1.64]],
  automatic_door: ["自動ドア", [.12,1.381,1.931,3.095], [.12,1.187,1.537,2.507], true],
  old_mansion_door: ["古い洋館の扉", [1.47,2.91,3.11,3.56], [.44,1.68,1.88,2.33]],
  metal_door: ["金属製の扉", [1.57,2.51,2.91,3.26], [.39,1.33,1.63,1.98]],
  train_door: ["電車の扉", [.30,1.59,2.32,3.316], [.30,1.394,1.924,2.724], true],
  futuristic_door: ["近未来の扉", [.60,1.45,1.95,2.75], [.12,.97,1.27,2.07], true],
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

function selectedDoor() {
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
    audio.src = "audio/" + id + "_" + direction + ".wav";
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
action.addEventListener("click", () => play(selectedDoor(), state.inside ? "exit" : "enter", true));
previewEnter.addEventListener("click", () => play(selectedDoor(), "enter", false));
previewExit.addEventListener("click", () => play(selectedDoor(), "exit", false));
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  state = restore();
  render();
});
render();
