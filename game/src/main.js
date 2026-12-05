// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between five screens: title, play, paused, won and lost.
//
// ?seed=N fixes the map. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ANOMALY, EVENT_HIT, EVENT_LOSE, EVENT_REFUEL, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { autopilotControl } from './ship.js';
import { createRenderer, SCREEN_LOST, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'starlight-drift-best';
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { best: scene.best, thrusting: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastScanBeep = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survey six sites and bring the survey home.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WON : SCREEN_LOST;
    audio.setThrust(false);
    if (won) {
      audio.win();
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      announce(`Survey complete. Score ${world.state.score}. Best ${best}.`);
    } else {
      audio.lose();
      announce('Ship lost.');
    }
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN) audio.discovery();
    if (events & EVENT_ANOMALY) audio.discovery();
    if (events & EVENT_HIT) audio.collision();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_WON || screen === SCREEN_LOST || screen === SCREEN_PAUSED)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WON || screen === SCREEN_LOST)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function controlForFrame() {
    const manual = input.control();
    const state = world.state;
    if (input.hasManualInput()) {
      state.waypoint = null;
      return manual;
    }
    const clicked = input.takeWaypoint();
    if (clicked) {
      // A click becomes a waypoint in world space; the ship steers itself there.
      state.waypoint = { x: clicked.x + cameraX(), y: clicked.y + cameraY() };
    }
    if (state.waypoint) {
      const distance = Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y);
      if (distance < 50) {
        state.waypoint = null;
        return { thrust: 0, turn: 0, brake: true };
      }
      return autopilotControl(state.ship, state.waypoint, 45);
    }
    return { thrust: 0, turn: 0, brake: false };
  }

  // The camera math mirrors the renderer's, so a click lands where the player pointed.
  function cameraX() {
    const view = window.innerWidth;
    const focus = world.state.ship.x - view / 2;
    return Math.max(0, Math.min(3600 - view, focus));
  }
  function cameraY() {
    const view = window.innerHeight;
    const focus = world.state.ship.y - view / 2;
    return Math.max(0, Math.min(2400 - view, focus));
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { thrust: 0, turn: 0, brake: false }, true);
      return { thrusting: false };
    }
    const control = controlForFrame();
    const events = world.step(STEP, control, false);
    const state = world.state;
    if (state.scanning && state.time - lastScanBeep > 0.5) {
      lastScanBeep = state.time;
      audio.scanTick();
    }
    if (state.refuelling && Math.floor(state.time * 2) !== Math.floor((state.time - STEP) * 2)) audio.refuel();
    audio.setThrust(control.thrust > 0 && screen === SCREEN_PLAY);
    handleEvents(events);
    return { thrusting: control.thrust > 0 };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    let thrusting = false;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const result = step();
        thrusting = result.thrusting;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { best, thrusting });
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Starlight Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
