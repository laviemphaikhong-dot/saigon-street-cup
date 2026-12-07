// Saigon Street Cup — boot and the one loop: input is read every frame, the match
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one), the crowd
// bobs along, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot — the same real rules, played forward by the brain, from a fresh match.

import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createCrowd, celebrateGoal, stepCrowd } from './crowd.js';
import { createMatch, crowdExcitement, PHASE_FULLTIME, PHASE_GOAL, resetMatch, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createShotMatch, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const crowd = createCrowd(seed);
const match = shot ? createShotMatch(seed) : createMatch(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match, readBest());
  let painted = 0;
  function paint() {
    renderer.draw(match, crowd, scene.screen, scene.best);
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

  // Screen readers (and anyone watching the page's text) hear the screen changes and the goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    resetMatch(match);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle(1);
    announce('Kick off. Saigon Reds against Cholon Blues, two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    const home = match.score[0];
    const away = match.score[1];
    const result = home > away ? `Saigon Reds win ${home}–${away}` : away > home ? `Cholon Blues win ${away}–${home}` : `Draw ${home}–${away}`;
    if (!best || home > away) {
      best = result;
      saveBest(best);
    }
    announce(`Full time. ${result}.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  // The actions are read once a frame and shared: handleActions takes the menu keys,
  // readControl takes the play keys, and neither swallows the other's presses.
  function readControl(actions) {
    return {
      move: input.moveVector(),
      sprint: input.sprinting(),
      pass: Boolean(actions & ACTION_PASS),
      shoot: Boolean(actions & ACTION_SHOOT),
      switch: Boolean(actions & ACTION_SWITCH),
      attract: false,
    };
  }

  function reactToEvents(events) {
    for (const event of events) {
      if (event === 'goal') {
        audio.cheer();
        celebrateGoal(crowd, match.lastScorer);
        announce(`Goal! ${match.score[0]}–${match.score[1]}.`);
      } else if (event === 'kick') {
        audio.kick();
      } else if (event === 'fulltime') {
        endGame();
      }
    }
  }

  function step(control) {
    const events = stepMatch(match, control);
    reactToEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    const control = readControl(actions);
    if (screen === SCREEN_TITLE) {
      // Attract mode: the brain plays both teams behind the menu.
      while (accumulator >= STEP) {
        step({ move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, switch: false, attract: true });
        accumulator -= STEP;
        if (match.phase === PHASE_FULLTIME) resetMatch(match);
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(control);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    stepCrowd(crowd, crowdExcitement(match), 1 / 60);
    renderer.draw(match, crowd, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Saigon Street Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
