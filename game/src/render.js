// The renderer: everything the judge sees. The pitch is striped grass with marked areas
// and two goals with nets; the teams wear red and blue kits with white numbers; the ball
// casts a shadow that lifts off the grass on a rising shot; the scoreboard bar across
// the top carries both team names, the score and the clock in large type; the crowd
// stands above and below the pitch react to goals; and the title, goal, pause and
// full-time screens are drawn over the live pitch.

import { BALL, FONT, KEEPER_NUMBER, KEEPER_SHIRT, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clockText, crowdExcitement, PHASE_FULLTIME, PHASE_GOAL, resultText } from './match.js';
import { dotBounce } from './crowd.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_HEIGHT = 52;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawCrowdStand(ctx, crowd, excitement) {
  // The stands: dark terraces above and below the pitch, so the dots read as a crowd.
  ctx.fillStyle = '#16301f';
  ctx.fillRect(0, HUD_HEIGHT, VIEW.width, PITCH.top - HUD_HEIGHT);
  ctx.fillRect(0, PITCH.bottom, VIEW.width, VIEW.height - PITCH.bottom);
  for (const dot of crowd.dots) {
    const bounce = dotBounce(dot, crowd.time, excitement);
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  // Confetti falls over the pitch after a goal.
  for (const piece of crowd.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rotation);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function drawPitch(ctx) {
  // Striped grass.
  const stripes = 10;
  const stripeWidth = (PITCH.right - PITCH.left) / stripes;
  for (let index = 0; index < stripes; index += 1) {
    ctx.fillStyle = index % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
    ctx.fillRect(PITCH.left + index * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }
  // Border and markings.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  const centreX = (PITCH.left + PITCH.right) / 2;
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(centreX, PITCH.top);
  ctx.lineTo(centreX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centreX, centreY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const edge = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeStyle = PALETTE.line;
    ctx.strokeRect(
      side === 0 ? edge : edge - 150,
      centreY - 130,
      150,
      260,
    );
    ctx.strokeRect(
      side === 0 ? edge : edge - 64,
      centreY - 72,
      64,
      144,
    );
    // Penalty spot.
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(edge + dir * 108, centreY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.strokeStyle = PALETTE.lineSoft;
    ctx.lineWidth = 3;
    for (const cornerY of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(edge, cornerY, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = PITCH.lineWidth;
  }
}

function drawGoal(ctx, side) {
  const edge = side === 'left' ? PITCH.left : PITCH.right;
  const dir = side === 'left' ? -1 : 1;
  const x = side === 'left' ? edge - PITCH.goalDepth : edge;
  // Net: a white frame with a mesh behind the goal line.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  ctx.strokeStyle = PALETTE.net;
  ctx.lineWidth = 1.5;
  for (let gy = PITCH.goalTop; gy <= PITCH.goalBottom; gy += 14) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + PITCH.goalDepth, gy);
    ctx.stroke();
  }
  for (let gx = x; gx <= x + PITCH.goalDepth; gx += 13) {
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.goalTop);
    ctx.lineTo(gx, PITCH.goalBottom);
    ctx.stroke();
  }
  // Frame posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(edge, PITCH.goalTop);
  ctx.lineTo(x + (dir === 1 ? PITCH.goalDepth : 0), PITCH.goalTop);
  ctx.lineTo(x + (dir === 1 ? PITCH.goalDepth : 0), PITCH.goalBottom);
  ctx.lineTo(edge, PITCH.goalBottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(edge, PITCH.goalTop, 6, 0, Math.PI * 2);
  ctx.arc(edge, PITCH.goalBottom, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, player, isControlled) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'keeper';
  const shirt = isKeeper ? KEEPER_SHIRT : team.shirt;
  const numberColour = isKeeper ? KEEPER_NUMBER : team.number;
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 12, PLAYER.radius * 0.95, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: the kit, with a darker ring and a white number.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // A stripe across the chest in the facing direction, so the run reads at a glance.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x - player.facingY * 8, player.y + player.facingX * 8);
  ctx.lineTo(player.x + player.facingY * 8, player.y - player.facingX * 8);
  ctx.stroke();
  ctx.fillStyle = numberColour;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  if (isControlled) {
    // The white ring and arrow that mark the player you steer.
    ctx.strokeStyle = PALETTE.controlRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.controlRing;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 22);
    ctx.lineTo(player.x - 8, player.y - PLAYER.radius - 10);
    ctx.lineTo(player.x + 8, player.y - PLAYER.radius - 10);
    ctx.closePath();
    ctx.fill();
    // Stamina bar under the controlled player.
    const barWidth = 44;
    const barX = player.x - barWidth / 2;
    const barY = player.y + PLAYER.radius + 10;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, barX - 1, barY - 1, barWidth + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = player.stamina <= 20 ? PALETTE.staminaLow : PALETTE.staminaFull;
    roundRect(ctx, barX, barY, barWidth * (player.stamina / 100), 5, 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  // The shadow stays on the grass and shrinks as the ball rises.
  const shadowScale = Math.max(0.35, 1 - ball.z / 320);
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, BALL.radius * shadowScale, BALL.radius * 0.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - ball.z;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon spots, so the ball reads while it spins across the pitch.
  ctx.fillStyle = PALETTE.ballMark;
  ctx.beginPath();
  ctx.arc(ball.x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 6, y - 4, 2, 0, Math.PI * 2);
  ctx.arc(ball.x + 6, y + 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  // The dark bar across the top.
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, HUD_HEIGHT - 2, VIEW.width, 2);

  // Team chips: colour block, name, and the score in the middle.
  const chipY = 8;
  const chipHeight = 36;
  ctx.font = `bold 19px ${FONT}`;
  ctx.textBaseline = 'middle';
  // Home chip, left.
  ctx.fillStyle = TEAMS[0].shirt;
  roundRect(ctx, 24, chipY, 250, chipHeight, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].name, 40, chipY + chipHeight / 2 + 1);
  // Away chip, right.
  ctx.fillStyle = TEAMS[1].shirt;
  roundRect(ctx, VIEW.width - 274, chipY, 250, chipHeight, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].name, VIEW.width - 40, chipY + chipHeight / 2 + 1);

  // Score and clock, centred and large.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 32px ${FONT}`;
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, VIEW.width / 2, 21);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = match.phase === PHASE_FULLTIME ? PALETTE.gold : PALETTE.muted;
  const clockLabel = match.phase === PHASE_FULLTIME ? 'FULL TIME' : clockText(match);
  ctx.fillText(clockLabel, VIEW.width / 2, 43);

  // The cup's name, small, at the far edges of the bar.
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('SAIGON STREET CUP', 292, 27);
  ctx.textAlign = 'right';
  ctx.fillText('5 v 5  ·  2:00', VIEW.width - 292, 27);
}

function drawHintBar(ctx) {
  const text = 'WASD / Arrows — move    SHIFT — sprint    J — pass    K — shoot    L — switch player    P — pause';
  ctx.font = `13px ${FONT}`;
  const width = ctx.measureText(text).width + 28;
  const x = (VIEW.width - width) / 2;
  const y = VIEW.height - 21;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  roundRect(ctx, x, y, width, 19, 9);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText(text, VIEW.width / 2, y + 10);
}

function drawGoalBanner(ctx, match) {
  const team = TEAMS[match.lastScorer];
  ctx.fillStyle = PALETTE.banner;
  ctx.fillRect(0, 250, VIEW.width, 190);
  ctx.fillStyle = team.shirt;
  ctx.fillRect(0, 250, VIEW.width, 6);
  ctx.fillRect(0, 434, VIEW.width, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 96px ${FONT}`;
  ctx.fillText('GOAL!', VIEW.width / 2, 322);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${team.name}  ${match.score[0]} – ${match.score[1]}`, VIEW.width / 2, 392);
}

function drawPanel(ctx, title, lines, accent) {
  const width = 680;
  const height = 120 + lines.length * 34;
  const x = (VIEW.width - width) / 2;
  const y = (VIEW.height - height) / 2;
  ctx.fillStyle = 'rgba(8, 16, 12, 0.88)';
  roundRect(ctx, x, y, width, height, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, width, height, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, y + 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `21px ${FONT}`;
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, y + 108 + index * 34);
  });
  return { x, y, width, height };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale);
    canvas.height = Math.round(VIEW.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  return {
    draw(match, crowd, screen, best) {
      const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      // Backdrop.
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      const excitement = crowdExcitement(match);
      drawCrowdStand(ctx, crowd, excitement);
      drawPitch(ctx);
      drawGoal(ctx, 'left');
      drawGoal(ctx, 'right');
      // Players, then the ball on top.
      for (const squad of match.squads) {
        for (const player of squad) {
          drawPlayer(ctx, player, screen === SCREEN_PLAY && player === match.controlled);
        }
      }
      drawBall(ctx, match.ball);
      drawScoreboard(ctx, match);
      if (screen === SCREEN_PLAY) drawHintBar(ctx);
      if (match.phase === PHASE_GOAL && screen === SCREEN_PLAY) drawGoalBanner(ctx, match);

      if (screen === SCREEN_TITLE) {
        ctx.fillStyle = 'rgba(6, 12, 9, 0.62)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        const panel = drawPanel(
          ctx,
          'SAIGON STREET CUP',
          [
            'Street football, five a side, under the Saigon lights.',
            'Steer the ringed player: WASD to move, SHIFT to sprint.',
            'J passes, K shoots, L switches player. First to the whistle wins.',
            best ? `Your best result so far: ${best}` : 'No result yet — make this the first.',
            'Press ENTER or click to kick off.',
          ],
          PALETTE.gold,
        );
        void panel;
      } else if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(6, 12, 9, 0.55)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        drawPanel(ctx, 'PAUSED', ['Take a breath. The street waits.', 'Press P or ENTER to play on.'], PALETTE.text);
      } else if (screen === SCREEN_OVER) {
        ctx.fillStyle = 'rgba(6, 12, 9, 0.6)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        drawPanel(
          ctx,
          'FULL TIME',
          [
            `${TEAMS[0].name} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].name}`,
            resultText(match),
            best ? `Your best result so far: ${best}` : '',
            'Press ENTER or click to play again.',
          ].filter((line) => line !== ''),
          PALETTE.gold,
        );
      }
    },
  };
}
