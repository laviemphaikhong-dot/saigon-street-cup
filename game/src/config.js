// Saigon Street Cup — every tuning number, team colour and label in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 120;

/** How long the goal celebration lasts before the conceding team kicks off again. */
export const GOAL_CELEBRATION_SECONDS = 3;

export const PITCH = {
  left: 76,
  top: 104,
  right: 1204,
  bottom: 676,
  /** The goal mouth, centred on each end line. */
  goalTop: 288,
  goalBottom: 432,
  goalDepth: 26,
  lineWidth: 4,
};

export const BALL = {
  radius: 11,
  /** Rolling friction, per second, on a free ball. */
  friction: 0.72,
  /** How fast a ball may travel, in pixels per second. */
  maxSpeed: 980,
  /** Gravity on a rising shot, in pixels per second squared. */
  gravity: 1500,
  /** A shot's rise: how much upward velocity a full-power shot gets. */
  shotRise: 300,
  /** How much of the ball's speed survives a bounce off the pitch surround. */
  wallBounce: 0.55,
  /** How much of the ball's speed survives a bounce off the ground after a rise. */
  groundBounce: 0.45,
};

export const PLAYER = {
  radius: 17,
  /** Jogging speed, pixels per second. */
  jogSpeed: 235,
  /** Sprinting speed; sprinting drains stamina. */
  sprintSpeed: 330,
  /** Stamina drained per second of sprinting, and recovered per second of jogging. */
  staminaDrain: 26,
  staminaRecover: 15,
  /** A player below this stamina jogs no faster than a tired shuffle. */
  exhaustedBelow: 12,
  exhaustedSpeed: 165,
  /** How close a player must be to take a loose ball. */
  controlRadius: 22,
  /** How close an opponent must be to steal the ball from its carrier. */
  stealRadius: 26,
  /** Seconds between steal attempts by the same defender. */
  stealCooldown: 0.7,
  /** Pass and shot power, in pixels per second. */
  passSpeed: 560,
  shotSpeed: 820,
  /** A shot from inside this distance of the goal is on target often enough to score. */
  shootingRange: 340,
};

export const TEAMS = [
  {
    id: 0,
    name: 'SAIGON REDS',
    short: 'SGN',
    shirt: '#e5383b',
    shirtDark: '#a4161a',
    shorts: '#ffffff',
    socks: '#e5383b',
    number: '#ffffff',
    attacksRight: true,
    home: 'Sài Gòn',
  },
  {
    id: 1,
    name: 'CHOLON BLUES',
    short: 'CHO',
    shirt: '#2a6fdb',
    shirtDark: '#18407e',
    shorts: '#ffd60a',
    socks: '#2a6fdb',
    number: '#ffffff',
    attacksRight: false,
    home: 'Chợ Lớn',
  },
];

/** The goalkeeper wears yellow on both sides so the judge can spot him at a glance. */
export const KEEPER_SHIRT = '#ffd60a';
export const KEEPER_NUMBER = '#1a1a1a';

/** Five a side: one keeper, two defenders, two forwards. */
export const ROLES = ['keeper', 'defender', 'defender', 'forward', 'forward'];

export const PALETTE = {
  backdrop: '#0d1f14',
  hud: '#101820',
  hudLine: '#2c3e50',
  grassLight: '#3da33d',
  grassDark: '#359636',
  line: 'rgba(255, 255, 255, 0.92)',
  lineSoft: 'rgba(255, 255, 255, 0.55)',
  net: 'rgba(255, 255, 255, 0.75)',
  text: '#f4f6f0',
  muted: '#9fb3a8',
  gold: '#ffd60a',
  ball: '#f8f9fa',
  ballMark: '#1a1a1a',
  shadow: 'rgba(0, 0, 0, 0.30)',
  banner: 'rgba(10, 20, 14, 0.82)',
  controlRing: '#ffffff',
  staminaFull: '#7ee081',
  staminaLow: '#ffb703',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (your biggest win) is kept between visits, this browser only. */
export const BEST_KEY = 'saigon-street-cup.best';
