// A tree that grows one day at a time. The same seed and the same day always give the same tree,
// so the tree of day 112 is the tree of day 111 plus one day's growth. Drawn back-lit, for a dawn sky.
(function (root) {
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = t => t * t * (3 - 2 * t);
  const FULL = 365;
  // four characters of tree; a virtue keeps one for life
  const FORMS = [
    { spread: 0.56, up: 0.32, trunk: 0.30, shrink: 0.75, gnarl: 0.50 },   // broad, oak-like
    { spread: 0.44, up: 0.48, trunk: 0.27, shrink: 0.77, gnarl: 0.34 },   // vase, almond-like
    { spread: 0.74, up: 0.16, trunk: 0.21, shrink: 0.76, gnarl: 0.85 },   // low and gnarled, olive-like
    { spread: 0.34, up: 0.64, trunk: 0.33, shrink: 0.74, gnarl: 0.24 }    // tall and narrow, cedar-like
  ];
  const LEVELS = 6;
  const BORN = [0, 3, 12, 30, 70, 140, 225], DUR = [40, 20, 30, 45, 70, 85, 100];
  const MILESTONES = [25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 365];
  const RAMP = [[0, 15, 42, 51], [0.30, 31, 74, 71], [0.55, 74, 125, 98], [0.78, 155, 184, 120], [1, 240, 221, 154]];
  function ramp(t) {
    t = clamp(t);
    for (let i = 1; i < RAMP.length; i++) if (t <= RAMP[i][0]) {
      const a = RAMP[i - 1], b = RAMP[i], k = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
    return RAMP[RAMP.length - 1].slice(1);
  }

  function build(seed, formIndex) {
    const R = rng(seed * 7919 + 13), form = FORMS[(formIndex == null ? seed : formIndex) % FORMS.length], segs = [];
    function branch(parent, ang, len, level, birth) {
      const dur = DUR[level] * (0.9 + 0.2 * R());
      const s = { rank: R(), parent, kids: [], ang, bend: (R() - 0.5) * (level ? 0.9 : 0.3) * form.gnarl, len, level, birth, dur, leaves: [], fruits: [] };
      segs.push(s);
      if (parent) parent.kids.push(s);
      const a1 = ang + s.bend;
      if (level < LEVELS) {
        const n = level === 0 ? 3 : (R() < 0.36 ? 3 : 2);
        for (let i = 0; i < n; i++) {
          const side = n === 2 ? (i ? 1 : -1) : i - 1;
          let a = a1 + side * form.spread * (0.55 + 0.6 * R()) + (R() - 0.5) * 0.25;
          a += (-Math.PI / 2 - a) * form.up * (0.3 + 0.3 * R());                 // reach for the light
          branch(s, a, len * (side === 0 ? form.shrink + 0.06 : form.shrink - 0.08 + 0.16 * R()), level + 1, BORN[level + 1] * (0.88 + 0.24 * R()));
        }
      }
      const n = level >= LEVELS - 1 ? 22 : level >= 1 ? 12 : 5;
      for (let i = 0; i < n; i++) {
        const t = 0.2 + 0.8 * R();
        const hang = R() < 0.42 ? 0.5 + 0.9 * R() : 0;                         // some sprays hang below the twig and give the crown its depth
        s.leaves.push({ t, off: (R() - 0.5) * 2, ang: R() * Math.PI * 2, size: 0.75 + 0.6 * R(), born: level ? 0.06 + 0.5 * t + 0.1 * R() : 0, shade: R(), back: R() < 0.42, jx: R() - 0.5, jy: R() - 0.5 + hang });
      }
      for (let i = 0; i < 2; i++) s.fruits.push({ t: 0.45 + 0.5 * R(), off: (R() - 0.5) * 1.2, rank: R() });
      return s;
    }
    const rootSeg = branch(null, -Math.PI / 2 + (R() - 0.5) * 0.16, form.trunk, 0, 0);
    // the whole tree is grown by day 350; the last fortnight is for fruit
    const end = Math.max(...segs.map(s => s.birth + s.dur)), k = 350 / end;
    for (const s of segs) { s.birth *= k; s.dur *= k; }
    const tree = { seed, form, segs, root: rootSeg, unit: 1, fullTips: 1 };
    const full = layout(tree, FULL, 1);
    let top = 0; for (const r of full.out) top = Math.min(top, r.ey);
    tree.unit = 1 / -top;                       // the full-grown tree is exactly one unit tall
    tree.fullTips = full.out[0].tips;
    const order = segs.filter(s => s.level >= LEVELS - 1).flatMap(s => s.fruits.map(f => ({ s, f }))).sort((a, b) => a.f.rank - b.f.rank);
    tree.fruitOrder = order;
    return tree;
  }

  // where every living branch is on a given day; `scale` is the height in pixels of the full-grown tree
  function layout(tree, day, scale) {
    const out = [], g = (0.26 + 0.74 * Math.pow(clamp(day / FULL), 0.55)) * scale * tree.unit;
    (function walk(s, x, y) {
      const t = clamp((day - s.birth) / s.dur);
      if (t <= 0) return null;
      const f = Math.max(s.level ? 0 : 0.4, 1 - (1 - t) * (1 - t));          // a seed sprouts at once; every shoot is quick at first
      const L = s.len * f * g, a1 = s.ang + s.bend;
      const cx = x + Math.cos(s.ang) * L * 0.5, cy = y + Math.sin(s.ang) * L * 0.5, ex = cx + Math.cos(a1) * L * 0.5, ey = cy + Math.sin(a1) * L * 0.5;
      const rec = { s, x, y, cx, cy, ex, ey, f, tips: 0, deep: 0 };
      out.push(rec);
      let tips = 0, deep = 0;
      for (const k of s.kids) { const r = walk(k, ex, ey); if (r) { tips += r.tips; deep = Math.max(deep, r.deep + 1); } }
      rec.tips = tips || 1; rec.deep = deep;
      s._rec = rec;
      return rec;
    })(tree.root, 0, 0);
    return { out, g };
  }
  const at = (r, t) => { const u = 1 - t; return [u * u * r.x + 2 * u * t * r.cx + t * t * r.ex, u * u * r.y + 2 * u * t * r.cy + t * t * r.ey]; };

  // opt: x, y (where the trunk meets the ground), height (px of a full-grown tree), sunX, sunY, light 0..1;
  // clock: seconds since lightning struck (leave out for a living tree; a large number is the cold snag), flash 0..1, smoke 0..1
  let FLAME = null;
  function flameSprite() {
    if (FLAME) return FLAME;
    const c = document.createElement('canvas'); c.width = 32; c.height = 64;
    const x = c.getContext('2d'); x.translate(16, 46); x.scale(0.5, 1.5);
    const g = x.createRadialGradient(0, 0, 0.5, 0, -4, 28);
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.28, 'rgba(255,176,64,.8)'); g.addColorStop(0.65, 'rgba(255,92,20,.28)'); g.addColorStop(1, 'rgba(255,60,10,0)');
    x.fillStyle = g; x.fillRect(-40, -40, 80, 80);
    return FLAME = c;
  }
  function draw(ctx, tree, day, opt) {
    day = clamp(day, 0, FULL);
    const H = opt.height, { out } = layout(tree, Math.max(day, 0.6), H), light = opt.light == null ? 1 : opt.light;
    const struck = opt.clock != null || opt.death != null, clock = !struck ? -1 : opt.clock != null ? opt.clock : opt.death * 14;
    const flash = opt.flash || 0, smoke = opt.smoke == null ? 1 : opt.smoke;
    const sunX = opt.sunX - opt.x, sunY = opt.sunY - opt.y;
    const W0 = 0.074 * H, wOf = r => Math.max(0.0045 * H, W0 * Math.sqrt(r.tips / tree.fullTips));
    ctx.save();
    ctx.translate(opt.x, opt.y);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // leaves and fruit are worked out first: the back half of the foliage goes behind the branches
    const leaves = [];
    for (const r of out) {
      if (r.deep > 2) continue;                               // the heart of the crown is bare; leaves live toward the edge
      const s = r.s, share = r.deep === 2 ? 0.3 : r.deep === 1 ? 0.6 : 1, w = wOf(r);
      const nx = -(r.ey - r.y), ny = r.ex - r.x, nl = Math.hypot(nx, ny) || 1;
      for (let i = 0; i < s.leaves.length * share; i++) {
        const lf = s.leaves[i], age = day - (s.birth + s.dur * lf.born);
        if (age < 0 || lf.t > r.f + 0.15) continue;
        const [px, py] = at(r, s.level ? Math.min(lf.t, 1) : 1), spread = (s.level ? 0.056 * H : 0.012 * H + 3) * (0.35 + 0.65 * r.f);
        const ox = nx / nl * lf.off * spread + lf.jx * spread * 0.8, oy = ny / nl * lf.off * spread + lf.jy * spread * 0.8 - w * 0.2;
        leaves.push({ x: px + ox, y: py + oy, ox, oy, lf, k: s.level ? ease(clamp(age / 12)) : 1.25 });
      }
    }
    let cx = 0, cy = 0;
    for (const l of leaves) { cx += l.x; cy += l.y; }
    cx /= leaves.length || 1; cy /= leaves.length || 1;
    const ds = leaves.map(l => Math.hypot(l.x - cx, l.y - cy)).sort((a, b) => a - b), rad = ds[Math.floor(ds.length * 0.9)] || 1;
    const sl = Math.hypot(sunX - cx, sunY - cy) || 1, sx = (sunX - cx) / sl, sy = (sunY - cy) / sl;
    const LL = 0.0185 * H * (0.6 + 0.4 * clamp(day / 120)) + 1.3;
    const topY = Math.min(...out.map(r => r.ey)), hit = { x: out.reduce((a, r) => r.ey < a.ey ? r : a, out[0]).ex, y: topY };

    // fire, in seconds: it starts where the bolt struck and spreads; every leaf burns for a few seconds of its own
    const char = struck ? clamp(clock / 3.2) : 0;
    const igniteAt = (x, y, h) => 0.1 + 2.4 * clamp(Math.hypot(x - hit.x, y - hit.y) / (rad * 2.2)) + 0.6 * h;
    const drop = (x0, y0, f, rest, wind, heavy) => {           // a thing falling for f seconds, until it meets the ground
      const a = (heavy ? 0.95 : 0.30) * H, b = 0.07 * H, fl = (-b + Math.sqrt(b * b - 4 * a * (y0 - rest))) / (2 * a), g = Math.min(f, fl);
      return { x: x0 + wind * g * H + (heavy ? 0 : Math.sin(x0 * 0.31 + g * 3.3) * 0.03 * H * Math.min(1, g)), y: y0 + a * g * g + b * g, down: f >= fl };
    };
    const flames = [];
    function leaf(l, back) {
      const dx = l.x - cx, dy = l.y - cy, e = clamp(Math.hypot(dx, dy) / rad), toSun = Math.max(0, (dx * sx + dy * sy) / (Math.hypot(dx, dy) || 1));
      const ol = Math.hypot(l.ox, l.oy) || 1, own = (l.ox * sx + l.oy * sy) / ol;                 // each spray of leaves has its own lit side
      let lit = 0.10 + 0.14 * e + 0.60 * e * Math.pow(toSun, 1.4) + 0.15 * own + 0.20 * (l.lf.shade - 0.5) + (back ? -0.12 : 0.06);
      lit = clamp(lit * (0.55 + 0.45 * light));
      let c = ramp(lit), x = l.x, y = l.y, ang = l.lf.ang, alpha = back ? 0.92 : 0.96, len = LL * l.lf.size * l.k;
      if (struck) {
        const h2 = (l.lf.shade * 5.37) % 1, s = clock - igniteAt(x, y, l.lf.shade), burn = 1.6 + 4.2 * h2;
        if (s >= 0 && s < burn) {
          const u = s / burn, fl = 0.5 + 0.5 * Math.sin(clock * 19 + l.lf.ang * 7) * Math.sin(clock * 7.3 + h2 * 30), hot = clamp(1 - u * 1.15 + 0.25 * fl) * ease(clamp(s / 0.25) * 0.5 + 0.5);
          c = [255 - 70 * (1 - hot), 70 + 150 * hot, 20 + 95 * hot * hot];
          len *= 1.15 - 0.35 * u; alpha = 0.97;
          flames.push({ x, y, u, fl, k: l.lf.size, back });
        } else if (s >= burn) {
          // burnt out: most leaves crumble to ash where they hang, the rest come down charred
          const f = s - burn, gone = ((l.lf.shade * 3.77) % 1) < 0.68, k = clamp(f / 0.6);
          c = [150 - 128 * k, 44 - 28 * k, 18 - 4 * k];
          if (gone) { alpha = 0.9 * (1 - clamp(f / 0.9)); y -= f * 0.02 * H; x += f * 0.03 * H; len *= 0.8 - 0.3 * clamp(f); }
          else {
            const p = drop(x, y, f, 2 + ((l.lf.shade * 7.31) % 1) * 26, 0.02 + l.lf.jx * 0.14, false);
            x = p.x; y = p.y; ang = p.down ? l.lf.ang * 0.12 : ang + f * 2.6; alpha = p.down ? 0.55 : 0.9; len *= 0.85;
          }
          if (alpha < 0.02) return;
        }
      }
      ctx.fillStyle = 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + alpha + ')';
      ctx.beginPath(); ctx.ellipse(x, y, len * 0.5, len * 0.235, ang, 0, 6.2832); ctx.fill();
    }
    if (leaves.length > 40) {
      const sh = ctx.createRadialGradient(cx - sx * rad * 0.15, cy - sy * rad * 0.15, rad * 0.1, cx, cy, rad * 1.05);
      const body = 0.5 * clamp(leaves.length / 900) * (struck ? 1 - clamp(clock / 7) : 1);
      sh.addColorStop(0, 'rgba(10,30,40,' + body + ')'); sh.addColorStop(1, 'rgba(10,30,40,0)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, cy, rad * 1.05, 0, 6.2832); ctx.fill();
    }
    for (const l of leaves) if (l.lf.back) leaf(l, true);

    // branches, thick to thin, each with a warm edge on the side of the sun; fire blackens them and eats the twigs
    const bark = t => 'rgb(' + ((20 + 22 * t) * (1 - char) + 9 * char | 0) + ',' + ((25 + 12 * t) * (1 - char) + 10 * char | 0) + ',' + ((40 + 6 * t) * (1 - char) + 13 * char | 0) + ')';
    const stands = s => !struck ? 1 : s.level >= 5 ? 1 - clamp((clock - 4.5 - s.rank * 4) / 1.6) : s.level === 4 && s.rank < 0.55 ? 1 - clamp((clock - 8 - s.rank * 3.5) / 1.6) : 1;
    for (const r of out) {
      const w0 = wOf(r), kids = r.s.kids.map(k => k._rec && out.includes(k._rec) ? wOf(k._rec) : 0), w1 = Math.max(w0 * 0.55, ...kids, 0.0045 * H * 0.8);
      const N = r.s.level === 0 ? 12 : 4, pts = [], keep = stands(r.s) * (r.s.parent ? stands(r.s.parent) : 1);
      if (keep <= 0.01) continue;
      ctx.globalAlpha = keep;
      for (let i = 0; i <= N; i++) pts.push(at(r, i / N));
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[i + 1], w = w0 + (w1 - w0) * (i + 0.5) / N, flare = r.s.level === 0 ? [1.42, 1.24, 1.12, 1.05, 1.01][i] || 1 : 1;       // the trunk widens smoothly into its foot
        ctx.strokeStyle = bark(clamp(w / W0)); ctx.lineWidth = w * flare; ctx.lineCap = r.s.level === 0 && i === 0 ? 'butt' : 'round';
        ctx.beginPath(); ctx.moveTo(a[0], a[1] + (r.s.level === 0 && i === 0 ? 2 : 0)); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      ctx.lineCap = 'round';
      if (w0 > 1.7 && char < 0.95) {
        const mx = (r.x + r.ex) / 2, my = (r.y + r.ey) / 2, dl = Math.hypot(sunX - mx, sunY - my) || 1, side = Math.sign((r.ex - r.x) * (sunY - my) - (r.ey - r.y) * (sunX - mx)) || 1;
        ctx.strokeStyle = 'rgba(255,214,150,' + (0.30 * light * (1 - char) * clamp(170 / dl, 0.3, 1)).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.7, w0 * 0.16);
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const p = pts[i], q = pts[Math.min(i + 1, N)], o = pts[Math.max(i - 1, 0)], nx = -(q[1] - o[1]), ny = q[0] - o[0], nl = Math.hypot(nx, ny) || 1, w = (w0 + (w1 - w0) * i / N) * 0.34 * side;
          ctx[i ? 'lineTo' : 'moveTo'](p[0] + nx / nl * w, p[1] + ny / nl * w);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const l of leaves) if (!l.lf.back) leaf(l, false);

    // fruit: one for every milestone reached on this tree; on the last day the whole crown bears
    let n = MILESTONES.filter(m => m <= day).length;
    if (day >= FULL) n += 34;
    const fr = 0.0085 * H + 0.7;
    for (const { s, f } of tree.fruitOrder) {
      if (n <= 0) break;
      const r = s._rec;
      if (!r || !out.includes(r) || r.f < 0.6) continue;
      n--;
      let [px, py] = at(r, f.t), x = px + f.off * 0.02 * H, y = py + fr * 1.3, dull = 0;
      if (struck) {
        const q = clock - igniteAt(x, y, f.rank);
        if (q > 0.9) { const p = drop(x, y, q - 0.9, 4 + ((f.rank * 5.7) % 1) * 22, (f.t - 0.7) * 0.06, true); x = p.x; y = p.y; }
        dull = clamp(q / 1.6);
      }
      const gr = ctx.createRadialGradient(x - fr * 0.35, y - fr * 0.4, fr * 0.1, x, y, fr);
      gr.addColorStop(0, 'rgba(255,246,214,' + (0.6 + 0.4 * light) * (1 - dull) + ')'); gr.addColorStop(0.45, dull > 0.5 ? '#6E5632' : '#F1CD7C'); gr.addColorStop(1, dull > 0.5 ? '#2C2218' : '#B9812F');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, fr, 0, 6.2832); ctx.fill();
    }
    // the light of the sun spills over whatever stands in front of it
    const gl = light * (1 - 0.8 * char) * (1 - flash);
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 150 + 0.3 * H);
    glow.addColorStop(0, 'rgba(255,232,180,' + 0.85 * gl + ')'); glow.addColorStop(0.35, 'rgba(255,206,130,' + 0.34 * gl + ')'); glow.addColorStop(1, 'rgba(255,206,130,0)');
    ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = glow; ctx.fillRect(-2000, -2000, 4000, 4000);
    if (flash > 0) { ctx.fillStyle = 'rgba(3,7,18,' + 0.85 * flash + ')'; ctx.fillRect(-2000, -2000, 4000, 4000); }      // against lightning a tree is a black shape
    if (struck && smoke > 0 && clock < 30) {
      ctx.globalCompositeOperation = 'lighter';
      // tongues of flame over the burning leaves
      const sprite = flameSprite();
      for (let i = 0; i < flames.length; i += 2) {
        const f = flames[i], hgt = (0.040 * H + 0.050 * H * f.fl) * (1 - 0.45 * f.u) * f.k, w = hgt * 0.5;
        ctx.globalAlpha = (f.back ? 0.16 : 0.28) * (1 - f.u * 0.55) * smoke * clamp(f.u * 12);
        ctx.drawImage(sprite, f.x - w / 2, f.y - hgt * 0.8, w, hgt);
      }
      ctx.globalAlpha = 1;
      // the glow of the whole fire
      const bump = ease(clamp(clock / 0.8)) * (1 - ease(clamp((clock - 6.0) / 4.0))), fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 1.5 + 20);
      const flick = 0.86 + 0.14 * Math.sin(clock * 21) * Math.sin(clock * 7.3);
      fg.addColorStop(0, 'rgba(255,150,50,' + 0.42 * bump * flick * smoke + ')'); fg.addColorStop(0.5, 'rgba(255,90,20,' + 0.16 * bump * flick * smoke + ')'); fg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = fg; ctx.fillRect(cx - rad * 2 - 30, cy - rad * 2 - 30, rad * 4 + 60, rad * 4 + 60);
      // embers along the limbs, long after the flames
      const env = ease(clamp((clock - 0.3) / 1.0)) * (1 - 0.82 * ease(clamp((clock - 8.5) / 4.0)));
      for (const r of out) {
        if (r.s.level < 2 || r.s.rank > 0.38 || stands(r.s) < 0.5) continue;
        const [ex, ey] = at(r, 0.3 + r.s.rank), fl = 0.6 + 0.4 * Math.sin(clock * 9 + r.s.rank * 40) * Math.sin(clock * 3.1 + r.s.rank * 90), a = env * fl * smoke, er = 2.2 + 3.5 * r.s.rank * 2.6;
        const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, er);
        eg.addColorStop(0, 'rgba(255,214,130,' + a + ')'); eg.addColorStop(0.4, 'rgba(255,110,30,' + 0.6 * a + ')'); eg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = eg; ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
      }
      // sparks fly up out of the burning crown
      for (let i = 0; i < 190; i++) {
        const h1 = (i * 0.6180339) % 1, h2 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, age = (clock - (0.08 + h1 * 9.2)) / (0.8 + 0.7 * h2);
        if (age <= 0 || age >= 1) continue;
        const px = cx + (h2 - 0.5) * rad * 1.7 + Math.sin(age * 5 + i) * 7 + age * 26, py = cy + (h1 * 7 % 1 - 0.6) * rad - age * 0.36 * H * (0.6 + h2), a = (1 - age) * (1 - age) * smoke;
        ctx.fillStyle = 'rgba(255,' + (150 + 70 * h2 | 0) + ',80,' + a + ')'; ctx.beginPath(); ctx.arc(px, py, 0.9 + 1.1 * h2 * (1 - age), 0, 6.2832); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // smoke: a slow plume of soft puffs, thickest while the crown burns, thinning as the fire dies
      for (let i = 0; i < 40; i++) {
        const born = 0.9 + i * 0.31, age = clock - born;
        if (age <= 0 || age >= 3.8) continue;
        const k = age / 3.8, px = cx + Math.sin(i * 2.4) * rad * 0.32 + age * 0.05 * H + Math.sin(age * 1.3 + i) * 5, py = cy - rad * 0.35 - age * 0.18 * H, pr = 0.04 * H + age * 0.07 * H;
        const a = 0.17 * ease(clamp(born / 2.5)) * (1 - 0.78 * ease(clamp((born - 7.5) / 4.5))) * ease(clamp(age / 0.5)) * (1 - k) * (1 - k) * smoke;
        const sg = ctx.createRadialGradient(px, py, 0, px, py, pr);
        sg.addColorStop(0, 'rgba(62,68,84,' + a + ')'); sg.addColorStop(0.6, 'rgba(62,68,84,' + a * 0.5 + ')'); sg.addColorStop(1, 'rgba(62,68,84,0)');
        ctx.fillStyle = sg; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
    }
    ctx.restore();
    return { leaves: leaves.length, branches: out.length, top: topY, hit: { x: opt.x + hit.x, y: opt.y + hit.y } };
  }

  function bolt(ctx, x0, y0, x1, y1, seed, power) {
    const R = rng(seed * 101 + 7);
    const path = (ax, ay, bx, by, n, k) => { let pts = [[ax, ay], [bx, by]]; for (let i = 0; i < n; i++) { const o = [pts[0]]; for (let j = 1; j < pts.length; j++) { const a = pts[j - 1], b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = (R() - 0.5) * l * k; o.push([(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * d, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * d], b); } pts = o; } return pts; };
    const main = path(x0, y0, x1, y1, 6, 0.42), lines = [[main, 1]];
    for (let i = 0; i < 3; i++) {
      const at = main[Math.floor(main.length * (0.18 + 0.2 * i + 0.1 * R()))], side = R() < 0.5 ? -1 : 1, len = Math.hypot(x1 - x0, y1 - y0) * (0.2 + 0.2 * R()), a = Math.atan2(y1 - y0, x1 - x0) + side * (0.5 + 0.4 * R());
      lines.push([path(at[0], at[1], at[0] + Math.cos(a) * len, at[1] + Math.sin(a) * len, 4, 0.4), 0.45]);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [pts, w] of lines) for (const [width, color, blur] of [[7 * w, 'rgba(120,160,255,' + 0.35 * power + ')', 26], [3.2 * w, 'rgba(190,215,255,' + 0.8 * power + ')', 12], [1.5 * w, 'rgba(255,255,255,' + power + ')', 4]]) {
      ctx.shadowColor = 'rgba(150,190,255,' + power + ')'; ctx.shadowBlur = blur; ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.stroke();
    }
    ctx.restore();
  }

  const STAGES = [[365, 'В плодах'], [250, 'Крона'], [100, 'Дерево'], [25, 'Молодое дерево'], [7, 'Саженец'], [1, 'Росток'], [0, 'Семя']];
  const stage = day => STAGES.find(s => day >= s[0])[1];
  root.Tree = { build, draw, bolt, stage, FULL, FORMS };
})(typeof self !== 'undefined' ? self : this);
