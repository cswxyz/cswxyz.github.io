// The overlay clips. On the project page: a picker under the video. On the home page: plays them one after another.
const FIGHTS = [
  { id: 'haney-loma', file: 'overlay-haney-loma-side.mp4', poster: 'poster-haney-loma-side.jpg', label: 'Haney–Lomachenko, R10',
    cap: 'Haney vs Lomachenko, round 10, 1:25 to 1:11 on the clock: Haney lands to the body, then a hook and a heavy right straight upstairs.' },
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
  if (grid && FIGHTS.length > 1) {
    FIGHTS.forEach((f, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<img src="${base + f.poster}" alt="" loading="lazy"><span>${f.label}</span>`;
      b.onclick = () => show(i, true);
      grid.appendChild(b);
    });
    v.loop = true;
  } else if (!grid) {
    v.loop = FIGHTS.length < 2;            // home: cycle through the clips, or loop the only one
    v.addEventListener('ended', () => show((k + 1) % FIGHTS.length, true));
  }
  show(0, false);
})();
