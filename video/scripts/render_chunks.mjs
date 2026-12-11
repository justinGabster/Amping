// Render the video (no audio) in resumable chunks, then join them.
// A failed chunk can be re-run without redoing the others: finished chunks are skipped.
// Usage: node scripts/render_chunks.mjs [numberOfChunks=4]
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "out", "chunks");
fs.mkdirSync(outDir, { recursive: true });
const n = Number(process.argv[2] ?? 4);

const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts") });
const composition = await selectComposition({ serveUrl, id: "Amping" });
const total = composition.durationInFrames;
const size = Math.ceil(total / n);

const files = [];
for (let i = 0; i < n; i++) {
  const start = i * size;
  const end = Math.min(total - 1, (i + 1) * size - 1);
  const file = path.join(outDir, `chunk_${i}.mp4`);
  files.push(file);
  if (fs.existsSync(file) && fs.existsSync(file + ".done")) {
    console.log(`chunk ${i} already done, skipping`);
    continue;
  }
  let last = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 20,
    jpegQuality: 92,
    muted: true,
    frameRange: [start, end],
    outputLocation: file,
    overwrite: true,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= last + 5) {
        last = pct;
        console.log(`chunk ${i + 1}/${n} (frames ${start}-${end}): ${pct}%`);
      }
    },
  });
  fs.writeFileSync(file + ".done", "");
}

const list = path.join(outDir, "list.txt");
fs.writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", path.join(root, "out", "video_only.mp4")], {
  stdio: "inherit",
});
console.log("Wrote out/video_only.mp4");
