const canvas = document.getElementById('c');
const x = canvas.getContext('2d');

// Keeps scaled-up artwork sharp instead of blurry
x.imageSmoothingEnabled = false;

const R = (c, a, b, w, h) => {
  x.fillStyle = c;
  x.fillRect(
    Math.round(a),
    Math.round(b),
    w,
    h
  );
};

function T(s, y, c = '#fff', n = 8) {
  x.font = n + 'px "Press Start 2P", monospace';
  x.textAlign = 'center';

  x.fillStyle = '#000';
  x.fillText(s, 81, y + 1);

  x.fillStyle = c;
  x.fillText(s, 80, y);
}

// --------------------------------
// SPRITE LOADING
// --------------------------------

const ART = {
  pin: new Image(),
  thrower: new Image(),
  ball: new Image()
};

ART.pin.src = 'assets/bowling_pin_right.png';
ART.thrower.src = 'assets/bowler.png';
ART.ball.src = 'assets/bowling_ball.png';

function drawArt(img, px, py, w, h) {
  if (img.complete && img.naturalWidth > 0) {
    x.drawImage(img, px, py, w, h);
  }
}

// --------------------------------
// BALL TINTING
// Makes a recolored copy of the yellow ball image
// for each color, once, then reuses it.
// --------------------------------

const tintCache = {};

function tintedBall(color) {
  if (tintCache[color]) return tintCache[color];

  const img = ART.ball;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');

  // 1. Draw the yellow ball
  g.drawImage(img, 0, 0);

  // 2. Swap the hue, keep the shading
  g.globalCompositeOperation = 'color';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);

  // 3. Deepen the color a bit
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = .5;
  g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1;

  // 4. Cut off anything outside the ball's shape
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0);

  tintCache[color] = c;
  return c;
}

// --------------------------------
// GAME SETTINGS
// --------------------------------

const TYPES = {
  red: {
    r: 7,
    v: 72,
    c: '#e8243c',
    name: 'Red ball'
  },

  bounce: {
    r: 6,
    v: 80,
    c: '#ffd23f',
    name: 'Bumper ball'
  },

  grow: {
    r: 4,
    v: 62,
    c: '#2fae4e',
    name: 'Growing ball'
  },

  mini: {
    r: 4,
    v: 115,
    c: '#ff5fa2',
    name: 'Speedster'
  },

  giant: {
    r: 13,
    v: 46,
    c: '#3a3a46',
    name: 'Big Bertha'
  },

  hook: {
    r: 7,
    v: 66,
    c: '#2f66e0',
    name: 'Hook shot'
  },

  split: {
    r: 9,
    v: 55,
    c: '#9b4dff',
    name: 'Splitter'
  }
};

const ORDER = [
  'red',
  'bounce',
  'grow',
  'mini',
  'hook',
  'split',
  'giant'
];

// --------------------------------
// GAME VARIABLES
// --------------------------------

let state = 'title';

let px;
let balls;
let score;
let lives;
let next;
let wind;
let hurt;
let level;
let note;
let noteT;

let throwerX = 80;
let nextType = 'red'; // the ball the thrower is holding

let best = 0;

try {
  best = +localStorage.getItem('pinBest') || 0;
} catch (e) {}

const held = {};

// --------------------------------
// GAME RESET
// --------------------------------

function reset() {
  px = 80;

  balls = [];

  score = 0;
  lives = 3;

  next = 1;

  wind = null;
  hurt = 0;

  throwerX = 80;
  nextType = 'red';

  level = 1;

  note = TYPES.red.name;
  noteT = 2;

  state = 'play';
}

// --------------------------------
// BALL CREATION
// --------------------------------

function ball(type, bx, by, vx) {
  const t = TYPES[type];

  return {
    type,

    x: bx,
    y: by,

    vx,
    vy: t.v * (
      1 + Math.min(score, 150) * .004
    ),

    r: t.r,
    c: t.c,

    a: 0
  };
}

// --------------------------------
// GAME UPDATE
// --------------------------------

