# cswxyz.github.io

Static portfolio, no build step: plain HTML, CSS and canvas JS.

- `/` projects, laid out like a blog front page
- `/tracer/` The punch-detection project's data rendered in the browser: frames + tracks, what the detector reads (heatmaps, blank-it-out tests), spotter tube tensors and per-frame probabilities, contact clips, DINOv2 re-ID patch tokens / embeddings / similarity, round stats
- `/rl/` multi-agent tabular Q-learning on CARLO's circular road, running live in the browser
- `/guitar/` the Fender classifier as a TF.js graph model (uint8 weights), classifying in the browser

Run locally: `python3 -m http.server` and open http://localhost:8000.
