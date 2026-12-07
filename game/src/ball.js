// The ball: a free ball rolls with friction and bounces off the pitch surround and the
// ground after a rising shot; a carried ball rides at its owner's feet. Kicks give it
// velocity — a pass toward a teammate, a shot toward the goal with a rise — and the goal
// test watches it cross a goal line inside the mouth.

import { BALL, PITCH, STEP } from './config.js';
import { attackGoalCentre, insideGoalMouth } from './pitch.js';
import { CENTRE } from './pitch.js';

export function createBall() {
  return {
    x: CENTRE.x,
    y: CENTRE.y,
    /** Height above the grass, in pixels: a shot rises, then falls back. */
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    /** The player carrying the ball, or null while it is loose. */
    owner: null,
    /** The team that last touched it, for throw-in flavour and the HUD. */
    lastTouch: 0,
  };
}

/** Put the ball dead on the centre spot, ready for kickoff. */
export function placeBallAtCentre(ball) {
  ball.x = CENTRE.x;
  ball.y = CENTRE.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
}

/** Kick the ball toward (tx, ty) at the given speed; a rising shot also gets upward velocity. */
export function kickBall(ball, tx, ty, speed, rise) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.vz = rise ?? 0;
  ball.owner = null;
}

/** A pass from the carrier toward a teammate, leading the receiver slightly. */
export function passBall(ball, from, to) {
  const lead = 0.35;
  const tx = to.x + to.vx * lead;
  const ty = to.y + to.vy * lead;
  kickBall(ball, tx, ty, 560, 0);
  ball.lastTouch = from.team;
}

/** A shot from the carrier at the goal it attacks, rising as it travels. Most shots are
 * on target, but a hurried one can fly wide of the post — the further out, the wilder. */
export function shootBall(ball, from, random) {
  const goal = attackGoalCentre(from.team);
  const distance = Math.hypot(goal.x - ball.x, goal.y - ball.y);
  const spread = 45 + distance / 10;
  let aimY = goal.y + random.range(-spread, spread);
  if (random.chance(0.15)) {
    // Off target: past the post, high or low.
    const side = random.chance(0.5) ? -1 : 1;
    aimY = (side < 0 ? PITCH.goalTop : PITCH.goalBottom) + side * random.range(8, 42);
  }
  const power = Math.min(1, 0.55 + distance / 700);
  kickBall(ball, goal.x, aimY, 820 * power, BALL.shotRise * power);
  ball.lastTouch = from.team;
}

/** The ball rides at its owner's feet, a step ahead of the run. */
export function carryBall(ball, owner) {
  const ahead = 18;
  const length = Math.hypot(owner.vx, owner.vy);
  const dx = length > 1 ? owner.vx / length : owner.facingX;
  const dy = length > 1 ? owner.vy / length : owner.facingY;
  ball.x = owner.x + dx * ahead;
  ball.y = owner.y + dy * ahead;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

/**
 * Advance a loose ball one fixed step. Returns 'left-goal' or 'right-goal' when it crosses
 * a goal line inside the mouth, 'out' when it leaves the pitch elsewhere, else null.
 */
export function stepBall(ball) {
  if (ball.owner) return null;
  const prevX = ball.x;
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  // Height: rise, fall, and bounce once off the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * STEP;
    ball.vz -= BALL.gravity * STEP;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -120 ? -ball.vz * BALL.groundBounce : 0;
    }
  }
  // Rolling friction.
  const drag = Math.max(0, 1 - BALL.friction * STEP);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Goal lines: crossing inside the mouth is a goal; outside it, the ball bounces back.
  if (prevX > PITCH.left && ball.x <= PITCH.left) {
    if (insideGoalMouth('left', ball.y)) return 'left-goal';
    ball.x = PITCH.left + (PITCH.left - ball.x);
    ball.vx = -ball.vx * BALL.wallBounce;
  }
  if (prevX < PITCH.right && ball.x >= PITCH.right) {
    if (insideGoalMouth('right', ball.y)) return 'right-goal';
    ball.x = PITCH.right - (ball.x - PITCH.right);
    ball.vx = -ball.vx * BALL.wallBounce;
  }
  if (ball.y <= PITCH.top) {
    ball.y = PITCH.top + (PITCH.top - ball.y);
    ball.vy = -ball.vy * BALL.wallBounce;
  }
  if (ball.y >= PITCH.bottom) {
    ball.y = PITCH.bottom - (ball.y - PITCH.bottom);
    ball.vy = -ball.vy * BALL.wallBounce;
  }
  // Safety net: a ball that somehow ends up outside the pitch (a goal inside the mouth
  // already returned above) is bounced back in rather than left out of reach.
  if (ball.x < PITCH.left) {
    ball.x = PITCH.left;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (ball.x > PITCH.right) {
    ball.x = PITCH.right;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  return null;
}

/** The ball's speed across the grass, for the HUD and the crowd's excitement. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