function update(d) {
  score += d;

  hurt -= d;
  noteT -= d;

  const lv = Math.min(
    ORDER.length,
    1 + Math.floor(score / 15)
  );

  if (lv > level) {
    level = lv;

    note = TYPES[ORDER[lv - 1]].name;
    noteT = 2;
  }

  // Player movement
  px = Math.max(
    29,
    Math.min(
      131,
      px + (
        (held.r ? 1 : 0) -
        (held.l ? 1 : 0)
      ) * 90 * d
    )
  );

  // Spawn timer
  next -= d;

  if (next <= 0 && !wind) {
    wind = {
      type: nextType,
      t: .3,
      x: 30 + Math.random() * 100
    };
  }

  // Spawn incoming ball
  if (wind && (wind.t -= d) <= 0) {
    let vx = 0;

    if (wind.type === 'bounce') {
      vx = Math.random() < .5 ? -65 : 65;
    } else if (wind.type !== 'hook') {
      vx = (
        (px - wind.x) /
        (170 / TYPES[wind.type].v)
      ) * .6;
    }

    balls.push(
      ball(
        wind.type,
        wind.x,
        48,
        vx
      )
    );

    next = Math.max(
      .2,
      .5 - level * .05
    );

    // Remember where the thrower stood
    throwerX = wind.x;

    // Pick the ball he will hold (and throw) next
    nextType = ORDER[Math.random() * level | 0];

    wind = null;
  }

  // Update balls
  for (const b of balls) {
    b.a += d;

    if (b.type === 'grow') {
      b.r = Math.max(
        4,
        Math.min(
          14,
          4 + (b.y - 48) * .06
        )
      );
    }

    if (b.type === 'hook') {
      b.vx += (
        px > b.x ? 1 : -1
      ) * 55 * d;
    }

    b.x += b.vx * d;
    b.y += b.vy * d;

    const lo = 24 + b.r;
    const hi = 136 - b.r;

    if (b.x < lo || b.x > hi) {
      b.x = Math.max(
        lo,
        Math.min(hi, b.x)
      );

      b.vx *= -1;
    }

    // Split ball
    if (
      b.type === 'split' &&
      b.y > 125
    ) {
      b.dead = true;

      for (const s of [-40, 40]) {
        const n = ball(
          'mini',
          b.x,
          b.y,
          s
        );

        n.vy = 75;
        n.c = b.c;

        balls.push(n);
      }
    }

    // Collision detection
    const dx =
      b.x - Math.max(
        px - 6,
        Math.min(px + 6, b.x)
      );

    const dy =
      b.y - Math.max(
        212,
        Math.min(223, b.y)
      );

    if (
      !b.dead &&
      hurt <= 0 &&
      dx * dx + dy * dy < b.r * b.r
    ) {
      b.dead = true;

      lives--;
      hurt = 1.5;

      if (!lives) {
        state = 'over';

        best = Math.max(
          best,
          Math.floor(score)
        );

        try {
          localStorage.setItem(
            'pinBest',
            best
          );
        } catch (e) {}
      }
    }
  }

  balls = balls.filter(
    b => !b.dead && b.y < 250
  );
}

// --------------------------------
// PIXEL ART BALL (fallback while image loads)
// --------------------------------

function orb(c, cx, cy, r, a) {
  r = Math.max(2, Math.round(r));

  cx = Math.round(cx);
  cy = Math.round(cy);

  for (let j = -r; j <= r; j++) {
    for (let i = -r; i <= r; i++) {
      const q = i * i + j * j;

      if (q > r * r + r * .8) continue;

      R(c, cx + i, cy + j, 1, 1);

      if (
        r > 4 &&
        q > (r - 1.2) * (r - 1.2)
      ) {
        R('#14122a', cx + i, cy + j, 1, 1);
      }

      if (r <= 4) {
        continue;
      }

      if (
        (i + r * .3) ** 2 +
        (j + r * .3) ** 2 > r * r
      ) {
        R('#0006', cx + i, cy + j, 1, 1);
      } else if (
        (i + r * .4) ** 2 +
        (j + r * .4) ** 2 < r * r * .08
      ) {
        R('#fff9', cx + i, cy + j, 1, 1);
      }
    }
  }

  for (let k = 0; r > 4 && k < 3; k++) {
    R(
      '#8a4dd0',
      cx + Math.cos(a + k * .9) * r * .45,
      cy + Math.sin(a + k * .9) * r * .45,
      r > 9 ? 2 : 1,
      r > 9 ? 2 : 1
    );
  }
}

// --------------------------------
// PERSPECTIVE
// --------------------------------

const P = (wx, wy) => {
  const s = 45 / (
    45 + Math.max(-20, 217 - wy)
  );

  return {
    s,

    x: 80 + (wx - 80) * 1.15 * s,

    y: 40 + 177 * s
  };
};

// --------------------------------
// SHADOWS
// --------------------------------

function shadow(cx, cy, w) {
  const h = Math.max(
    1,
    Math.round(w * .35)
  );

  for (let j = -h; j <= h; j++) {
    const n = Math.round(
      w * Math.sqrt(
        1 - (j / (h + .5)) ** 2
      )
    );

    R(
      '#0005',
      cx - n,
      cy + j,
      n * 2,
      1
    );
  }
}

