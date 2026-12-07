// The match: score, clock, kickoffs and the full-time whistle. The match owns the ball,
// the squads and the phase — play, goal celebration, or full time — and steps them all
// together, so a goal, a kickoff and the end of the match each happen in exactly one place.

import { GOAL_CELEBRATION_SECONDS, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { insideGoalMouth } from './pitch.js';
import { carryBall, createBall, passBall, placeBallAtCentre, shootBall, stepBall } from './ball.js';
import {
  aiCarrierDecision,
  bestPassTarget,
  createSquads,
  moveControlledPlayer,
  nearestTeammateToBall,
  resetSquads,
  separatePlayers,
  stepAiPlayer,
  trySteal,
} from './players.js';
import { createRandom } from './random.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export function createMatch(seed) {
  const random = createRandom(seed);
  const match = {
    random,
    squads: createSquads(0),
    ball: createBall(),
    /** The player the human steers: a forward of the home team. */
    controlled: null,
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseTimer: 0,
    /** The team that scored the last goal, for the banner and the crowd. */
    lastScorer: null,
    /** The team that kicks off next. */
    nextKickoff: 0,
    /** A short-lived message for the HUD ("GOAL!", "FULL TIME"). */
    events: [],
  };
  match.controlled = match.squads[0][3];
  return match;
}

/** Start a fresh match: kickoff, clock reset, score cleared. */
export function resetMatch(match) {
  match.squads = createSquads(0);
  match.ball = createBall();
  match.controlled = match.squads[0][3];
  match.score = [0, 0];
  match.clock = MATCH_SECONDS;
  match.phase = PHASE_KICKOFF;
  match.phaseTimer = 0;
  match.lastScorer = null;
  match.nextKickoff = 0;
  match.events = [];
}

