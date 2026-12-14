// The overlay clips. On the project page: a picker under the video. On the home page: plays them one after another.
const FIGHTS = [
  { id: 'canelo', file: 'overlay.mp4', poster: 'poster.jpg', label: 'Canelo–GGG II, R4',
    cap: 'Canelo vs GGG II, round 4, 2:20 to 2:05 on the clock, the round\'s busiest 15 s.' },
  { id: 'bivol', file: 'fight_bivol.mp4', poster: 'fight_bivol.jpg', label: 'Beterbiev–Bivol II, R12',
    cap: 'Beterbiev vs Bivol II, round 12, 2:35 to 2:20 on the clock, the round\'s busiest 15 s.' },
  { id: 'haney', file: 'fight_haney.mp4', poster: 'fight_haney.jpg', label: 'Haney–Loma, R10',
    cap: 'Haney vs Lomachenko, round 10, 2:05 to 1:50 on the clock, the round\'s busiest 15 s.' },
];

(function () {
  const v = document.getElementById('fightvid');
  if (!v) return;
  const base = v.dataset.base || '';
  const cap = document.getElementById('fightcap');
  const grid = document.getElementById('fightgrid');
  let k = 0;
  function show(i, play) {
    k = i;
    const f = FIGHTS[i];
    v.poster = base + f.poster;
    v.src = base + f.file;
    if (cap) cap.textContent = f.cap + ' ' + (cap.dataset.tail || '');
    if (grid) [...grid.children].forEach((b, j) => b.classList.toggle('on', j === i));
    if (play) v.play().catch(() => {});
  }
  if (grid) {
    FIGHTS.forEach((f, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<img src="${base + f.poster}" alt="" loading="lazy"><span>${f.label}</span>`;
      b.onclick = () => show(i, true);
      grid.appendChild(b);
    });
    v.loop = true;
  } else {
    v.loop = false;                       // home: cycle through all three
    v.addEventListener('ended', () => show((k + 1) % FIGHTS.length, true));
  }
  show(0, false);
})();