// --------------------------------
// BALL DRAWING
// --------------------------------

function ball3d(b) {
  const p = P(b.x, b.y);

  const r = b.r * 1.3 * p.s;

  const hop =
    Math.abs(Math.sin(b.a * 5)) *
    (b.type === 'bounce' ? 30 : 12) *
    p.s;

  shadow(
    p.x,
    p.y,
    r * .9
  );

  if (ART.ball.complete && ART.ball.naturalWidth > 0) {
    // Bowling ball artwork, tinted to this ball's color
    x.drawImage(
      tintedBall(b.c),
      p.x - r * 1.15,
      p.y - r * 1.15 - hop,
      r * 2.3,
      r * 2.3
    );
  } else {
    // Fallback if the image is still loading
    orb(
      b.c,
      p.x,
      p.y - hop,
      r,
      b.a * 9
    );
  }
}

// --------------------------------
// ARCADE ENVIRONMENT
// --------------------------------

function lanes() {
  R('#202438', 0, 0, 160, 240);

  // Background lights
  for (let i = 0; i < 8; i++) {
    R('#343d55', i * 22 + 3, 56, 14, 10);
    R('#d1a653', i * 22 + 6, 59, 8, 3);
    R('#f5d58b', i * 22 + 8, 59, 2, 2);
  }

  // Side rails
  R('#141725', 0, 65, 17, 175);
  R('#141725', 143, 65, 17, 175);

  R('#596075', 14, 65, 3, 175);
  R('#596075', 143, 65, 3, 175);

  R('#a2a0a0', 16, 65, 1, 175);
  R('#a2a0a0', 143, 65, 1, 175);

  // Perspective lanes
  for (let y = 70; y < 240; y++) {
    const s = (y - 40) / 177;

    const w = 64.4 * s;
    const g = 13 * s;

    const gap = 2 * (w + g) + 14 * s;

    R('#35394c', 17, y, 126, 1);

    for (let n = -3; n <= 3; n++) {
      const c = 80 + n * gap;

      R(
        '#171a29',
        c - w - g,
        y,
        Math.ceil(2 * (w + g)),
        1
      );

      R(
        '#92939d',
        c - w - g * .6,
        y,
        Math.ceil(2 * w + g * 1.2),
        1
      );

      R(
        '#a77d3e',
        c - w,
        y,
        Math.ceil(2 * w),
        1
      );

      R(
        '#d5a94e',
        c - w,
        y,
        Math.ceil(2 * w),
        1
      );

      for (let k = -3; k <= 3; k++) {
        R(
          '#f0cd75',
          c + k * w / 4,
          y,
          1,
          1
        );
      }
    }

    // Side lights
    if (y % 18 === 0) {
      R('#d2a95b', 5, y, 4, 2);
      R('#d2a95b', 151, y, 4, 2);
    }
  }

  // Bottom frame
  R('#171a29', 0, 232, 160, 8);
  R('#747184', 0, 232, 160, 2);
  R('#d3aa60', 20, 236, 120, 1);

  // Metal bolts
  for (const bx of [7, 153]) {
    R('#a6a6a9', bx, 72, 2, 2);
    R('#44485b', bx, 73, 1, 1);

    R('#a6a6a9', bx, 220, 2, 2);
  }
}

// --------------------------------
// MAIN DRAW FUNCTION
// --------------------------------

