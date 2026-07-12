import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import WebSocket from "ws";

const root = path.resolve(import.meta.dirname, "..");
const sceneId = process.env.BENCH_SCENE_ID || "warm-service";
const resolveFromRoot = (value) => path.isAbsolute(value) ? value : path.resolve(root, value);
const voiceRoot = resolveFromRoot(process.env.BENCH_VOICE_ROOT || path.join("docs", "voice"));
const voiceDir = path.join(voiceRoot, sceneId);
fs.mkdirSync(voiceDir, { recursive: true });

const envFile = resolveFromRoot(process.env.BENCH_ENV_FILE || ".env.local");
if (!fs.existsSync(envFile)) throw new Error(`Credential file not found: ${envFile}`);
const env = Object.fromEntries(fs.readFileSync(envFile, "utf8")
  .split(/\r?\n/).filter((x) => x && !x.startsWith("#") && x.includes("="))
  .map((x) => [x.slice(0, x.indexOf("=")), x.slice(x.indexOf("=") + 1)]));

const text = process.env.BENCH_TEXT || "您好，我已经查到您的订单了。包裹预计明天下午送达，不需要您重复提交。如果六点以后仍未收到，请在订单页面点一下“联系配送员”，我会继续帮您跟进。别着急，这件事我们一起处理。";
const direction = process.env.BENCH_DIRECTION || "语气温暖、耐心、可信，像专业客服安抚用户，语速适中。";
const doubaoContext = process.env.BENCH_DOUBAO_CONTEXT || `请按照以下导演要求演绎下面这句话：${direction}`;
const mimoInstruction = process.env.BENCH_MIMO_INSTRUCTION || direction;
const stepInstruction = process.env.BENCH_STEP_INSTRUCTION || direction;
const stepInput = process.env.BENCH_STEP_INPUT || text;
const gender = process.env.BENCH_GENDER === "male" ? "male" : "female";
const emotion = process.env.BENCH_EMOTION || "neutral";
const only = new Set((process.env.BENCH_ONLY || "").split(",").filter(Boolean));
const shouldRun = (id) => only.size === 0 || only.has(id);
const miniMaxEmotion = ["happy", "sad", "angry", "surprise", "neutral"].includes(emotion) ? emotion : "neutral";
const results = [];

async function attempt(name, fn) {
  const start = performance.now();
  try {
    const file = await fn();
    const ms = Math.round(performance.now() - start);
    results.push({ provider: name, ok: true, totalMs: ms, file: path.basename(file) });
    console.log(`[OK] ${name}: ${path.basename(file)} (${ms} ms)`);
  } catch (error) {
    const ms = Math.round(performance.now() - start);
    results.push({ provider: name, ok: false, totalMs: ms, error: String(error.message || error).slice(0, 300) });
    console.log(`[FAIL] ${name}: ${String(error.message || error).slice(0, 300)}`);
  }
}

