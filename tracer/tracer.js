// Tracer data renderers. Plain canvas, no libraries.
const RED = '#d0312d', BLUE = '#1f66d1', SIDES = ['red', 'blue'], COL = { red: RED, blue: BLUE };
const EDGES = [[5, 7], [7, 9], [6, 8], [8, 10], [5, 6], [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [0, 1], [0, 2], [1, 3], [2, 4]];
const $ = (id) => document.getElementById(id);
const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
const fmt = (v, n = 2) => (v == null ? '  -  ' : v.toFixed(n));
const FPS = 30;

function frameOf(video, n) { return Math.max(0, Math.min(n - 1, Math.floor(video.currentTime * FPS + 1e-3))); }
function seekFrame(video, f) { video.currentTime = (f + 0.5) / FPS; }
function onFrame(video, cb) {               // call cb on every presented frame (rVFC when available)
  if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
    const loop = () => { cb(); video.requestVideoFrameCallback(loop); };
    video.requestVideoFrameCallback(loop);
  } else { const loop = () => { cb(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  ['seeked', 'loadeddata', 'timeupdate'].forEach((ev) => video.addEventListener(ev, cb));
  cb();
}

function skeleton(ctx, kp, sc, color, s = 1, ox = 0, oy = 0, lw = 2.5) {
  if (!kp) return;
  const P = (i) => [ox + kp[2 * i] * s, oy + kp[2 * i + 1] * s];
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  for (const [a, b] of EDGES) {
    if (sc && (sc[a] < 0.3 || sc[b] < 0.3)) continue;
    const [x0, y0] = P(a), [x1, y1] = P(b);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 17; i++) {
    if (sc && sc[i] < 0.3) continue;
    const [x, y] = P(i); ctx.beginPath(); ctx.arc(x, y, lw * 0.9, 0, 7); ctx.fill();
  }
}
function rect(ctx, b, color, lw = 2, dash = []) {
  if (!b) return; ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); ctx.setLineDash([]);
}
function label(ctx, x, y, text, bg, fg = '#fff', size = 13) {
  ctx.font = `600 ${size}px JetBrains Mono, monospace`;
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = bg; ctx.fillRect(x, y - size - 6, w, size + 8);
  ctx.fillStyle = fg; ctx.fillText(text, x + 5, y - 5);
}
const TECH = { l: 'L', r: 'R' };
const techName = (t) => `${TECH[t[0]] || '?'} ${t.slice(1)}`;

async function main() {
  const [W, R] = await Promise.all([fetch('data/window.json').then((r) => r.json()), fetch('data/round.json').then((r) => r.json())]);
  const N = W.b - W.a;
  section1(W, N); section2(R); section3(W, N); section4(R); section5(R); section6(R);
}

// ---------------------------------------------------------------- 1. frames + overlays
function section1(W, N) {
  const v = $('v1'), c = $('c1'), ctx = c.getContext('2d'), s = $('s1');
  const on = (id) => $(id).checked;
  const draw = () => {
    const f = frameOf(v, N), g = W.a + f;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const side of SIDES) {
      if (on('o_ht')) { rect(ctx, W.heads[side][f], '#fff', 1.2, [4, 3]); rect(ctx, W.torsos[side][f], COL[side], 1.2, [4, 3]); }
      if (on('o_kp')) skeleton(ctx, W.kp[side][f], W.sc[side][f], COL[side]);
      if (on('o_box') && W.boxes[side][f]) {
        const b = W.boxes[side][f]; rect(ctx, b, COL[side], 2.5);
        label(ctx, b[0], b[1], side === 'red' ? 'RED' : 'BLUE', COL[side]);
      }
    }
    const live = W.events.filter((e) => g >= e.frame_begin && g <= e.frame_end + 8);
    if (on('o_ev')) for (const e of live) {
      const b = W.boxes[e.side][f] || [20, 60];
      label(ctx, b[0], (b[1] || 60) + 26, `${techName(e.technique)} · ${e.target} · ${e.landed ? 'LANDED' : 'missed'} ${(e.p_landed * 100).toFixed(0)}%`, '#111', '#fff', 12);
    }
    s.value = f; $('t1').textContent = `f ${g} · ${(g / FPS).toFixed(2)} s`;
    $('e1').innerHTML = live.map((e) => `<span class="${e.side[0]}">● ${e.side} ${e.technique}</span>`).join(' ');
  };
  onFrame(v, draw);
  ['o_box', 'o_ht', 'o_kp', 'o_ev'].forEach((id) => $(id).addEventListener('change', draw));
  $('p1').onclick = () => { if (v.paused) { v.play(); $('p1').textContent = 'pause'; } else { v.pause(); $('p1').textContent = 'play'; } };
  v.addEventListener('ended', () => { v.currentTime = 0; v.play(); });
  $('b1').onclick = () => { v.pause(); $('p1').textContent = 'play'; seekFrame(v, Math.max(0, frameOf(v, N) - 1)); };
  $('f1').onclick = () => { v.pause(); $('p1').textContent = 'play'; seekFrame(v, Math.min(N - 1, frameOf(v, N) + 1)); };
  s.oninput = () => { v.pause(); $('p1').textContent = 'play'; seekFrame(v, +s.value); };
  $('strip').onclick = (ev) => { const r = ev.target.getBoundingClientRect(); const k = Math.floor((ev.clientX - r.left) / r.width * 12); seekFrame(v, W.thumbs[k] - W.a); };
  if (v.readyState >= 2) seekFrame(v, 6); else v.addEventListener('loadeddata', () => seekFrame(v, 6), { once: true });
}

// ---------------------------------------------------------------- 2. pose sequence
function section2(R) {
  const c = $('c2'), ctx = c.getContext('2d'), g = $('g2'), gx = g.getContext('2d'), s = $('s2');
  const P = R.pose, n = P.red.length, step = R.pose_every;
  const ext = {}; // side -> [left[], right[]]
  const d = (k, a, b) => Math.hypot(k[2 * a] - k[2 * b], k[2 * a + 1] - k[2 * b + 1]);
  for (const side of SIDES) {
    ext[side] = [[], []];
    for (let i = 0; i < n; i++) {
      const k = P[side][i];
      if (!k) { ext[side][0].push(null); ext[side][1].push(null); continue; }
      const torso = Math.max(20, (d(k, 5, 11) + d(k, 6, 12)) / 2);
      ext[side][0].push(d(k, 9, 5) / torso); ext[side][1].push(d(k, 10, 6) / torso);
    }
  }
  const smooth = (a) => a.map((v, i) => { if (v == null) return null; let t = 0, k = 0; for (let j = i - 2; j <= i + 2; j++) if (a[j] != null) { t += a[j]; k++; } return t / k; });
  for (const side of SIDES) ext[side] = ext[side].map(smooth);
  // the static chart, drawn once to an offscreen canvas
  const base = document.createElement('canvas'); base.width = g.width; base.height = g.height;
  const bx = base.getContext('2d'), H2 = g.height / 2, X = (i) => (i / (n - 1)) * g.width;
  bx.font = '10px JetBrains Mono, monospace';
  SIDES.forEach((side, r) => {
    const y0 = r * H2, Y = (v) => y0 + H2 - 6 - Math.min(1.6, v) / 1.6 * (H2 - 18);
    bx.fillStyle = '#fafafa'; bx.fillRect(0, y0 + 2, g.width, H2 - 4);
    [0, 1].forEach((arm) => {
      bx.strokeStyle = COL[side]; bx.globalAlpha = arm ? 0.45 : 0.9; bx.lineWidth = 1; bx.beginPath();
      let pen = false;
      ext[side][arm].forEach((v, i) => { if (v == null) { pen = false; return; } pen ? bx.lineTo(X(i), Y(v)) : bx.moveTo(X(i), Y(v)); pen = true; });
      bx.stroke(); bx.globalAlpha = 1;
    });
    for (const e of R.events.filter((e) => e.side === side)) {
      bx.fillStyle = COL[side]; const x = X(e.frame / step); bx.fillRect(x - 0.75, y0 + 4, 1.5, 7);
    }
    bx.fillStyle = '#767676'; bx.fillText(`${side}: left arm (dark), right arm (light), ticks = spotter punches`, 6, y0 + 22);
  });
  const draw = (i) => {
    const f = i * step;
    ctx.fillStyle = '#111'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 1;
    for (let x = 0; x < c.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke(); }
    for (let y = 0; y < c.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke(); }
    const sc = c.height / R.h * 0.98;
    // trails: the last 10 samples, fading
    for (let j = 10; j >= 0; j--) {
      const k = i - j; if (k < 0) continue;
      ctx.globalAlpha = j ? 0.06 + 0.04 * (10 - j) / 10 : 1;
      for (const side of SIDES) skeleton(ctx, P[side][k], null, COL[side], sc, (c.width - R.w * sc) / 2, 0, j ? 1.5 : 3);
    }
    ctx.globalAlpha = 1;
    const hit = R.events.filter((e) => Math.abs(e.frame - f) <= 6);
    ctx.font = '600 13px JetBrains Mono, monospace';
    hit.forEach((e, j) => { ctx.fillStyle = COL[e.side]; ctx.fillText(`${e.side} ${e.technique} → ${e.target}${e.landed ? ' (landed)' : ''}`, 14, 24 + j * 18); });
    ctx.fillStyle = '#888'; ctx.fillText(`t = ${(f / FPS).toFixed(1)} s   frame ${f}`, 14, c.height - 14);
    gx.clearRect(0, 0, g.width, g.height); gx.drawImage(base, 0, 0);
    gx.fillStyle = '#222'; gx.fillRect(X(i) - 0.5, 0, 1, g.height);
    s.value = i; $('t2').textContent = `${(f / FPS).toFixed(1)} s / 180 s`;
    const lines = [];
    for (const side of SIDES) {
      const k = P[side][i];
      lines.push(`${side}_kp[${f}]  (17, 2)  # nose, eyes, ears, shoulders, elbows, wrists, hips, knees, ankles`);
      if (!k) { lines.push('  none'); continue; }
      const names = ['nose', 'l_eye', 'r_eye', 'l_ear', 'r_ear', 'l_sho', 'r_sho', 'l_elb', 'r_elb', 'l_wri', 'r_wri', 'l_hip', 'r_hip', 'l_kne', 'r_kne', 'l_ank', 'r_ank'];
      let row = '';
      for (let j = 0; j < 17; j++) { row += `${names[j].padEnd(6)}[${k[2 * j].toFixed(1).padStart(6)}, ${k[2 * j + 1].toFixed(1).padStart(6)}]  `; if (j % 3 === 2) { lines.push('  ' + row); row = ''; } }
      if (row) lines.push('  ' + row);
    }
    $('kp2').textContent = lines.join('\n');
  };
  let i = 380, playing = false, last = 0;
  const tick = (t) => {
    if (playing) { if (t - last > 100) { i = (i + 1) % n; draw(i); last = t; } requestAnimationFrame(tick); }
  };
  $('p2').onclick = () => { playing = !playing; $('p2').textContent = playing ? 'pause' : 'play'; if (playing) requestAnimationFrame(tick); };
  s.oninput = () => { i = +s.value; draw(i); };
  const seek = (ev) => { const r = g.getBoundingClientRect(); i = Math.round((ev.clientX - r.left) / r.width * (n - 1)); draw(i); };
  g.addEventListener('mousedown', seek); g.addEventListener('mousemove', (ev) => { if (ev.buttons) seek(ev); });
  draw(i);
}

// ---------------------------------------------------------------- 3. spotter tubes + probabilities + tensor slice
async function section3(W, N) {
  const v = $('v3'), g = $('g3'), gx = g.getContext('2d');
  const base = document.createElement('canvas'); base.width = g.width; base.height = g.height;
  const bx = base.getContext('2d'), H2 = g.height / 2, X = (i) => (i / (N - 1)) * g.width, thr = W.spot_meta.threshold;
  bx.font = '10px JetBrains Mono, monospace';
  SIDES.forEach((side, r) => {
    const y0 = r * H2, Y = (p) => y0 + H2 - 8 - p * (H2 - 22);
    const p = W.spot[side].p;
    bx.fillStyle = side === 'red' ? 'rgba(208,49,45,.14)' : 'rgba(31,102,209,.14)';
    bx.beginPath(); bx.moveTo(0, Y(0));
    p.forEach((q, i) => bx.lineTo(X(i), Y(q ? 1 - q[0] : 0))); bx.lineTo(g.width, Y(0)); bx.fill();
    [1, 2].forEach((k) => {
      bx.strokeStyle = COL[side]; bx.lineWidth = 1.4; bx.setLineDash(k === 2 ? [4, 3] : []); bx.beginPath();
      p.forEach((q, i) => (i ? bx.lineTo(X(i), Y(q ? q[k] : 0)) : bx.moveTo(X(i), Y(q ? q[k] : 0)))); bx.stroke();
    });
    bx.setLineDash([2, 3]); bx.strokeStyle = '#999'; bx.lineWidth = 1; bx.beginPath(); bx.moveTo(0, Y(thr)); bx.lineTo(g.width, Y(thr)); bx.stroke(); bx.setLineDash([]);
    for (const e of W.events.filter((e) => e.side === side)) {
      const x = X(e.frame - W.a); bx.fillStyle = COL[side];
      bx.beginPath(); bx.moveTo(x, y0 + 6); bx.lineTo(x - 5, y0 + 15); bx.lineTo(x + 5, y0 + 15); bx.fill();
      bx.fillStyle = '#444'; bx.fillText(e.technique, x + 6, y0 + 15);
    }
    bx.fillStyle = '#767676'; bx.fillText(`${side}   thr ${thr}`, 4, y0 + H2 - 10);
  });
  const draw = () => {
    const f = frameOf(v, N);
    gx.clearRect(0, 0, g.width, g.height); gx.drawImage(base, 0, 0); gx.fillStyle = '#222'; gx.fillRect(X(f) - 0.5, 0, 1, g.height);
    $('t3').textContent = ` f ${W.a + f}`;
    const L = [`frame ${W.a + f}`, ''];
    for (const side of SIDES) {
      const p = W.spot[side].p[f], t = W.spot[side].type[f];
      L.push(`${side}`);
      if (!p) { L.push('  no box'); continue; }
      ['background', 'left', 'right'].forEach((nm, k) => L.push(`  ${nm.padEnd(10)} ${p[k].toFixed(3)} ${'█'.repeat(Math.round(p[k] * 20))}`));
      W.spot_meta.types.forEach((nm, k) => L.push(`  ${nm.padEnd(10)} ${t[k].toFixed(3)} ${'▒'.repeat(Math.round(t[k] * 20))}`));
      L.push('');
    }
    $('ty3').textContent = L.join('\n');
  };
  onFrame(v, draw);
  $('p3').onclick = () => { if (v.paused) { v.play(); $('p3').textContent = 'pause'; } else { v.pause(); $('p3').textContent = 'play'; } };
  const seek = (ev) => { const r = g.getBoundingClientRect(); v.pause(); $('p3').textContent = 'play'; seekFrame(v, Math.round((ev.clientX - r.left) / r.width * (N - 1))); };
  g.addEventListener('mousedown', seek); g.addEventListener('mousemove', (ev) => { if (ev.buttons) seek(ev); });
  if (v.readyState >= 2) seekFrame(v, 6); else v.addEventListener('loadeddata', () => seekFrame(v, 6), { once: true });

  // tensor slice: 16 frames stacked like a tensor, per side
  const [tr, tb] = await Promise.all([img('media/tensor_red.jpg'), img('media/tensor_blue.jpg')]);
  const c = $('c3s'), ctx = c.getContext('2d'), s = $('s3s'), T = 16, S = 112;
  const drawStack = () => {
    const k = +s.value;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    [[tr, RED, 20], [tb, BLUE, 440]].forEach(([im, col, ox]) => {
      const dx = 9, dy = -7, oy = 30 + T * -dy;
      for (let j = T - 1; j >= 0; j--) {
        const x = ox + j * dx, y = oy + j * dy;
        ctx.globalAlpha = j === k ? 1 : 0.55;
        ctx.drawImage(im, j * S, 0, S, S, x, y, S * 1.25, S * 1.25);
        ctx.strokeStyle = j === k ? col : 'rgba(0,0,0,.25)'; ctx.lineWidth = j === k ? 2.5 : 1; ctx.strokeRect(x, y, S * 1.25, S * 1.25);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(im, k * S, 0, S, S, ox + 300 - 20, 40, 120, 120);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(ox + 280, 40, 120, 120);
      ctx.font = '11px JetBrains Mono, monospace'; ctx.fillStyle = '#444';
      ctx.fillText(`x[${col === RED ? 0 : 1}, t, :, :, :]`, ox + 280, 178);
      ctx.fillText(`x[${col === RED ? 0 : 1}] : (T=96, 224, 224, 3), 16 shown`, ox, c.height - 6);
      ctx.fillText('t →', ox + T * dx + S * 1.25 - 30, oy + T * dy + 6);
    });
    const ev = W.tensor_slice.event, fr = W.tensor_slice.start + k;
    $('t3s').textContent = `t = ${k}  frame ${fr}${Math.abs(fr - ev.frame) <= 2 ? `  ← ${ev.side} ${ev.technique} lands (p ${ev.p_landed.toFixed(2)})` : ''}`;
  };
  s.oninput = drawStack; drawStack();
}

// ---------------------------------------------------------------- 4. contact clips
async function section4(R) {
  const box = $('tiles'), det = $('clipd');
  const clips = R.clips;
  const ims = await Promise.all(clips.map((e) => img(`media/clips/${e.clip.replace('.npz', '.jpg')}`)));
  const cvs = [];
  clips.forEach((e, i) => {
    const d = document.createElement('div'); d.className = 'tile';
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; d.appendChild(c);
    const t = document.createElement('div');
    t.innerHTML = `<span class="${e.side[0]}">●</span> ${e.technique} ${e.target}<div class="bar"><i style="width:${(e.p_landed * 100).toFixed(0)}%"></i></div>p_landed ${e.p_landed.toFixed(2)} ${e.landed ? '✓' : '✗'}`;
    d.appendChild(t); box.appendChild(d); cvs.push(c);
    d.onclick = () => { document.querySelectorAll('.tile').forEach((x) => x.classList.remove('on')); d.classList.add('on'); detail(i); };
  });
  let k = 0;
  setInterval(() => { k = (k + 1) % 18; cvs.forEach((c, i) => c.getContext('2d').drawImage(ims[i], k * 128, 0, 128, 128, 0, 0, 128, 128)); }, 70);
  function detail(i) {
    const e = clips[i], im = ims[i];
    det.innerHTML = `<div class="toolbar"><span class="k">clips/${e.clip}</span><span>shape (18, 128, 128, 3) uint8</span><span>frame ${e.frame} · ${(e.frame / FPS).toFixed(2)} s</span></div>
      <canvas id="cd_strip" width="2304" height="128" style="width:100%"></canvas>
      <div class="cols2" style="margin-top:8px"><canvas id="cd_rgb" width="396" height="140" style="width:100%"></canvas>
      <pre class="mono" style="font-size:11px;margin:0;background:#f8f8f8;padding:.7em;line-height:1.5">${[
        `side        ${e.side}`, `technique   ${e.technique}   conf ${e.confidence.toFixed(3)}`, `target      ${e.target}   p_body ${e.p_body.toFixed(3)}`,
        `p_landed    ${e.p_landed.toFixed(3)}  → ${e.landed ? 'LANDED' : 'missed'}${e.clean ? ', clean' : ''}`,
        `E[quality]  ${e.expected_quality}   (0-5)`, `E[power]    ${e.expected_power}   (1-5)`, `aux heads   [${e.aux.map((x) => x.toFixed(2)).join(', ')}]`].join('\n')}</pre></div>`;
    const sc = $('cd_strip').getContext('2d'); sc.drawImage(im, 0, 0);
    sc.strokeStyle = '#fff'; for (let j = 1; j < 18; j++) { sc.beginPath(); sc.moveTo(j * 128, 0); sc.lineTo(j * 128, 128); sc.stroke(); }
    const rc = $('cd_rgb').getContext('2d'), tmp = document.createElement('canvas'); tmp.width = tmp.height = 128;
    const tx = tmp.getContext('2d'); tx.drawImage(im, 9 * 128, 0, 128, 128, 0, 0, 128, 128);
    const src = tx.getImageData(0, 0, 128, 128);
    ['R', 'G', 'B'].forEach((nm, ch) => {
      const out = tx.createImageData(128, 128);
      for (let p = 0; p < 128 * 128; p++) { const v = src.data[4 * p + ch]; out.data[4 * p] = out.data[4 * p + 1] = out.data[4 * p + 2] = v; out.data[4 * p + 3] = 255; }
      const t2 = document.createElement('canvas'); t2.width = t2.height = 128; t2.getContext('2d').putImageData(out, 0, 0);
      rc.drawImage(t2, ch * 134, 0); rc.font = '10px JetBrains Mono, monospace'; rc.fillStyle = '#444'; rc.fillText(`x[9, :, :, ${ch}]  ${nm}`, ch * 134, 139);
    });
  }
  const first = clips.findIndex((e) => e.frame === 1146);
  box.children[Math.max(0, first)].click();
}

// ---------------------------------------------------------------- 5. re-id
async function section5(R) {
  const E = R.reid, [crops, patches] = await Promise.all([img('media/reid_crops.jpg'), img('media/reid_patches.png')]);
  const cw = E.cw, ch = E.ch;
  // gallery: 7 per side evenly spaced, pixels or patch tokens
  const g = $('c5g'), gx = g.getContext('2d');
  const pick = (side, k) => { const ids = E.meta.map((m, i) => [m, i]).filter(([m]) => m.side === side).map(([, i]) => i); return Array.from({ length: k }, (_, j) => ids[Math.floor(j * ids.length / k)]); };
  const sel = [...pick('red', 7), ...pick('blue', 7)];
  const drawG = () => {
    const pt = document.querySelector('input[name=rv]:checked').value === 'pt';
    gx.fillStyle = '#fff'; gx.fillRect(0, 0, g.width, g.height);
    const sw = 56, sh = 112, s = 1.0;
    sel.forEach((i, j) => {
      const x = 4 + j * (sw * s + 4.6), y = 22;
      gx.drawImage(pt ? patches : crops, i * cw, 0, cw, ch, x, y, sw * s, sh * s);
      gx.fillStyle = COL[E.meta[i].side]; gx.fillRect(x, y - 6, sw * s, 3);
      gx.font = '9px JetBrains Mono, monospace'; gx.fillStyle = '#767676'; gx.fillText(`f${E.meta[i].frame}`, x, y + sh * s + 12);
    });
    gx.font = '11px JetBrains Mono, monospace'; gx.fillStyle = '#444';
    gx.fillText(pt ? 'patch tokens: (16, 8, 384) → PCA(3) → RGB. Same colours = same features. Fighters, gloves and trunks separate from the ring.' : 'input crops, resized to 224 × 112 for the model', 4, 162);
    // full strip of all 258 below, tiny
    const n = E.n, tw = g.width / n;
    for (let j = 0; j < n; j++) { const i = E.order[j]; gx.drawImage(pt ? patches : crops, i * cw, 0, cw, ch, j * tw, g.height - 56, tw, 50); }
    gx.fillStyle = '#767676'; gx.fillText(`all ${n}, red then blue`, 4, 176);
  };
  document.querySelectorAll('input[name=rv]').forEach((r) => r.addEventListener('change', drawG)); drawG();

  // scatter
  const s = $('c5s'), sx = s.getContext('2d'), xs = E.xy.map((p) => p[0]), ys = E.xy.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const PX = (p) => [24 + (p[0] - x0) / (x1 - x0) * (s.width - 48), 24 + (1 - (p[1] - y0) / (y1 - y0)) * (s.height - 48)];
  let hov = -1;
  const drawS = () => {
    sx.fillStyle = '#fff'; sx.fillRect(0, 0, s.width, s.height);
    E.xy.forEach((p, i) => { const [x, y] = PX(p); sx.fillStyle = COL[E.meta[i].side]; sx.globalAlpha = 0.65; sx.beginPath(); sx.arc(x, y, 3.2, 0, 7); sx.fill(); });
    sx.globalAlpha = 1; sx.font = '10px JetBrains Mono, monospace'; sx.fillStyle = '#767676';
    sx.fillText(`PC1 ${(E.explained[0] * 100).toFixed(0)}% var →`, s.width - 120, s.height - 8); sx.fillText(`↑ PC2 ${(E.explained[1] * 100).toFixed(0)}%`, 6, 14);
    if (hov >= 0) {
      const [x, y] = PX(E.xy[hov]); sx.strokeStyle = '#111'; sx.lineWidth = 2; sx.beginPath(); sx.arc(x, y, 7, 0, 7); sx.stroke();
      const bx = x > s.width - 80 ? x - 70 : x + 12, by = Math.min(Math.max(4, y - 60), s.height - 120);
      sx.drawImage(crops, hov * cw, 0, cw, ch, bx, by, 56, 112); sx.strokeStyle = COL[E.meta[hov].side]; sx.strokeRect(bx, by, 56, 112);
    }
  };
  s.addEventListener('mousemove', (ev) => {
    const r = s.getBoundingClientRect(), mx = (ev.clientX - r.left) / r.width * s.width, my = (ev.clientY - r.top) / r.height * s.height;
    let best = -1, bd = 400;
    E.xy.forEach((p, i) => { const [x, y] = PX(p), dd = (x - mx) ** 2 + (y - my) ** 2; if (dd < bd) { bd = dd; best = i; } });
    if (best !== hov) { hov = best; drawS(); hover(best); }
  });
  drawS();

  // similarity matrix
  const m = $('c5m'), mx = m.getContext('2d'), n = E.n, id = mx.createImageData(n, n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = E.sim[i][j], t = Math.max(0, Math.min(1, (v - 0.0) / 1.0)), c = Math.round(255 * (1 - t) ** 1.4), o = 4 * (i * n + j);
    id.data[o] = c; id.data[o + 1] = c; id.data[o + 2] = c; id.data[o + 3] = 255;
  }
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = n; tmp.getContext('2d').putImageData(id, 0, 0);
  mx.imageSmoothingEnabled = false; mx.drawImage(tmp, 0, 0, m.width, m.height);
  const nr = E.order.filter((i) => E.meta[i].side === 'red').length, b = nr / n * m.width;
  mx.strokeStyle = RED; mx.lineWidth = 2; mx.strokeRect(1, 1, b - 2, b - 2); mx.strokeStyle = BLUE; mx.strokeRect(b + 1, b + 1, m.width - b - 2, m.height - b - 2);

  function hover(i) {
    const e = E.emb_preview[i], mt = E.meta[i];
    $('h5').innerHTML = `<div style="width:100%"><span class="${mt.side[0]}">● ${mt.side}</span> frame ${mt.frame} · emb[${i}][:64] of 512 (unit norm)<canvas id="bc5" width="640" height="90" style="width:100%;max-width:640px;display:block;margin-top:6px"></canvas></div>`;
    const c = $('bc5'), x = c.getContext('2d'), w = c.width / e.length, mid = c.height / 2;
    x.fillStyle = '#eee'; x.fillRect(0, mid, c.width, 1);
    e.forEach((v, k) => { const h = Math.min(mid - 2, Math.abs(v) * 260); x.fillStyle = v >= 0 ? '#222' : '#999'; x.fillRect(k * w + 1, v >= 0 ? mid - h : mid + 1, w - 2, h); });
  }
  hover(sel[0]);
  $('reidnote').textContent = `Mean cosine similarity: same fighter ${E.same_mean.toFixed(2)}, other fighter ${E.diff_mean.toFixed(2)}. That gap is small on its own: same lights, same ring, bodies half-hidden in clinches, and that's exactly where swaps happen. The tracker doesn't rely on appearance alone. It fuses this score with motion (OC-SORT), and the lock step decides each track's corner over the whole round at once rather than frame by frame.`;
}

// ---------------------------------------------------------------- 6. round
function section6(R) {
  const c = $('c6'), ctx = c.getContext('2d'), T = R.frames, X = (f) => 30 + f / T * (c.width - 40);
  ctx.font = '10px JetBrains Mono, monospace';
  SIDES.forEach((side, r) => {
    const y0 = 10 + r * 64, base = y0 + 54;
    ctx.fillStyle = '#767676'; ctx.fillText(side, 0, base - 20);
    ctx.strokeStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(30, base); ctx.lineTo(c.width - 10, base); ctx.stroke();
    for (const e of R.events.filter((e) => e.side === side)) {
      const h = 6 + e.p_landed * 42, x = X(e.frame);
      ctx.strokeStyle = COL[side]; ctx.fillStyle = COL[side];
      if (e.landed) ctx.fillRect(x - 1.5, base - h, 3, h); else { ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, base - h, 3, h); }
    }
  });
  for (let s = 0; s <= 180; s += 30) { ctx.fillStyle = '#999'; ctx.fillText(`${s}s`, X(s * FPS) - 8, c.height - 2); }
  const C = R.feed.corners;
  const rows = [['thrown', 'thrown'], ['landed', 'landed'], ['partial', 'partial'], ['head', 'head'], ['body', 'body'], ['power', 'power punches'], ['power_landed_model', 'power landed']];
  $('stats6').innerHTML = `<table><tr><th></th><th class="num r">red</th><th class="num b">blue</th></tr>${rows.map(([k, nm]) => `<tr><td>${nm}</td><td class="num mono">${C.red[k]}</td><td class="num mono">${C.blue[k]}</td></tr>`).join('')}<tr><td>P(red wins round), at the bell</td><td class="num mono" colspan="2">${R.feed.p_red}</td></tr></table>`;
  const b = $('c6b'), bx = b.getContext('2d'), stages = Object.keys(R.stats[0].stages_s);
  const pal = ['#222', '#555', '#888', RED, '#bbb', '#ddd', BLUE, '#6a9'];
  const maxS = 20, bw = (b.width - 160) / R.stats.length;
  bx.font = '10px JetBrains Mono, monospace';
  R.stats.forEach((s, i) => {
    let y = b.height - 20;
    stages.forEach((k, j) => { const h = s.stages_s[k] / maxS * (b.height - 40); bx.fillStyle = pal[j]; bx.fillRect(30 + i * bw, y - h, bw - 6, h); y -= h; });
    bx.fillStyle = '#767676'; bx.fillText(`${s.segment}`, 30 + i * bw + bw / 2 - 6, b.height - 6);
  });
  bx.setLineDash([3, 3]); bx.strokeStyle = '#999'; const y20 = b.height - 20 - (b.height - 40); bx.beginPath(); bx.moveTo(30, y20); bx.lineTo(b.width - 150, y20); bx.stroke(); bx.setLineDash([]);
  bx.fillStyle = '#767676'; bx.fillText('20 s (real time)', 30, y20 - 4); bx.fillText('s', 4, b.height - 20);
  stages.forEach((k, j) => { bx.fillStyle = pal[j]; bx.fillRect(b.width - 120, 14 + j * 20, 10, 10); bx.fillStyle = '#444'; bx.fillText(k, b.width - 104, 23 + j * 20); });
}

main();
