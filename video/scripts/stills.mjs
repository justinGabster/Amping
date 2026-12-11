// Render preview stills at chosen moments, to check layouts without a full render.
// Usage: node scripts/stills.mjs [sceneId ...]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const timeline = JSON.parse(fs.readFileSync(path.join(root, "src/data/timeline.json"), "utf8"));
const only = process.argv.slice(2);
const outDir = path.join(root, "out/stills");
fs.mkdirSync(outDir, { recursive: true });

const shots = [];
for (const s of timeline.scenes) {
  if (only.length && !only.includes(s.id)) continue;
  const starts = s.sentences.map((x) => x.start);
  // one frame late in each sentence, so phase content has animated in
  s.sentences.forEach((x, i) => {
    const next = starts[i + 1] ?? s.durationInFrames;
    shots.push({ id: `${s.id}_${String(i).padStart(2, "0")}`, frame: s.from + Math.min(next - 5, x.end) });
  });
}

const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts") });
const composition = await selectComposition({ serveUrl, id: "Amping" });
for (const shot of shots) {
  await renderStill({ composition, serveUrl, frame: shot.frame, output: path.join(outDir, `${shot.id}.jpg`), imageFormat: "jpeg", jpegQuality: 70, scale: 0.5 });
  process.stdout.write(`${shot.id} `);
}
console.log(`\n${shots.length} stills in ${outDir}`);
