// The crowd: two stands of dots above and below the pitch that sway with the match and
// leap when a goal goes in, plus the confetti that rains over a celebration. The dots are
// seeded once, so the crowd is the same every visit; only its excitement moves.

import { PITCH } from './config.js';
import { createRandom } from './random.js';

/** How many dots make up each stand, and their colours: shirts, flags and hats. */
const DOT_COLOURS = ['#e5383b', '#2a6fdb', '#ffd60a', '#f8f9fa', '#ff8fa3', '#7ee081', '#ffb703', '#c77dff'];

export function createCrowd(seed) {
  const random = createRandom(seed ^ 0x9e3779b9);
  const dots = [];
  // The stands are neat rows of heads, like a real terrace: four rows above the pitch,
  // three below it, packed shoulder to shoulder so they read as a crowd at a glance.
  const rows = [
    { y: 62, top: true },
    { y: 74, top: true },
    { y: 86, top: true },
    { y: 98, top: true },
    { y: 688, top: false },
    { y: 699, top: false },
    { y: 710, top: false },
  ];
  for (const row of rows) {
    for (let x = 26; x < 1256; x += 9) {
      dots.push({
        x: x + random.range(-3, 3),
        y: row.y + random.range(-2, 2),
        top: row.top,
        radius: random.range(3, 4.4),
        colour: DOT_COLOURS[random.int(0, DOT_COLOURS.length - 1)],
        /** Each dot bobs on its own phase, so the stand ripples rather than marching. */
        phase: random.range(0, Math.PI * 2),
        speed: random.range(1.5, 3.5),
      });
    }
  }
  return { dots, confetti: [], time: 0 };
}

/** Advance the crowd one frame: the dots bob faster as excitement rises. */
export function stepCrowd(crowd, excitement, dt) {
  crowd.time += dt;
  for (const piece of crowd.confetti) {
    piece.y += piece.vy * dt;
    piece.x += piece.vx * dt;
    piece.vy += 260 * dt;
    piece.rotation += piece.spin * dt;
    piece.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((piece) => piece.life > 0 && piece.y < 720);
}

/** Throw confetti over the pitch for a goal: coloured paper from both stands. */
export function celebrateGoal(crowd, scoringTeam) {
  const random = createRandom((Math.random() * 4294967296) >>> 0);
  const colours = scoringTeam === 0 ? ['#e5383b', '#ffffff', '#ffd60a'] : ['#2a6fdb', '#ffffff', '#ffd60a'];
  for (let index = 0; index < 160; index += 1) {
    crowd.confetti.push({
      x: PITCH.left + random.range(0, PITCH.right - PITCH.left),
      y: PITCH.top + random.range(0, 60),
      vx: random.range(-40, 40),
      vy: random.range(20, 120),
      size: random.range(4, 9),
      colour: colours[random.int(0, colours.length - 1)],
      rotation: random.range(0, Math.PI * 2),
      spin: random.range(-6, 6),
      life: random.range(1.5, 3),
    });
  }
}

/** How high a dot jumps, in pixels, from the excitement and its own phase. */
export function dotBounce(dot, time, excitement) {
  const wave = Math.sin(time * dot.speed + dot.phase);
  const jump = excitement > 0.85 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 14 : 0;
  return wave * (1 + excitement * 2.5) + jump;
}
