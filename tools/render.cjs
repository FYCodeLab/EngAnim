// One-command render, no Remotion needed (ffmpeg + librsvg rasterise the SVG frames).
//   node tools/render.cjs scenes/demo.cjs                 stills + contact sheet
//   node tools/render.cjs scenes/demo.cjs --mp4           + MP4 at 30 fps
//   node tools/render.cjs scenes/demo.cjs --at 1,3,5,9    stills at those seconds
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const scenePath = process.argv[2] || 'scenes/demo.cjs';
const args = process.argv.slice(3);
const root = path.resolve(__dirname, '..');
const scene = require(path.resolve(root, scenePath));
const name = path.basename(scenePath, '.cjs');
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, { recursive: true });
const fontsConf = path.join(outDir, 'fonts.conf');
fs.writeFileSync(fontsConf, `<?xml version="1.0"?><fontconfig><dir>${path.join(root, 'lib/fonts')}</dir><dir>/usr/share/fonts</dir><cachedir>${path.join(outDir, 'font-cache')}</cachedir></fontconfig>`);
const ffmpegEnv = { ...process.env, FONTCONFIG_FILE: fontsConf };
const atArg = args.find((a) => a.startsWith('--at'));
const times = atArg
  ? atArg.split('=')[1].split(',').map(Number)
  : [0.08, 0.28, 0.5, 0.72, 0.93].map((f) => +(scene.duration * f).toFixed(2));

// Stills
const stills = times.map((t) => {
  const svg = path.join(outDir, `${name}-${t}s.svg`);
  const png = path.join(outDir, `${name}-${t}s.png`);
  fs.writeFileSync(svg, scene.scene(t));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', svg, '-vf', 'scale=540:-1', png], { env: ffmpegEnv });
  console.log('still ', png);
  return png;
});

// Contact sheet (all stills side by side)
if (stills.length > 1) {
  const contact = path.join(outDir, `${name}-contact.png`);
  const inputs = stills.flatMap((p) => ['-i', p]);
  const filter = stills.map((_, i) => `[${i}:v]`).join('') + `hstack=inputs=${stills.length}`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, contact], { env: ffmpegEnv });
  console.log('contact', contact);
}

// MP4
if (args.includes('--mp4')) {
  const fps = 30;
  const framesDir = path.join(outDir, `${name}-frames`);
  fs.mkdirSync(framesDir, { recursive: true });
  const n = Math.round(scene.duration * fps);
  for (let i = 0; i < n; i++) {
    fs.writeFileSync(path.join(framesDir, String(i).padStart(4, '0') + '.svg'), scene.scene(i / fps));
  }
  const mp4 = path.join(outDir, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps),
    '-i', path.join(framesDir, '%04d.svg'),
    '-vf', 'scale=720:1280', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20',
    '-movflags', '+faststart', mp4], { env: ffmpegEnv });
  fs.rmSync(framesDir, { recursive: true, force: true });
  console.log('mp4   ', mp4, `(${n} frames)`);
}