async function jsonRequest(url, options) {
  const response = await fetch(url, { ...options, signal: options?.signal || AbortSignal.timeout(45000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.error?.message || body.base_resp?.status_msg || `HTTP ${response.status}`);
  return body;
}

if (env.MINIMAX_API_KEY && shouldRun("minimax")) await attempt("MiniMax", async () => {
  const body = await jsonRequest("https://api.minimaxi.com/v1/t2a_v2", {
    method: "POST", headers: { Authorization: `Bearer ${env.MINIMAX_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "speech-2.8-hd", text, stream: false, voice_setting: { voice_id: gender === "male" ? "male-qn-qingse" : "female-shaonv", speed: 1, vol: 1, pitch: 0, emotion: miniMaxEmotion }, audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 } }),
  });
  if (body.base_resp?.status_code !== 0 || !body.data?.audio) throw new Error(body.base_resp?.status_msg || "No audio returned");
  const file = path.join(voiceDir, "minimax.mp3"); fs.writeFileSync(file, Buffer.from(body.data.audio, "hex")); return file;
});

if (env.VOLCENGINE_API_KEY && shouldRun("doubao")) await attempt("Doubao TTS 2.0", async () => {
  const response = await fetch("https://openspeech.bytedance.com/api/v3/tts/unidirectional", {
    method: "POST",
    headers: {
      "X-Api-Key": env.VOLCENGINE_API_KEY,
      "X-Api-Resource-Id": "seed-tts-2.0",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      user: { uid: "voicebench-local" },
      req_params: {
        text,
        speaker: gender === "male" ? "zh_male_m191_uranus_bigtts" : "zh_female_vv_uranus_bigtts",
        model: "seed-tts-2.0-expressive",
        audio_params: { format: "mp3", sample_rate: 24000 },
        additions: JSON.stringify({ context_texts: [doubaoContext] }),
      },
    }),
  });
  const raw = Buffer.from(await response.arrayBuffer());
  if (!response.ok) throw new Error(raw.toString("utf8").slice(0, 300) || `HTTP ${response.status}`);
  const chunks = [];
  for (const line of raw.toString("utf8").split(/\r?\n/)) {
    const clean = line.trim().replace(/^data:\s*/, "");
    if (!clean || clean === "[DONE]") continue;
    try {
      const packet = JSON.parse(clean);
      if (packet.code && packet.code !== 0 && packet.code !== 20000000) throw new Error(packet.message || `Doubao code ${packet.code}`);
      const audio = packet.data || packet.audio || packet.result?.audio;
      if (typeof audio === "string" && audio) chunks.push(Buffer.from(audio, "base64"));
    } catch (error) {
      if (String(error.message).startsWith("Doubao")) throw error;
    }
  }
  if (!chunks.length) throw new Error(`No audio returned: ${raw.toString("utf8").slice(0, 220)}`);
  const file = path.join(voiceDir, "doubao.mp3");
  fs.writeFileSync(file, Buffer.concat(chunks));
  return file;
});

if (env.MIMO_API_KEY && shouldRun("mimo")) await attempt("Xiaomi MiMo V2.5", async () => {
  const body = await jsonRequest("https://api.xiaomimimo.com/v1/chat/completions", {
    method: "POST", headers: { "api-key": env.MIMO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "mimo-v2.5-tts", messages: [{ role: "user", content: mimoInstruction }, { role: "assistant", content: text }], audio: { format: "wav", voice: gender === "male" ? "苏打" : "冰糖" } }),
  });
  const audio = body.choices?.[0]?.message?.audio?.data;
  if (!audio) throw new Error("No audio returned");
  const file = path.join(voiceDir, "mimo.wav"); fs.writeFileSync(file, Buffer.from(audio, "base64")); return file;
});

if (env.STEP_API_KEY && shouldRun("stepaudio")) await attempt("StepAudio 2.5", async () => {
  const response = await fetch("https://api.stepfun.com/v1/audio/speech", { method: "POST", headers: { Authorization: `Bearer ${env.STEP_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: "stepaudio-2.5-tts", voice: gender === "male" ? "magnetic-voiced-male" : "elegantgentle-female", input: stepInput, instruction: stepInstruction, response_format: "mp3" }) });
  if (!response.ok) { const b = await response.json().catch(() => ({})); throw new Error(b.message || b.error?.message || `HTTP ${response.status}`); }
  const file = path.join(voiceDir, "stepaudio.mp3"); fs.writeFileSync(file, Buffer.from(await response.arrayBuffer())); return file;
});

if (env.DASHSCOPE_API_KEY && shouldRun("qwen3")) await attempt("Alibaba Qwen3-TTS", async () => {
  const response = await fetch("https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation", { method: "POST", headers: { Authorization: `Bearer ${env.DASHSCOPE_API_KEY}`, "Content-Type": "application/json", "X-DashScope-SSE": "enable" }, body: JSON.stringify({ model: "qwen3-tts-instruct-flash", input: { text, voice: gender === "male" ? "Ethan" : "Cherry", language_type: "Chinese", instructions: direction, optimize_instructions: true } }), signal: AbortSignal.timeout(60000) });
  const raw = await response.text();
  if (!response.ok) { let message = raw.slice(0, 300); try { const parsed = JSON.parse(raw); message = parsed.message || parsed.code || message; } catch {} throw new Error(message); }
  let finalPacket = null;
  for (const line of raw.split(/\r?\n/)) {
    const clean = line.trim().replace(/^data:\s*/, "");
    if (!clean || clean === "[DONE]") continue;
    try { const packet = JSON.parse(clean); if (packet.output?.audio?.url) finalPacket = packet; } catch {}
  }
  const url = finalPacket?.output?.audio?.url;
  if (!url) throw new Error(`No audio URL returned: ${raw.slice(0, 220)}`);
  const audioResponse = await fetch(url); if (!audioResponse.ok) throw new Error(`Audio download HTTP ${audioResponse.status}`);
  const file = path.join(voiceDir, "qwen3.wav"); fs.writeFileSync(file, Buffer.from(await audioResponse.arrayBuffer())); return file;
});

if (env.TENCENT_SECRET_ID && env.TENCENT_SECRET_KEY && shouldRun("tencent")) await attempt("Tencent Super-Natural TTS", async () => {
  const host = "tts.tencentcloudapi.com";
  const service = "tts";
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const payload = JSON.stringify({ Text: text, SessionId: crypto.randomUUID(), Volume: 0, Speed: 0, ProjectId: 0, ModelType: 1, VoiceType: gender === "male" ? 602004 : 602005, PrimaryLanguage: 1, SampleRate: 24000, Codec: "mp3", EnableSubtitle: false });
  const hashedPayload = crypto.createHash("sha256").update(payload).digest("hex");
  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:texttovoice\n`;
  const signedHeaders = "content-type;host;x-tc-action";
  const canonicalRequest = `POST\n/\n\n${canonicalHeaders}\n${signedHeaders}\n${hashedPayload}`;
  const credentialScope = `${date}/${service}/tc3_request`;
  const stringToSign = `TC3-HMAC-SHA256\n${timestamp}\n${credentialScope}\n${crypto.createHash("sha256").update(canonicalRequest).digest("hex")}`;
  const hmac = (key, value) => crypto.createHmac("sha256", key).update(value).digest();
  const secretDate = hmac(`TC3${env.TENCENT_SECRET_KEY}`, date);
  const secretService = hmac(secretDate, service);
  const secretSigning = hmac(secretService, "tc3_request");
  const signature = crypto.createHmac("sha256", secretSigning).update(stringToSign).digest("hex");
  const authorization = `TC3-HMAC-SHA256 Credential=${env.TENCENT_SECRET_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const body = await jsonRequest(`https://${host}`, { method: "POST", headers: { Authorization: authorization, "Content-Type": "application/json; charset=utf-8", Host: host, "X-TC-Action": "TextToVoice", "X-TC-Timestamp": String(timestamp), "X-TC-Version": "2019-08-23", "X-TC-Region": "ap-guangzhou" }, body: payload });
  if (body.Response?.Error) throw new Error(`${body.Response.Error.Code}: ${body.Response.Error.Message}`);
  if (!body.Response?.Audio) throw new Error("No audio returned");
  const file = path.join(voiceDir, "tencent.mp3");
  fs.writeFileSync(file, Buffer.from(body.Response.Audio, "base64"));
  return file;
});

if (env.BAIDU_API_KEY && env.BAIDU_SECRET_KEY && shouldRun("baidu")) await attempt("Baidu Large-Model TTS", async () => {
  const tokenBody = await jsonRequest(`https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${encodeURIComponent(env.BAIDU_API_KEY)}&client_secret=${encodeURIComponent(env.BAIDU_SECRET_KEY)}`, { method: "POST" });
  if (!tokenBody.access_token) throw new Error(tokenBody.error_description || tokenBody.error || "No access token returned");
  const form = new URLSearchParams({ tex: text, tok: tokenBody.access_token, cuid: "voicebench-local", ctp: "1", lan: "zh", spd: "5", pit: "5", vol: "5", per: gender === "male" ? "4193" : "4194", aue: "3", audio_ctrl: JSON.stringify({ sampling_rate: 24000 }), text_ctrl: JSON.stringify({ emo: emotion }) });
  const response = await fetch("https://tsn.baidu.com/text2audio", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form });
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok || !(response.headers.get("content-type") || "").startsWith("audio")) {
    let message = bytes.toString("utf8").slice(0, 300);
    try { const parsed = JSON.parse(message); message = `${parsed.err_no || ""} ${parsed.err_msg || message}`.trim(); } catch {}
    throw new Error(message || `HTTP ${response.status}`);
  }
  const file = path.join(voiceDir, "baidu.mp3");
  fs.writeFileSync(file, bytes);
  return file;
});

if (env.IFLYTEK_APP_ID && env.IFLYTEK_API_PASSWORD && shouldRun("iflytek")) await attempt("iFlytek Super-Human TTS", async () => {
  const audio = await new Promise((resolve, reject) => {
    const chunks = new Map();
    const ws = new WebSocket("wss://cbm01.cn-huabei-1.xf-yun.com/v1/private/mcd9m97e6", { headers: { "x-api-key": env.IFLYTEK_API_PASSWORD } });
    const timer = setTimeout(() => { ws.terminate(); reject(new Error("WebSocket timeout after 60 seconds")); }, 60000);
    ws.on("open", () => ws.send(JSON.stringify({
      header: { app_id: env.IFLYTEK_APP_ID, status: 2 },
      parameter: {
        oral: { oral_level: "mid", spark_assist: 1, stop_split: 0, remain: 1 },
        tts: { vcn: gender === "male" ? "x6_lingfeiyi_pro" : "x6_lingxiaoxuan_pro", speed: 48, volume: 50, pitch: 50, bgs: 0, reg: 0, rdn: 0, rhy: 0, audio: { encoding: "lame", sample_rate: 24000, channels: 1, bit_depth: 16, frame_size: 0 } },
      },
      payload: { text: { encoding: "utf8", compress: "raw", format: "plain", status: 2, seq: 0, text: Buffer.from(text, "utf8").toString("base64") } },
    })));
    ws.on("message", (raw) => {
      try {
        const packet = JSON.parse(raw.toString());
        if (packet.header?.code && packet.header.code !== 0) { clearTimeout(timer); ws.close(); reject(new Error(`${packet.header.code}: ${packet.header.message}`)); return; }
        const part = packet.payload?.audio;
        if (part?.audio) chunks.set(Number(part.seq || 0), Buffer.from(part.audio, "base64"));
        if (part?.status === 2 || packet.header?.status === 2) {
          clearTimeout(timer); ws.close(); resolve(Buffer.concat([...chunks.entries()].sort((a, b) => a[0] - b[0]).map(([, value]) => value)));
        }
      } catch (error) { clearTimeout(timer); ws.close(); reject(error); }
    });
    ws.on("error", (error) => { clearTimeout(timer); reject(error); });
    ws.on("close", () => { if (!chunks.size) { clearTimeout(timer); reject(new Error("WebSocket closed before audio was returned")); } });
  });
  if (!audio.length) throw new Error("No audio returned");
  const file = path.join(voiceDir, "iflytek.mp3");
  fs.writeFileSync(file, audio);
  return file;
});

const statusRoot = resolveFromRoot(process.env.BENCH_STATUS_ROOT || voiceRoot);
const statusDir = path.join(statusRoot, sceneId);
fs.mkdirSync(statusDir, { recursive: true });
fs.writeFileSync(path.join(statusDir, "generation-status.json"), JSON.stringify({ generatedAt: new Date().toISOString(), test: sceneId, text, direction, gender, emotion, results }, null, 2));
console.log(`\nResults: ${voiceDir}`);
