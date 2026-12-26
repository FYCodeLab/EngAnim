// Builds preview.html: a single self-contained page (engine + scene inlined)
// with play/pause, scrub, speed and PNG snapshot. Open it on phone or desktop.
//   node tools/build-preview.cjs [scenes/demo.cjs]
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const scenePath = process.argv[2] || 'scenes/demo.cjs';
const engine = fs.readFileSync(path.join(root, 'lib/engine.cjs'), 'utf8');
const sceneCode = fs.readFileSync(path.join(root, scenePath), 'utf8');
// Inline any component packs the scene requires (editorial, esp32c3, bio…)
// after the engine, so their components register before the scene runs.
// In the browser they take the root.Engine branch; the scene's own
// require() stub below then hands back the same engine object.
const packs = [...sceneCode.matchAll(/require\(['"]\.\.\/lib\/([\w-]+)\.cjs['"]\)/g)]
  .map((m) => m[1])
  .filter((name, i, all) => name !== 'engine' && all.indexOf(name) === i)
  .map((name) => fs.readFileSync(path.join(root, 'lib', `${name}.cjs`), 'utf8'));
const scene = require(path.resolve(root, scenePath));
const fontB64 = (f) => fs.readFileSync(path.join(root, 'lib/fonts', f)).toString('base64');

const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Component Engine — preview</title>
<style>
  body{margin:0;background:#0b1e24;color:#e6f2f0;font-family:system-ui,sans-serif;
       display:flex;flex-direction:column;align-items:center;gap:12px;padding:14px;box-sizing:border-box}
  #stage{width:min(92vw, calc((100dvh - 170px) * ${scene.width} / ${scene.height}));aspect-ratio:${scene.width}/${scene.height};
         border-radius:18px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.5);background:#000}
  #stage svg{width:100%;height:100%;display:block}
  .bar{display:flex;gap:10px;align-items:center;width:min(92vw,560px)}
  button{background:#0e7c66;color:#fff;border:0;border-radius:999px;padding:10px 18px;font-size:16px;cursor:pointer}
  button:active{transform:scale(.96)}
  input[type=range]{flex:1;accent-color:#22d3ee;height:32px}
  #time{font-variant-numeric:tabular-nums;min-width:92px;text-align:right}
  select{background:#12333d;color:#fff;border:1px solid #2b5563;border-radius:999px;padding:9px 12px;font-size:15px}
  small{opacity:.65}
</style></head><body>
<div id="stage"></div>
<div class="bar">
  <button id="play">▶ Lire</button>
  <input id="scrub" type="range" min="0" max="${scene.duration}" step="0.033" value="0">
  <span id="time">0.0 / ${scene.duration}s</span>
</div>
<div class="bar">
  <select id="speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
  <button id="snap">📷 PNG</button>
  <small>Scrub to inspect any frame — same code as the render.</small>
</div>
<script>${engine}</script>
${packs.map((code) => `<script>${code}</script>`).join('\n')}
<script>
  const module = { exports: {} };
  const require = () => window.Engine;
  ${sceneCode}
  const SCENE = module.exports;
  const stage = document.getElementById('stage');
  const scrub = document.getElementById('scrub');
  const timeEl = document.getElementById('time');
  const playBtn = document.getElementById('play');
  let t = 0, playing = false, last = null;
  function draw() {
    stage.innerHTML = SCENE.scene(t);
    scrub.value = t;
    timeEl.textContent = t.toFixed(1) + ' / ' + SCENE.duration + 's';
  }
  function loop(now) {
    if (!playing) return;
    if (last !== null) {
      t += (now - last) / 1000 * parseFloat(document.getElementById('speed').value);
      if (t >= SCENE.duration) t = 0;
      draw();
    }
    last = now;
    requestAnimationFrame(loop);
  }
  playBtn.onclick = () => {
    playing = !playing; last = null;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Lire';
    if (playing) requestAnimationFrame(loop);
  };
  scrub.oninput = () => { t = parseFloat(scrub.value); draw(); };
  document.getElementById('snap').onclick = () => {
    const blob = new Blob([SCENE.scene(t)], { type: 'image/svg+xml' });
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = SCENE.width; c.height = SCENE.height;
      c.getContext('2d').drawImage(img, 0, 0);
      const a = document.createElement('a');
      a.download = 'frame-' + t.toFixed(1) + 's.png';
      a.href = c.toDataURL('image/png'); a.click();
    };
    img.src = URL.createObjectURL(blob);
  };
  draw();
</script></body></html>`;

const out = path.join(root, 'preview.html');
fs.writeFileSync(out, html);
console.log('preview', out, `(${(html.length / 1024).toFixed(0)} KB, scene ${scenePath})`);
