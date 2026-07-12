import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const providers = ["minimax.mp3", "doubao.mp3", "mimo.wav", "stepaudio.mp3", "qwen3.wav", "tencent.mp3", "baidu.mp3", "iflytek.mp3"];
const scenes = JSON.parse(fs.readFileSync(path.join(root, "benchmark", "visual-novel-scenes.json"), "utf8"));
const missing = [];
for (const scene of scenes) for (const file of providers) {
  const target = path.join(root, "docs", "voice", scene.id, file);
  if (!fs.existsSync(target) || fs.statSync(target).size < 1000) missing.push(path.relative(root, target));
}
if (missing.length) throw new Error(`Missing or empty audio:\n${missing.join("\n")}`);

const finalistProviders = ["mimo.wav", "doubao.mp3", "stepaudio.mp3"];
const finalistScenes = JSON.parse(fs.readFileSync(path.join(root, "benchmark", "finalists-scenes.json"), "utf8"));
for (const scene of finalistScenes) for (const file of finalistProviders) {
  const target = path.join(root, "docs", "finalists-voice", scene.id, file);
  if (!fs.existsSync(target) || fs.statSync(target).size < 1000) missing.push(path.relative(root, target));
}
if (missing.length) throw new Error(`Missing or empty audio:\n${missing.join("\n")}`);

const textFiles = ["README.md", "README.zh-CN.md", "CONTRIBUTING.md", "SECURITY.md", "docs/index.html", "docs/finalists.html", "docs/community-config.js", "docs/community.js", "docs/finalists.js", "docs/finalists-community.js", "benchmark/visual-novel-report.json", "benchmark/finalists-report.json", "benchmark/finalists-scenes.json"];
const secretPatterns = [/sk-[A-Za-z0-9_-]{16,}/, /sb_secret_[A-Za-z0-9_-]+/, /Bearer\s+[A-Za-z0-9._~-]{16,}/i, /(API_KEY|SECRET_KEY|ACCESS_TOKEN)\s*=\s*\S+/];
for (const file of textFiles) {
  const content = fs.readFileSync(path.join(root, file), "utf8");
  for (const pattern of secretPatterns) if (pattern.test(content)) throw new Error(`Potential credential in ${file}`);
}
console.log(`OK: ${scenes.length * providers.length + finalistScenes.length * finalistProviders.length} audio files; no credential patterns detected.`);
