// CARLO circular road + the learned greedy Q policy, ported from ring_qlearn.py.
const $ = (id) => document.getElementById(id);
const COLORS = ['#e02020', '#2060e0', '#20a050', '#e0a020'];
let P, G;
const digitize = (x, b) => { let k = 0; while (k < b.length && x >= b[k]) k++; return k; };   // numpy.digitize, right=False

function corners(c) {
  const co = Math.cos(c.h), si = Math.sin(c.h), L = P.car[0] / 2, W = P.car[1] / 2;
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [c.x + co * a * L - si * b * W, c.y + si * a * L + co * b * W]);
}
function wallHit(c) {
  return corners(c).some(([x, y]) => { const r = Math.hypot(x - 60, y - 60); return r < P.r_in || r > P.r_out; });
}
function carHit(a, b) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > P.car[0] * 1.2) return false;
  const ka = corners(a), kb = corners(b);
  for (const h of [a.h, b.h]) for (const ax of [[Math.cos(h), Math.sin(h)], [-Math.sin(h), Math.cos(h)]]) {
    const pa = ka.map((p) => p[0] * ax[0] + p[1] * ax[1]), pb = kb.map((p) => p[0] * ax[0] + p[1] * ax[1]);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}
function tick(c, steer, acc) {      // CARLO entities.Entity.tick, kinematic bicycle model
  const lr = P.car[0] / 2, beta = Math.atan(0.5 * Math.tan(steer));
  const nv = Math.min(c.vmax, Math.max(0, c.v + (acc - P.friction) * P.dt));
  const nh = c.h + ((c.v + nv) / lr) * Math.sin(beta) * P.dt / 2;
  const ang = (c.h + nh) / 2 + beta;
  c.x += (c.v + nv) * Math.cos(ang) * P.dt / 2; c.y += (c.v + nv) * Math.sin(ang) * P.dt / 2;
  c.h = ((nh % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); c.v = nv;
}
function observe(cars) {
  const mid = (P.r_in + P.r_out) / 2;
  return cars.map((c, i) => {
    const r = Math.hypot(c.x - 60, c.y - 60), th = Math.atan2(c.y - 60, c.x - 60), off = r - mid;
    const vr = c.pr == null ? 0 : (r - c.pr) / P.dt;
    let gap = Infinity, j = -1;
    cars.forEach((o, k) => { if (k === i) return; const t2 = Math.atan2(o.y - 60, o.x - 60); let d = (t2 - th) % (2 * Math.PI); if (d < 0) d += 2 * Math.PI; if (d * r < gap) { gap = d * r; j = k; } });
    const dlat = (Math.hypot(cars[j].x - 60, cars[j].y - 60) - mid) - off, lane = dlat < -1.8 ? 0 : dlat > 1.8 ? 2 : 1;
    let s = digitize(off, P.off_b); s = s * 7 + digitize(vr, P.vr_b); s = s * 3 + digitize(c.v / c.vmax, P.sp_b); s = s * 4 + digitize(gap, P.gap_b); s = s * 3 + lane;
    return { s, r, off, vr, gap, lane };
  });
}
function reset() {
  const base = Math.random() * 2 * Math.PI;
  return Array.from({ length: P.ncar }, (_, i) => {
    const lane = P.lanes[Math.random() < 0.5 ? 0 : 1], th = base + i * 2 * Math.PI / P.ncar + (Math.random() - 0.5) * 0.5;
    const vmax = 5 + Math.random() * 9;
    return { x: 60 + lane * Math.cos(th), y: 60 + lane * Math.sin(th), h: th + Math.PI / 2, v: vmax * 0.5, vmax, pr: null, crash: false };
  });
}

let cars, t = 0, done = false, paused = false, runs = 0, clean = 0;
function draw(ctx, obs, acts) {
  const S = ctx.canvas.width, k = S / 120 * 1.55, X = (x) => (x - 60) * k + S / 2, Y = (y) => S / 2 - (y - 60) * k;
  ctx.fillStyle = '#ccc'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#808080'; ctx.beginPath(); ctx.arc(S / 2, S / 2, P.r_out * k, 0, 7); ctx.fill();
  ctx.fillStyle = '#ccc'; ctx.beginPath(); ctx.arc(S / 2, S / 2, P.r_in * k, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; const rm = (P.r_in + 3.5 + 0.25) * k;
  for (let i = 0; i < 50; i++) { ctx.beginPath(); ctx.arc(S / 2, S / 2, rm, -2 * Math.PI * (i + 0.5) / 50, -2 * Math.PI * i / 50); ctx.stroke(); }
  cars.forEach((c, i) => { const p = corners(c); ctx.fillStyle = c.crash ? '#000' : COLORS[i]; ctx.beginPath(); p.forEach(([x, y], j) => (j ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.fill(); });
  ctx.fillStyle = '#333'; ctx.font = '12px JetBrains Mono, monospace'; ctx.fillText(`t = ${(t * P.dt).toFixed(1)} s / 60 s`, 10, S - 12);
  if (done) { ctx.font = '600 16px JetBrains Mono, monospace'; ctx.fillStyle = cars.some((c) => c.crash) ? '#b00' : '#060'; ctx.fillText(cars.some((c) => c.crash) ? 'collision' : '60 s, no contact', 10, 22); }
  if (obs) {
    const L = ['car  cruise  speed  lane_off  v_radial  gap_ahead  state  action (steer adj, throttle)'];
    obs.forEach((o, i) => { const a = acts[i]; L.push(`${['red  ', 'blue ', 'green', 'amber'][i]} ${cars[i].vmax.toFixed(1).padStart(5)}  ${cars[i].v.toFixed(1).padStart(5)}  ${o.off.toFixed(2).padStart(7)}  ${o.vr.toFixed(2).padStart(8)}  ${(o.gap === Infinity ? '-' : o.gap.toFixed(1)).padStart(9)}  ${String(o.s).padStart(5)}  ${String(a).padStart(2)} (${P.steer[Math.floor(a / 3)] >= 0 ? '+' : ''}${P.steer[Math.floor(a / 3)].toFixed(2)}, ${(P.throttle[a % 3] * 10).toFixed(0)} m/s²)`); });
    $('obs').textContent = L.join('\n');
  }
}
function step() {
  const obs = observe(cars), acts = obs.map((o) => (G[o.s] === 255 ? 0 : G[o.s]));
  cars.forEach((c, i) => { c.pr = obs[i].r; tick(c, P.steer0 + P.steer[Math.floor(acts[i] / 3)], P.throttle[acts[i] % 3] * 10); });
  cars.forEach((c, i) => { if (wallHit(c)) c.crash = true; cars.forEach((o, j) => { if (j > i && carHit(c, o)) { c.crash = o.crash = true; } }); });
  t++;
  if (cars.some((c) => c.crash) || t >= P.steps) { done = true; runs++; if (!cars.some((c) => c.crash)) clean++; $('simstat').textContent = `this session: ${clean} / ${runs} runs clean`; setTimeout(() => { if (done) newRun(); }, 1800); }
  return [obs, acts];
}
function newRun() { cars = reset(); t = 0; done = false; }

async function main() {
  P = await fetch('policy.json').then((r) => r.json());
  G = new Uint8Array(await fetch('policy.bin').then((r) => r.arrayBuffer()));
  const ctx = $('sim').getContext('2d');
  newRun();
  let last = 0;
  const loop = (ts) => {
    const fast = $('fast').checked, period = fast ? 25 : 100;
    if (!paused && !done && ts - last >= period) {
      let o; for (let k = 0; k < (fast ? 4 : 1) && !done; k++) o = step();
      draw(ctx, ...o); last = ts;
    } else if (done || paused) draw(ctx);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  $('reset').onclick = newRun;
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'play' : 'pause'; };

  // training curve
  const c = $('curve'), x = c.getContext('2d'), cu = P.curve, n = cu[cu.length - 1].episodes;
  const X = (e) => 40 + e / n * (c.width - 60), Y = (v) => c.height - 30 - v * (c.height - 50);
  x.font = '10px JetBrains Mono, monospace'; x.strokeStyle = '#ddd'; x.fillStyle = '#888';
  for (let v = 0; v <= 1.001; v += 0.25) { x.beginPath(); x.moveTo(40, Y(v)); x.lineTo(c.width - 20, Y(v)); x.stroke(); x.fillText(`${(v * 100).toFixed(0)}%`, 4, Y(v) + 3); }
  x.fillText(`${(n / 1000).toFixed(0)}k episodes →`, c.width - 120, c.height - 8);
  [['eval_success', '#222', 'greedy eval (128 fresh runs)'], ['train_success', '#aaa', 'training runs (ε-greedy)']].forEach(([k, col, nm], j) => {
    x.strokeStyle = col; x.lineWidth = 1.6; x.beginPath(); cu.forEach((p, i) => (i ? x.lineTo(X(p.episodes), Y(p[k])) : x.moveTo(X(p.episodes), Y(p[k])))); x.stroke();
    x.fillStyle = col; x.fillRect(50, 14 + j * 16, 10, 3); x.fillText(nm, 66, 18 + j * 16);
  });
  x.strokeStyle = '#c33'; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(40, Y(P.random_policy)); x.lineTo(c.width - 20, Y(P.random_policy)); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#c33'; x.fillText('random policy', c.width - 110, Y(P.random_policy) - 4);
  $('curvecap').textContent = 'Share of 60-second runs in which none of the 4 cars touched a wall or another car. Tabular Q-learning with this much state aliasing is noisy, so the shipped table is the best greedy checkpoint.';
  $('result').innerHTML = `<b>${(P.collision_free * 100).toFixed(1)}%</b> of ${P.runs} fresh 60-second runs had no contact at all across all ${P.ncar} cars (the random policy: ${(P.random_policy * 100).toFixed(1)}%). The table visited ${P.visited_states.toLocaleString()} of ${P.states.toLocaleString()} states.`;
  $('gifcap').textContent = `The learned policy on seed ${P.clean_seed}, the first clean run counting up from seed 0, at 4× speed in CARLO colours.`;
}
main();
