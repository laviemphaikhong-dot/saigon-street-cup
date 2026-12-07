// The pitch: its lines, goals and bounds. Everything here is pure geometry — no drawing,
// no state — so the ball, the players and the match logic all agree on where the pitch is.

import { PITCH } from './config.js';

/** The centre spot of the pitch. */
export const CENTRE = {
  x: (PITCH.left + PITCH.right) / 2,
  y: (PITCH.top + PITCH.bottom) / 2,
};

/** The pitch rectangle, as { left, top, right, bottom }. */
export function pitchBounds() {
  return { left: PITCH.left, top: PITCH.top, right: PITCH.right, bottom: PITCH.bottom };
}

/** The goal mouth on the given side: 'left' or 'right'. */
export function goalMouth(side) {
  if (side === 'left') {
    return { x: PITCH.left, top: PITCH.goalTop, bottom: PITCH.goalBottom, depth: PITCH.goalDepth };
  }
  return { x: PITCH.right, top: PITCH.goalTop, bottom: PITCH.goalBottom, depth: PITCH.goalDepth };
}

/** True when (x, y) is inside the goal mouth of the given side, on the goal line. */
export function insideGoalMouth(side, y) {
  return y >= PITCH.goalTop && y <= PITCH.goalBottom;
}

/** Clamp a point to the pitch, keeping a margin of `radius` from the lines. */
export function clampToPitch(x, y, radius) {
  return {
    x: Math.min(PITCH.right - radius, Math.max(PITCH.left + radius, x)),
    y: Math.min(PITCH.bottom - radius, Math.max(PITCH.top + radius, y)),
  };
}

/** The goal a team attacks: team 0 attacks right, team 1 attacks left. */
export function attackGoalX(teamId) {
  return teamId === 0 ? PITCH.right : PITCH.left;
}

/** The goal a team defends. */
export function defendGoalX(teamId) {
  return teamId === 0 ? PITCH.left : PITCH.right;
}

/** The centre of the goal mouth a team attacks. */
export function attackGoalCentre(teamId) {
  return { x: attackGoalX(teamId), y: (PITCH.goalTop + PITCH.goalBottom) / 2 };
}

/** Distance from a point to the goal a team attacks. */
export function distanceToAttackGoal(teamId, x, y) {
  const goal = attackGoalCentre(teamId);
  return Math.hypot(goal.x - x, goal.y - y);
}

/**
 * Where a kickoff formation stands: the kicking team around the centre spot, the other
 * team outside the centre circle on its own half. Returns positions for both teams,
 * each an array of five { x, y } in role order (keeper, defender, defender, forward, forward).
 */
export function kickoffFormation(kickingTeam) {
  const half = (PITCH.right - PITCH.left) / 2;
  const midY = CENTRE.y;
  const slot = (teamId) => {
    const own = teamId === 0 ? PITCH.left : PITCH.right;
    const dir = teamId === 0 ? 1 : -1;
    return [
      { x: own + dir * 46, y: midY },
      { x: own + dir * half * 0.42, y: midY - 132 },
      { x: own + dir * half * 0.42, y: midY + 132 },
      { x: own + dir * half * 0.72, y: midY - 92 },
      { x: own + dir * half * 0.72, y: midY + 92 },
    ];
  };
  const home = slot(0);
  const away = slot(1);
  // The kicking team's forwards start on the ball at the centre spot.
  const kickers = kickingTeam === 0 ? home : away;
  kickers[3] = { x: CENTRE.x - 26, y: midY - 18 };
  kickers[4] = { x: CENTRE.x + 26, y: midY + 18 };
  return [home, away];
}

/**
 * A player's home position in the formation, used when the ball is far away: the team
 * holds its shape around the ball's x, so the shape slides up and down the pitch.
 */
export function formationHome(teamId, roleIndex, ballX) {
  const half = (PITCH.right - PITCH.left) / 2;
  const dir = teamId === 0 ? 1 : -1;
  const own = teamId === 0 ? PITCH.left : PITCH.right;
  const depth = [0.08, 0.38, 0.38, 0.68, 0.68][roleIndex];
  const lane = [0, -0.42, 0.42, -0.28, 0.28][roleIndex];
  const x = own + dir * half * depth * 2;
  const y = CENTRE.y + lane * (PITCH.bottom - PITCH.top) * 0.5 + (ballX - CENTRE.x) * 0.02 * dir;
  return { x: Math.min(PITCH.right - 20, Math.max(PITCH.left + 20, x)), y };
}