/** The clock as a "MM:SS" string, counting down from 02:00. */
export function clockText(match) {
  const seconds = Math.max(0, Math.ceil(match.clock));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** The result line for the full-time screen: who won, or a draw. */
export function resultText(match) {
  const [home, away] = match.score;
  if (home > away) return `${TEAMS[0].name} WIN ${home} – ${away}!`;
  if (away > home) return `${TEAMS[1].name} WIN ${away} – ${home}!`;
  return `DRAW ${home} – ${away}`;
}

/** The player nearest the ball on the home team, for switching control after a pass. */
function homePlayerNearestBall(match) {
  return nearestTeammateToBall(match.squads[0], match.ball, match.controlled);
}

/** Give the ball to a player: it rides at his feet from now on. */
function giveBall(match, player) {
  match.ball.owner = player;
  match.ball.lastTouch = player.team;
}

/** A goal: score it, celebrate, and line up the conceding team's kickoff. */
function onGoal(match, side) {
  const scoringTeam = side === 'left-goal' ? 1 : 0;
  match.score[scoringTeam] += 1;
  match.lastScorer = scoringTeam;
  match.nextKickoff = 1 - scoringTeam;
  match.phase = PHASE_GOAL;
  match.phaseTimer = GOAL_CELEBRATION_SECONDS;
  match.events.push({ kind: 'goal', team: scoringTeam, at: match.clock });
}

/** Kick off: squads to their formation, ball on the spot, play resumes. */
function kickoff(match) {
  resetSquads(match.squads, match.nextKickoff);
  placeBallAtCentre(match.ball);
  giveBall(match, match.squads[match.nextKickoff][3]);
  match.controlled = match.nextKickoff === 0 ? match.squads[0][3] : match.controlled;
  match.phase = PHASE_PLAY;
  match.phaseTimer = 0;
}

/**
 * One fixed step of the match. `control` carries the human's input for this step:
 * { move: {x, y}, sprint, pass, shoot, switch }. Returns events for the frame:
 * 'goal', 'fulltime', 'kick' or 'steal', so the renderer and the sound can react.
 */
export function stepMatch(match, control) {
  const events = [];
  if (match.phase === PHASE_FULLTIME) return events;

  if (match.phase === PHASE_KICKOFF) {
    match.phaseTimer -= STEP;
    if (match.phaseTimer <= 0) kickoff(match);
    return events;
  }

  if (match.phase === PHASE_GOAL) {
    match.phaseTimer -= STEP;
    // The ball rests in the net while the crowd celebrates.
    if (match.phaseTimer <= 0) {
      if (match.clock <= 0) {
        match.phase = PHASE_FULLTIME;
        events.push('fulltime');
      } else {
        kickoff(match);
        events.push('kickoff');
      }
    }
    return events;
  }

  // PHASE_PLAY: the clock runs, the players move, the ball moves.
  match.clock -= STEP;
  if (match.clock <= 0) {
    match.clock = 0;
    match.phase = PHASE_FULLTIME;
    events.push('fulltime');
    return events;
  }

  const ball = match.ball;
  const controlled = match.controlled;
  // In attract mode (the title screen behind the menu) the brain drives everyone,
  // so the pitch looks alive before the first kickoff. The controlled player is
  // stepped here, never twice: the brain's loop below skips him in both modes.
  if (control.attract) {
    stepAiPlayer(controlled, match.squads, ball, null);
    if (ball.owner === controlled && carrierKick(match, controlled)) events.push('kick');
  } else {
    // The human's player.
    if (control.switch) {
      const nearest = homePlayerNearestBall(match);
      if (nearest) match.controlled = nearest;
    }
    moveControlledPlayer(controlled, control.move, control.sprint);

    // The human's pass and shot.
    if (ball.owner === controlled) {
      if (control.pass) {
        const mate = bestPassTarget(controlled, match.squads[0]);
        if (mate) {
          passBall(ball, controlled, mate);
          match.controlled = mate;
          events.push('kick');
        }
      } else if (control.shoot) {
        shootBall(ball, controlled, match.random);
        events.push('kick');
      }
    }
  }

  // Every other player runs his brain.
  for (const squad of match.squads) {
    for (const player of squad) {
      if (player === controlled) continue;
      stepAiPlayer(player, match.squads, ball, controlled);
      // An AI carrier decides to pass or shoot.
      if (ball.owner === player && carrierKick(match, player)) events.push('kick');
    }
  }

  // Nobody stands inside anybody else: separate the players before the ball is judged.
  separatePlayers(match.squads);

  // A loose ball is taken by the nearest player who reaches it — unless a keeper gets
  // a glove to a fast shot first and parries it away.
  if (ball.owner === null) {
    if (tryKeeperSave(match)) {
      events.push('save');
    } else {
      const taker = nearestPlayerToBall(match.squads, ball);
      if (taker) {
        giveBall(match, taker);
        if (taker.team === 0) match.controlled = taker;
        events.push('take');
      }
    }
  } else {
    // The carrier dribbles; a carried ball that crosses the goal line inside the mouth
    // is a goal, exactly as a shot crossing it is.
    carryBall(ball, ball.owner);
    const carriedGoal =
      ball.x <= PITCH.left && insideGoalMouth('left', ball.y)
        ? 'left-goal'
        : ball.x >= PITCH.right && insideGoalMouth('right', ball.y)
          ? 'right-goal'
          : null;
    if (carriedGoal) {
      // A keeper standing on the ball as it nears the line smothers the dribble-in:
      // you cannot walk the ball past a keeper who is on top of it. Shoot, instead.
      const keeper = match.squads[1 - ball.owner.team][0];
      const keeperDistance = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
      if (keeperDistance < 40) {
        giveBall(match, keeper);
        events.push('save');
        return events;
      }
      onGoal(match, carriedGoal);
      events.push('goal');
      return events;
    }
    // An opponent may steal it from the carrier, human or AI alike.
    const thief = trySteal(ball.owner, match.squads, match.random);
    if (thief) {
      giveBall(match, thief);
      if (thief.team === 0) match.controlled = thief;
      events.push('steal');
    }
  }

  // The loose ball rolls, bounces and may cross a goal line.
  const goal = stepBall(ball);
  if (goal === 'left-goal' || goal === 'right-goal') {
    onGoal(match, goal);
    events.push('goal');
  }
  return events;
}

/** The carrier's kick, taken by the brain: shoot, pass, or hold the ball. Returns
 * true when the ball was kicked, so the caller can announce it. */
function carrierKick(match, player) {
  const decision = aiCarrierDecision(player, match.squads, match.ball, match.random);
  if (decision === 'shoot') {
    shootBall(match.ball, player, match.random);
    return true;
  }
  if (decision === 'pass') {
    const mate = bestPassTarget(player, match.squads[player.team]);
    if (mate) {
      passBall(match.ball, player, mate);
      return true;
    }
  }
  return false;
}

/** A keeper's save: a fast shot that reaches his gloves is parried back up the pitch
 * instead of crossing the line. Returns true when a save was made. */
function tryKeeperSave(match) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 380) return false;
  for (const squad of match.squads) {
    const keeper = squad[0];
    const distance = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    if (distance < PLAYER.radius + 21) {
      ball.vx = -ball.vx * 0.3;
      ball.vy = (match.random.next() - 0.5) * 420;
      ball.vz = 140;
      ball.lastTouch = keeper.team;
      return true;
    }
  }
  return false;
}

/**
 * The player of either squad nearest a loose ball, inside the control radius. A fast
 * ball beats the keeper's hands — he can only gather a ball that has slowed down — and
 * a shot too quick to trap sails past an outfielder too, while a pass can still be
 * received. Saves are handled separately, above.
 */
function nearestPlayerToBall(squads, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  let best = null;
  let bestDistance = Infinity;
  for (const squad of squads) {
    for (const player of squad) {
      if (player.role === 'keeper' && speed > 380) continue;
      if (player.role !== 'keeper' && speed > 650) continue;
      const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (distance < PLAYER.controlRadius + PLAYER.radius && distance < bestDistance) {
        bestDistance = distance;
        best = player;
      }
    }
  }
  return best;
}

/** How excited the crowd is right now, 0 to 1: goals spike it, fast play lifts it. */
export function crowdExcitement(match) {
  if (match.phase === PHASE_GOAL) return 1;
  if (match.phase === PHASE_FULLTIME) return 0.6;
  const speed = Math.hypot(match.ball.vx, match.ball.vy);
  return Math.min(0.7, 0.25 + speed / 1400);
}
