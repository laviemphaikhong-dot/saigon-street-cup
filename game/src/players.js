// The players: two squads of five, their stamina, and how they move. The human steers
// one player at a time; every other player is driven by a simple brain — chase the ball,
// press its carrier, support the attack, or hold the formation — and sprinting costs
// stamina, so a tired player jogs slower until he recovers.

import { PLAYER, ROLES, STEP, TEAMS } from './config.js';
import { attackGoalCentre, clampToPitch, distanceToAttackGoal, formationHome, kickoffFormation } from './pitch.js';

function makePlayer(teamId, roleIndex, x, y) {
  return {
    team: teamId,
    role: ROLES[roleIndex],
    number: roleIndex + 1,
    x,
    y,
    vx: 0,
    vy: 0,
    /** The way the player faces, for the dribble and the kit's stripe. */
    facingX: teamId === 0 ? 1 : -1,
    facingY: 0,
    stamina: 100,
    /** Seconds until this player may try to steal again. */
    stealTimer: 0,
    /** The player this one is marking, when pressing. */
    mark: null,
  };
}

/** Two fresh squads in kickoff formation; `kickingTeam` takes the ball at the centre. */
export function createSquads(kickingTeam) {
  const spots = kickoffFormation(kickingTeam);
  return TEAMS.map((team, teamId) =>
    spots[teamId].map((spot, roleIndex) => makePlayer(teamId, roleIndex, spot.x, spot.y)),
  );
}

/** Send both squads back to kickoff formation; the conceding team kicks off. */
export function resetSquads(squads, kickingTeam) {
  const spots = kickoffFormation(kickingTeam);
  squads.forEach((squad, teamId) => {
    squad.forEach((player, roleIndex) => {
      player.x = spots[teamId][roleIndex].x;
      player.y = spots[teamId][roleIndex].y;
      player.vx = 0;
      player.vy = 0;
      player.facingX = teamId === 0 ? 1 : -1;
      player.facingY = 0;
      player.stamina = Math.min(100, player.stamina + 25);
      player.stealTimer = 0;
      player.mark = null;
    });
  });
}

/** How fast a player runs right now: sprinting is quick but drains stamina; tired is slow. */
export function playerSpeed(player, sprinting) {
  if (player.stamina <= PLAYER.exhaustedBelow) return PLAYER.exhaustedSpeed;
  return sprinting && player.stamina > 0 ? PLAYER.sprintSpeed : PLAYER.jogSpeed;
}

/** Steer a player toward (tx, ty) at the given speed, one fixed step. */
export function steerPlayer(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(distance, speed * STEP);
  player.vx = (dx / distance) * speed;
  player.vy = (dy / distance) * speed;
  player.x += player.vx * STEP;
  player.y += player.vy * STEP;
  player.facingX = dx / distance;
  player.facingY = dy / distance;
  const clamped = clampToPitch(player.x, player.y, PLAYER.radius);
  player.x = clamped.x;
  player.y = clamped.y;
}

/** Move the human-controlled player by the input vector, draining stamina on a sprint. */
export function moveControlledPlayer(player, vector, sprinting) {
  const wantsSprint = sprinting && player.stamina > 0;
  const speed = playerSpeed(player, wantsSprint);
  player.vx = vector.x * speed;
  player.vy = vector.y * speed;
  if (vector.x !== 0 || vector.y !== 0) {
    player.facingX = vector.x;
    player.facingY = vector.y;
  }
  player.x += player.vx * STEP;
  player.y += player.vy * STEP;
  const clamped = clampToPitch(player.x, player.y, PLAYER.radius);
  player.x = clamped.x;
  player.y = clamped.y;
  if (wantsSprint && (vector.x !== 0 || vector.y !== 0)) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * STEP);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRecover * STEP);
  }
}

/**
 * The simple brain every AI player runs: the keeper guards his line, the nearest two
 * outfielders press the ball, the rest hold their formation lane and support the attack.
 */
export function aiPlayerTarget(player, squads, ball, controlled) {
  const team = squads[player.team];
  const ballOwner = ball.owner;
  const myTeamHasBall = ballOwner !== null && ballOwner.team === player.team;

  if (player.role === 'keeper') {
    // Guard the line, shadowing the ball's height on the pitch — and dive for a shot:
    // when a loose ball flies at his goal, he races to where it will cross the line.
    // He holds his line against a dribbler: coming out to meet one leaves the goal
    // open, so the smother at the line (in match.js) is his answer to a walk-in.
    const goalX = player.team === 0 ? 104 : 1176;
    if (ball.owner === null) {
      const speed = Math.hypot(ball.vx, ball.vy);
      const towardsGoal = player.team === 0 ? ball.vx < 0 : ball.vx > 0;
      if (speed > 300 && towardsGoal) {
        const timeToLine = Math.abs((goalX - ball.x) / ball.vx);
        const crossY = ball.y + ball.vy * timeToLine;
        return { x: goalX, y: Math.min(428, Math.max(292, crossY)), speed: 420 };
      }
    }
    const lineY = Math.min(420, Math.max(300, ball.y));
    return { x: goalX, y: lineY, speed: PLAYER.jogSpeed * 0.9 };
  }

  if (ballOwner === null) {
    // A loose ball: the closest outfielder chases it, the rest take their lanes.
    const closest = nearestOutfielder(team, ball.x, ball.y, controlled);
    if (closest === player) return { x: ball.x, y: ball.y, speed: PLAYER.sprintSpeed };
    return laneTarget(player, ball);
  }

  if (myTeamHasBall) {
    if (ballOwner === player) {
      // Dribble at the goal; shoot when close enough to threaten it.
      const goal = attackGoalCentre(player.team);
      return { x: goal.x, y: goal.y, speed: PLAYER.jogSpeed };
    }
    // Support: push up into space ahead of the ball, in the player's lane.
    const goal = attackGoalCentre(player.team);
    const home = formationHome(player.team, player.number - 1, ball.x);
    const push = 0.35;
    return {
      x: home.x + (goal.x - home.x) * push,
      y: home.y + (goal.y - home.y) * push * 0.4,
      speed: PLAYER.jogSpeed,
    };
  }

  // Defending: the two nearest outfielders press the carrier, the rest fall back.
  const pressers = nearestOutfielders(team, ballOwner.x, ballOwner.y, 2, controlled);
  if (pressers.includes(player)) {
    return { x: ballOwner.x, y: ballOwner.y, speed: PLAYER.sprintSpeed };
  }
  return laneTarget(player, ball);
}

