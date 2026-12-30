/* Virtues: the Garden. A meadow in front of the sky, a tree for every virtue, and the storm that strikes a tree down.
   Everything is drawn on one canvas laid over the sky; all measures are in the points of a 390 x 520 scene and scale with the screen. */
(function (root) {
'use strict';
const W = 390, H = 520, BASE = 394, SUN_X = 187.1, SUN_Y = 332.6;
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// the meadow: a crest lit from behind, grass, a little mist where the trunks stand
function crestY(x, base) { return base + 9 * Math.sin(x / 74 + 1.1) + 4 * Math.sin(x / 23 + 0.4) + 2 * Math.sin(x / 9); }
function groundPath(ctx, w, h, base) {
  ctx.beginPath(); ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 2) ctx.lineTo(x, crestY(x, base));
  ctx.lineTo(w, h); ctx.closePath();
}
function ground(ctx, w, h, base) {
  groundPath(ctx, w, h, base);
  const g = ctx.createLinearGradient(0, base - 14, 0, h);
  g.addColorStop(0, '#16333a'); g.addColorStop(0.14, '#102832'); g.addColorStop(0.5, '#0b1d2c'); g.addColorStop(1, '#081626');
  ctx.fillStyle = g; ctx.fill();
}
function grass(ctx, w, h, base, sunX, seed, front) {
  const R = rng(seed);
  ctx.lineCap = 'round';
  const n = Math.round((front ? 900 : 520) * w / W);
  for (let i = 0; i < n; i++) {
    const x = R() * w, depth = front ? Math.pow(R(), 1.5) : 0, y = front ? base + 7 + depth * (h - base) * 0.95 : crestY(x, base) + 0.5;
    const len = (front ? 4 + 6 * R() : 3 + 6 * R()) * (1 + depth * 1.6), lean = (R() - 0.5) * 0.9, near = Math.exp(-Math.pow((x - sunX) / 150, 2));
    const lit = (front ? 0.25 : 0.55) * (1 - depth) * (0.35 + 0.65 * near) * (0.5 + R());
    ctx.strokeStyle = 'rgba(' + (18 + 200 * lit | 0) + ',' + (46 + 150 * lit | 0) + ',' + (52 + 60 * lit | 0) + ',' + (0.75 - depth * 0.3) + ')';
    ctx.lineWidth = 0.8 + depth * 0.9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * len * 0.3, y - len * 0.6, x + lean * len, y - len); ctx.stroke();
  }
}
function tufts(ctx, w, y0, y1, sunX, seed) {
  const R = rng(seed); ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = R() * w, d = R(), y = y0 + d * (y1 - y0), len = 3 + 5 * R() + d * 3, lean = (R() - 0.5) * 0.9, near = Math.exp(-Math.pow((x - sunX) / 170, 2)), lit = 0.10 + 0.22 * (1 - d) * near * R();
    ctx.strokeStyle = 'rgba(' + (20 + 190 * lit | 0) + ',' + (48 + 140 * lit | 0) + ',' + (56 + 50 * lit | 0) + ',.7)'; ctx.lineWidth = 0.8 + d * 0.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * len * 0.3, y - len * 0.6, x + lean * len, y - len); ctx.stroke();
  }
}