function draw() {
  lanes();

  // Thrower: always visible at the far end,
  // holding the NEXT ball he will throw.
  const m = P(
    wind ? wind.x : throwerX,
    48
  );

  const th = 44;                 // drawn height
  const k = th / 247;            // scale from the 147x247 image
  const tw = 147 * k;
  const tx = m.x - tw / 2;
  const ty = m.y + 5 - th - (wind ? 2 : 0);   // hops up a bit during wind-up

  drawArt(ART.thrower, tx, ty, tw, th);

  // Ball in his hand (hand is at about 35,168 in the image)
  const hr = 23 * k;
  const hx = tx + 35 * k;
  const hy = ty + 168 * k;
  const held_c = TYPES[nextType].c;

  if (ART.ball.complete && ART.ball.naturalWidth > 0) {
    x.drawImage(
      tintedBall(held_c),
      hx - hr,
      hy - hr,
      hr * 2,
      hr * 2
    );
  } else {
    orb(held_c, hx, hy, hr, 0);
  }

  if (state !== 'title') {
    const me = P(px, 217);

    // Balls behind player
    const behind = balls
      .filter(b => b.y <= 220)
      .sort((a, b) => a.y - b.y);

    behind.forEach(ball3d);

    // Player shadow and bowling pin
    if (
      hurt <= 0 ||
      Math.floor(hurt * 10) % 2
    ) {
      shadow(me.x, me.y + 3, 10);

      drawArt(
        ART.pin,
        me.x - 12,
        me.y - 30,
        24,
        38
      );
    }

    // Balls in front
    balls
      .filter(b => b.y > 220)
      .forEach(ball3d);

    // HUD
    R('#111525', 19, 3, 122, 29);

    R('#77748b', 19, 3, 122, 1);
    R('#77748b', 19, 31, 122, 1);

    T('SCORE', 13, '#a9a8bb', 6);

    T(
      String(Math.floor(score)).padStart(5, '0'),
      24,
      '#f5d58b',
      9
    );

    // Lives
    for (let i = 0; i < 3; i++) {
      R(
        i < lives ? '#e94b59' : '#444354',
        116 + i * 7,
        12,
        4,
        7
      );

      R(
        i < lives ? '#ff9b9b' : '#626071',
        117 + i * 7,
        13,
        2,
        2
      );
    }

    T(
      'LEVEL ' + level,
      44,
      '#65d6c7',
      7
    );

    // Level notification (placed lower so it doesn't cover the thrower)
    if (noteT > 0) {
      R('#171a29', 27, 100, 106, 17);

      T('NEW BALL!', 109, '#e8bd65', 7);

      T(note, 120, '#fff1d0', 6);
    }
  }

  // --------------------------------
  // TITLE SCREEN
  // --------------------------------

  if (state === 'title') {
    R('#171a29', 10, 55, 140, 150);

    R('#77748b', 10, 55, 140, 2);
    R('#77748b', 10, 203, 140, 2);

    T('PIN', 91, '#f4eee0', 25);

    T('ESCAPE', 117, '#e8bd65', 15);

    R('#a17c4c', 42, 129, 76, 1);

    // Bowling pin artwork
    drawArt(
      ART.pin,
      65,
      140,
      30,
      48
    );

    T('DODGE THE BALLS', 190, '#c0bed0', 5);

    T('PRESS START', 218, '#65d6c7', 7);

    T('BEST: ' + best, 232, '#e8bd65', 5);
  }

  // --------------------------------
  // PAUSE SCREEN
  // --------------------------------

  if (state === 'pause') {
    R('#090b15', 15, 91, 130, 58);

    R('#77748b', 15, 91, 130, 1);
    R('#77748b', 15, 148, 130, 1);

    T('PAUSED', 116, '#f5d58b', 13);

    T('SPACE TO RESUME', 134, '#c0bed0', 5);
  }

  // --------------------------------
  // GAME OVER SCREEN
  // --------------------------------

  if (state === 'over') {
    R('#090b15', 12, 75, 136, 105);

    R('#e8bd65', 12, 75, 136, 2);
    R('#e8bd65', 12, 178, 136, 2);

    T('GAME OVER', 103, '#ed6575', 12);

    R('#454052', 35, 114, 90, 1);

    T('TIME SURVIVED', 132, '#c0bed0', 5);

    T(
      Math.floor(score) + ' SECONDS',
      146,
      '#fff1d0',
      7
    );

    T(
      'BEST: ' + best,
      164,
      '#e8bd65',
      7
    );
  }
}

// --------------------------------
// START / PAUSE
// --------------------------------

function start() {
  if (state === 'play') {
    state = 'pause';
  } else if (state === 'pause') {
    state = 'play';
  } else {
    reset();
  }
}

const go = document.getElementById('go');

go.onclick = () => {
  start();
  go.blur();
};

// --------------------------------
// KEYBOARD CONTROLS
// --------------------------------

const KEYS = {
  ArrowLeft: 'l',
  a: 'l',
  A: 'l',

  ArrowRight: 'r',
  d: 'r',
  D: 'r'
};

onkeydown = e => {
  if (KEYS[e.key]) {
    held[KEYS[e.key]] = true;
    e.preventDefault();
  }

  if (e.code === 'Space') {
    e.preventDefault();

    if (!e.repeat) {
      start();
    }
  }
};

onkeyup = e => {
  if (KEYS[e.key]) {
    held[KEYS[e.key]] = false;
  }
};

// Pause when browser loses focus
onblur = () => {
  held.l = false;
  held.r = false;

  if (state === 'play') {
    state = 'pause';
  }
};

// --------------------------------
// GAME LOOP
// --------------------------------

let last = 0;

function loop(t) {
  const d = Math.min(
    .05,
    (t - last) / 1000
  );

  last = t;

  if (state === 'play') {
    update(d);
  }

  go.textContent =
    state === 'play'
      ? 'Pause'
      : state === 'pause'
        ? 'Resume'
        : 'Start';

  draw();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);