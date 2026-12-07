// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh match for a fixed number of steps, with the brain driving every
// player (the human's seat included), so the frame is what a short game really looks
// like and the same seed always gives the same frame.
//
//   start — kickoff: both teams in formation around the centre spot, the whole pitch,
//           both kits, the ball, the scoreboard and the clock all in view.
//   play  — mid-match: the ball is worked up the pitch toward a goal.
//   goal  — the moment after a goal: the GOAL! banner, the score, the crowd mid-roar.
//   end   — the full-time whistle: the final score and the result on screen.

import { STEP } from './config.js';
import { createMatch, PHASE_FULLTIME, PHASE_GOAL, stepMatch } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** A control object that lets the brain drive the human's player too. */
const AUTOPILOT = { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, switch: false, attract: true };

/** Run the match forward `seconds` of play, or until the given phase is reached. */
function playForward(match, seconds, untilPhase) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = stepMatch(match, AUTOPILOT);
    if (untilPhase && match.phase === untilPhase) return events;
    if (match.phase === PHASE_FULLTIME) return events;
  }
  return [];
}

/**
 * Set the match to the named scene and return the screen to draw over it and the best
 * result to show. `best` is the stored best result, for the title and full-time panels.
 */
export function stageShot(name, match, best) {
  if (name === 'play') {
    playForward(match, 24);
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'goal') {
    // Play until somebody scores; if nobody does in ninety seconds, force the moment:
    // a rising shot into the top corner, far from the keeper, and let it cross the line.
    playForward(match, 90, PHASE_GOAL);
    if (match.phase !== PHASE_GOAL) {
      match.ball.owner = null;
      match.ball.x = 1140;
      match.ball.y = 305;
      match.ball.vx = 950;
      match.ball.vy = -60;
      match.ball.vz = 0;
      playForward(match, 2, PHASE_GOAL);
    }
    if (match.phase === PHASE_GOAL) playForward(match, 0.9);
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'end') {
    playForward(match, 1000, PHASE_FULLTIME);
    return { screen: SCREEN_OVER, best };
  }
  // start: the kickoff itself, unstaged — both teams in formation, the ball on the
  // centre spot, 0–0 on the board and 2:00 on the clock, with no menu in the way.
  // (The title screen is what a human sees first; the cover shows the match itself.)
  return { screen: SCREEN_PLAY, best };
}

/** A fresh match for a shot scene, built from the seed in the URL. */
export function createShotMatch(seed) {
  const match = createMatch(seed);
  return match;
}
