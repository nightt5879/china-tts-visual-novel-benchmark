import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const scenes = JSON.parse(fs.readFileSync(path.join(root, "benchmark", "visual-novel-scenes.json"), "utf8"));
const selected = process.argv[2] ? scenes.filter((scene) => scene.id === process.argv[2]) : scenes;

for (const scene of selected) {
  console.log(`\n=== ${scene.title} / ${scene.role} ===`);
  const run = spawnSync(process.execPath, [path.join(root, "runner", "generate-configured.mjs")], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, BENCH_SCENE_ID: scene.id, BENCH_TEXT: scene.text, BENCH_DIRECTION: scene.direction, BENCH_GENDER: scene.gender, BENCH_EMOTION: scene.emotion },
  });
  if (run.status !== 0) process.exitCode = run.status || 1;
}