// one tree, drawn apart and then laid on the scene (the light that spills over it must touch nothing else)
const built = {};
let scratch = null;
function tree(ctx, t, sunX, sunY, light, extra) {
  const cv = ctx.canvas;
  if (!scratch || scratch.width !== cv.width || scratch.height !== cv.height) scratch = layer(cv.width, cv.height);
  const x = scratch.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, scratch.width, scratch.height);
  x.setTransform(ctx.getTransform());
  let info = null;
  if (t.day >= 1) {
    const key = t.seed + ':' + t.form, tr = built[key] || (built[key] = root.Tree.build(t.seed, t.form));
    info = root.Tree.draw(x, tr, t.day, Object.assign({ x: t.x, y: t.y, height: t.h, sunX, sunY, light }, t.dead && !(extra && extra.clock != null) ? { clock: 1e3 } : null, extra || null));
  } else {
    // nothing has grown yet: a little turned earth where the seed lies
    x.fillStyle = 'rgba(10,26,34,.9)'; x.beginPath(); x.ellipse(t.x, t.y + 1, 11, 3.6, 0, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(214,180,110,' + 0.75 * light + ')'; x.beginPath(); x.ellipse(t.x, t.y - 0.5, 2.2, 1.5, -0.4, 0, 6.2832); x.fill();
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(scratch, 0, 0); ctx.restore();
  return info;
}

// where the trees stand: one row across the meadow, alternately a step nearer and a step farther, smaller when there are many
function place(n) {
  const h = Math.max(96, Math.min(300, 2 * W / Math.max(1, n))), out = [];
  for (let i = 0; i < n; i++) out.push({ x: n === 1 ? W / 2 : 30 + (W - 60) * (i + 0.5) / n + (i % 2 ? 5 : -5), y: 470 + (i % 2 ? -9 : 7), h });
  return out;
}
function fit(cv, D) {
  const w = cv.clientWidth || W, k = w / W;
  const pw = Math.round(w * D), ph = Math.round(w * H / W * D);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  const ctx = cv.getContext('2d'); ctx.setTransform(k * D, 0, 0, k * D, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  return ctx;
}
const farY = trees => Math.max(BASE + 60, ...trees.map(t => t.y));
function back(ctx, trees) {
  ground(ctx, W, H, BASE);
  grass(ctx, W, H, BASE, SUN_X, 5, false);
  const mist = ctx.createLinearGradient(0, BASE - 6, 0, BASE + 46);
  mist.addColorStop(0, 'rgba(190,210,230,0)'); mist.addColorStop(0.5, 'rgba(190,210,230,.13)'); mist.addColorStop(1, 'rgba(190,210,230,0)');
  ctx.fillStyle = mist; ctx.fillRect(0, BASE - 6, W, 52);
  tufts(ctx, W, BASE + 8, farY(trees) + 4, SUN_X, 21);
}

// the garden at rest
function draw(cv, trees) {
  const ctx = fit(cv, Math.min(3, root.devicePixelRatio || 1));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
  back(ctx, trees);
  for (const t of trees.slice().sort((a, b) => a.y - b.y)) tree(ctx, t, SUN_X, SUN_Y, 1);
  grass(ctx, W, H, farY(trees), SUN_X, 9, true);
}

// The storm, about fourteen seconds: the light drains away, lightning strikes one tree three times down one channel, the crown burns, a snag is left.
// Returns a function that stops it. opt.onStrike is called at the first flash, opt.onDone when it is over (or stopped).
function storm(cv, trees, idx, opt) {
  opt = opt || {};
  const D = Math.min(2, root.devicePixelRatio || 1), ctx = fit(cv, D), tf = ctx.getTransform();
  const mk = paint => { const c = layer(cv.width, cv.height), x = c.getContext('2d'); x.setTransform(tf); paint(x); return c; };
  const far = farY(trees), land = mk(x => back(x, trees)), front = mk(x => grass(x, W, H, far, SUN_X, 9, true));
  const others = trees.filter((t, i) => i !== idx), struck = trees[idx], sorted = trees.slice().sort((a, b) => a.y - b.y);
  let cache = null, cacheKey = '', raf = 0, t0 = 0, done = false, flashed = false;
  const img = c => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore(); };
  function frame(now) {
    if (done) return;
    if (!t0) t0 = now;
    const t = (now - t0) / 1000, since = t - 1.8, pulse = (at, amp, tau) => since >= at ? amp * Math.exp(-(since - at) / tau) : 0;
    const dim = 0.5 * sm(0, 1.7, t) - 0.2 * sm(12.4, 14.2, t);
    let flash = Math.min(0.95, 0.10 * Math.exp(-Math.pow((t - 1.62) / 0.035, 2)) + pulse(0, 0.95, 0.055) + pulse(0.11, 0.7, 0.05) + pulse(0.24, 0.42, 0.07));
    if (flash < 0.012) flash = 0;
    let power = Math.min(1, pulse(0, 1, 0.045) + pulse(0.11, 0.9, 0.04) + pulse(0.24, 0.6, 0.05));
    if (power < 0.05) power = 0;
    if (since >= 0 && !flashed) { flashed = true; if (opt.onStrike) opt.onStrike(); }
    ctx.setTransform(tf); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(3,8,22,' + dim + ')'; ctx.fillRect(0, 0, W, H);                                   // the storm takes the light out of the sky behind
    if (flash) { ctx.fillStyle = 'rgba(196,216,255,' + flash * 0.8 + ')'; ctx.fillRect(0, 0, W, H); }
    img(land);                                                                                             // the land stays dark under the flash
    ctx.save(); groundPath(ctx, W, H, BASE); ctx.clip(); ctx.fillStyle = 'rgba(3,8,22,' + dim * 0.55 + ')'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const light = 1 - 0.75 * dim;
    let hit = null;
    if (flash) { for (const q of sorted) { const info = tree(ctx, q, SUN_X, SUN_Y, light, q === struck ? (since >= 0 ? { clock: since, flash: Math.min(1, flash * 1.05) } : { flash: Math.min(1, flash * 1.05) }) : { flash: flash * 0.9 }); if (q === struck) hit = info && info.hit; } }
    else {
      const key = String(Math.round(light * 50));
      if (key !== cacheKey) { cache = mk(x => { for (const q of others.slice().sort((a, b) => a.y - b.y)) tree(x, q, SUN_X, SUN_Y, light); }); cacheKey = key; }
      img(cache);
      const info = tree(ctx, struck, SUN_X, SUN_Y, light, since >= 0 ? { clock: since } : null); hit = info && info.hit;
    }
    img(front);
    ctx.fillStyle = 'rgba(3,8,22,' + dim * 0.45 + ')'; ctx.fillRect(0, far + 4, W, H);
    if (power && hit) root.Tree.bolt(ctx, hit.x + 78, -14, hit.x, hit.y + 4, 4, power);
    if (t >= 14.2) return stop();
    raf = requestAnimationFrame(frame);
  }
  function stop() { if (done) return; done = true; cancelAnimationFrame(raf); if (opt.onDone) opt.onDone(); }
  raf = requestAnimationFrame(frame);
  return stop;
}

// which tree is under a tap: x, y in the canvas's own CSS pixels
function hit(cv, trees, px, py) {
  const k = (cv.clientWidth || W) / W, x = px / k, y = py / k;
  let best = -1, bd = 1e9;
  trees.forEach((t, i) => { const d = Math.abs(x - t.x); if (y > t.y - t.h - 10 && y < t.y + 24 && d < Math.max(34, t.h * 0.3) && d < bd) { bd = d; best = i; } });
  return best;
}

// a grown tree for the collection: its own small dawn
function plate(cv, seed, form, day) {
  const w = 150, h = 178, D = Math.min(3, root.devicePixelRatio || 1);
  cv.width = w * D; cv.height = h * D;
  const ctx = cv.getContext('2d'); ctx.setTransform(D, 0, 0, D, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0C1B4A'); g.addColorStop(0.5, '#27509E'); g.addColorStop(0.78, '#8FB4DC'); g.addColorStop(0.9, '#F5C690'); g.addColorStop(0.95, '#FFB36E');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const base = h - 22, sunX = w / 2, sunY = base;
  const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 110);
  halo.addColorStop(0, 'rgba(255,238,196,.95)'); halo.addColorStop(0.3, 'rgba(255,204,134,.4)'); halo.addColorStop(1, 'rgba(255,204,134,0)');
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h); ctx.restore();
  ground(ctx, w, h, base);
  tree(ctx, { seed, form, day: day == null ? 365 : day, x: w / 2, y: base + 6, h: 138 }, sunX, sunY - 60, 1);
  grass(ctx, w, h, base + 7, sunX, 2, true);
}

root.Garden = { W, H, place, draw, storm, hit, plate };
})(typeof self !== 'undefined' ? self : globalThis);