/** Where a player stands when holding his lane: formation home, shifted toward the ball. */
function laneTarget(player, ball) {
  const home = formationHome(player.team, player.number - 1, ball.x);
  const goal = attackGoalCentre(1 - player.team);
  const shift = 0.18;
  return {
    x: home.x + (ball.x - home.x) * shift,
    y: home.y + (ball.y - home.y) * shift,
    speed: PLAYER.jogSpeed,
  };
}

/** The nearest outfielder of a squad to a point, skipping the human-controlled player. */
function nearestOutfielder(squad, x, y, controlled) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of squad) {
    if (player.role === 'keeper' || player === controlled) continue;
    const distance = Math.hypot(player.x - x, player.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

/** The `count` nearest outfielders of a squad to a point, skipping the controlled player. */
function nearestOutfielders(squad, x, y, count, controlled) {
  return squad
    .filter((player) => player.role !== 'keeper' && player !== controlled)
    .map((player) => ({ player, distance: Math.hypot(player.x - x, player.y - y) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map((entry) => entry.player);
}

/**
 * Run one AI step for a player: pick a target, run at it, and recover stamina when jogging.
 * Returns the target, so the shot autopilot can read the brain's intent.
 */
export function stepAiPlayer(player, squads, ball, controlled) {
  const target = aiPlayerTarget(player, squads, ball, controlled);
  steerPlayer(player, target.x, target.y, target.speed);
  player.stamina = Math.min(100, player.stamina + PLAYER.staminaRecover * STEP);
  if (player.stealTimer > 0) player.stealTimer -= STEP;
  return target;
}

/**
 * The carrier's decision, taken by the brain when an AI player holds the ball: shoot when
 * in range of the goal, pass when a teammate is open ahead, else keep dribbling.
 * Returns 'shoot', 'pass' or null.
 */
export function aiCarrierDecision(player, squads, ball, random) {
  const distance = distanceToAttackGoal(player.team, player.x, player.y);
  if (distance < PLAYER.shootingRange && random.chance(0.04)) return 'shoot';
  if (random.chance(0.02)) {
    const mate = bestPassTarget(player, squads[player.team]);
    if (mate) return 'pass';
  }
  return null;
}

/** The teammate best placed to receive a pass: ahead of the carrier, in space. */
export function bestPassTarget(carrier, squad) {
  const goal = attackGoalCentre(carrier.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of squad) {
    if (mate === carrier) continue;
    const forward = (mate.x - carrier.x) * (goal.x - carrier.x) + (mate.y - carrier.y) * (goal.y - carrier.y);
    if (forward <= 0) continue;
    const distance = Math.hypot(mate.x - carrier.x, mate.y - carrier.y);
    if (distance < 60 || distance > 520) continue;
    const score = forward / (distance + 40);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Try to steal: an opponent close to the carrier, off cooldown, takes the ball with a
 * chance each step. Returns the thief, or null.
 */
export function trySteal(carrier, squads, random) {
  const opponents = squads[1 - carrier.team];
  for (const opponent of opponents) {
    if (opponent.stealTimer > 0) continue;
    const distance = Math.hypot(opponent.x - carrier.x, opponent.y - carrier.y);
    if (distance < PLAYER.stealRadius + PLAYER.radius) {
      opponent.stealTimer = PLAYER.stealCooldown;
      if (random.chance(0.35)) return opponent;
    }
  }
  return null;
}

/** Push overlapping outfield players apart so two of them never stand on the same spot —
 * a presser reaching the carrier stops beside him instead of inside him. Keepers are
 * left out: a keeper on top of the carrier is a tackle in progress, not a pile-up. */
export function separatePlayers(squads) {
  const all = [...squads[0], ...squads[1]];
  const min = PLAYER.radius + 7;
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      const a = all[i];
      const b = all[j];
      if (a.role === 'keeper' || b.role === 'keeper') continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= min) continue;
      if (distance > 0.01) {
        const push = (min - distance) / 2;
        const nx = dx / distance;
        const ny = dy / distance;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      } else {
        // Exactly on top of each other: nudge them apart sideways.
        a.x -= 2;
        b.x += 2;
      }
      const clampedA = clampToPitch(a.x, a.y, PLAYER.radius);
      a.x = clampedA.x;
      a.y = clampedA.y;
      const clampedB = clampToPitch(b.x, b.y, PLAYER.radius);
      b.x = clampedB.x;
      b.y = clampedB.y;
    }
  }
}

/** The teammate nearest the ball, who takes control when the human switches or passes. */
export function nearestTeammateToBall(squad, ball, except) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of squad) {
    if (player === except || player.role === 'keeper') continue;
    const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}
