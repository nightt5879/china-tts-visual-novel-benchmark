import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const scenes = JSON.parse(fs.readFileSync(path.join(root, "benchmark", "finalists-scenes.json"), "utf8"));
const requested = process.argv[2];
const complete = (scene) => ["mimo.wav", "doubao.mp3", "stepaudio.mp3"].every((file) => {
  const target = path.join(root, "docs", "finalists-voice", scene.id, file);
  return fs.existsSync(target) && fs.statSync(target).size > 1000;
});
const selected = requested
  ? scenes.filter((scene) => scene.id === requested)
  : scenes.filter((scene) => process.env.BENCH_FORCE === "1" || !complete(scene));

if (requested && !selected.length) throw new Error(`Unknown finalist scene: ${requested}`);
if (!selected.length) {
  console.log("All finalist audio files already exist. Use BENCH_FORCE=1 to regenerate.");
  process.exit(0);
}

for (const scene of selected) {
  console.log(`\n=== FINALISTS ${scene.title} / ${scene.role} ===`);
  const run = spawnSync(process.execPath, [path.join(root, "runner", "generate-configured.mjs")], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      BENCH_ONLY: "mimo,doubao,stepaudio",
      BENCH_SCENE_ID: scene.id,
      BENCH_TEXT: scene.text,
      BENCH_DIRECTION: scene.direction,
      BENCH_DOUBAO_CONTEXT: scene.prompts.doubaoContext,
      BENCH_MIMO_INSTRUCTION: scene.prompts.mimoInstruction,
      BENCH_STEP_INSTRUCTION: scene.prompts.stepInstruction,
      BENCH_STEP_INPUT: scene.prompts.stepInput,
      BENCH_GENDER: scene.gender,
      BENCH_EMOTION: scene.emotion,
      BENCH_VOICE_ROOT: path.join("docs", "finalists-voice"),
      BENCH_STATUS_ROOT: path.join("benchmark", "finalists-status"),
    },
  });
  if (run.status !== 0) process.exitCode = run.status || 1;
}
