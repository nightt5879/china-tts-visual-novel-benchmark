import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "docs");
const report = JSON.parse(await readFile(resolve(root, "benchmark", "finalists-report.json"), "utf8"));
const rawScenes = JSON.parse(await readFile(resolve(root, "benchmark", "finalists-scenes.json"), "utf8"));
const scenes = rawScenes;
const data = { ...report, scenes };
const safeData = JSON.stringify(data).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e");

await mkdir(resolve(out, "data"), { recursive: true });
await copyFile(resolve(root, "web", "finalists.css"), resolve(out, "finalists.css"));
await copyFile(resolve(root, "web", "finalists.js"), resolve(out, "finalists.js"));
await copyFile(resolve(root, "web", "finalists-community.js"), resolve(out, "finalists-community.js"));
await writeFile(resolve(out, "data", "finalists-report.json"), `${JSON.stringify(data, null, 2)}\n`, "utf8");

try {
  await access(resolve(out, "community-config.js"));
} catch {
  await writeFile(resolve(out, "community-config.js"), 'window.COMMUNITY_VOTE_CONFIG = Object.freeze({"supabaseUrl":"","supabasePublishableKey":""});\n', "utf8");
}

const githubIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.23c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.2 1.78 1.2 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.57-.29-5.27-1.29-5.27-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.47.11-3.05 0 0 .97-.31 3.16 1.18a10.94 10.94 0 0 1 5.76 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.71 5.39-5.29 5.68.42.36.79 1.06.79 2.15v3.19c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z"/></svg>';
const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="社区票选前三名的国产中文 TTS API，在 16 个全新视觉小说场景中再次匿名竞技。">
  <title>${report.meta.title}</title>
  <link rel="stylesheet" href="finalists.css">
</head>
<body>
  <header class="top">
    <a class="brand" href="index.html"><b>声鉴</b><span>FINALISTS / BLIND ARENA</span></a>
    <nav><a href="#arena">16 场盲测</a><a href="#ranking">双榜单</a><a href="#method">Prompt 方法</a><a href="index.html">返回八强赛</a></nav>
    <div class="top-actions"><a class="github" href="https://github.com/nightt5879/china-tts-visual-novel-benchmark" target="_blank" rel="noopener noreferrer">${githubIcon}<span>GitHub</span></a><strong id="topProgress">0 / 16</strong></div>
  </header>
  <main>
    <section class="hero"><div class="wrap hero-grid"><div><span class="eyebrow">COMMUNITY TOP 3 / SECOND ROUND</span><h1>前三名，<br>再打一轮。</h1><p>首轮社区榜的前三名进入决赛。16 段全新视觉小说场景、48 段真实 API 音频；每场三个匿名声音必须排出 1 / 2 / 3 名。</p><div class="hero-actions"><a class="primary" href="#arena">开始决赛盲听</a><a href="index.html">查看首轮 8 模型总榜 →</a></div></div><div class="finalist-intro"><span>本轮固定入围</span>${report.providers.map((p, i) => `<article><i>0${i + 1}</i><div><b>${p.name}</b><small>${p.model}</small></div></article>`).join("")}<p>模型名单公开，但每一场 A / B / C 的对应关系都会为访客独立洗牌。</p></div></div><div class="wrap stats"><div><b>16</b><span>全新剧情场景</span></div><div><b>3</b><span>社区前三模型</span></div><div><b>48</b><span>本轮真实音频</span></div><div><b>3 / 2 / 1</b><span>每场积分</span></div></div></section>

    <section class="section dark" id="arena"><div class="wrap"><header class="section-head"><div><span>01 / FINALISTS ARENA</span><h2>更细的情绪，更难的台词</h2></div><p>每场给出同一份导演目标，再按各平台官方推荐的控制方式改写。生成耗时与模型身份均隐藏；评分关注潜台词、气口、局部转折与音色稳定。</p></header><div class="arena"><aside class="scene-tabs" id="sceneTabs"></aside><article class="brief"><header><span id="sceneIndex"></span><b id="sceneGender"></b></header><div><h3 id="sceneTitle"></h3><p class="role" id="sceneRole"></p><blockquote id="sceneText"></blockquote><section class="prompt"><span>DIRECTOR PROMPT / 导演指令</span><p id="sceneDirection"></p></section><details class="adapter-prompts"><summary>查看三家 API 的实际 Prompt 适配</summary><div id="promptAdapters"></div></details><p class="criteria"><b>本场判断重点</b><span id="sceneCriteria"></span></p></div></article><section class="candidates"><header><span>匿名声音</span><span>试听</span><span>排出 1 / 2 / 3</span></header><div id="candidateList"></div><footer><span id="voteHint">三个声音必须各占一个名次</span><button id="submitVote" disabled>保存本场排名</button></footer></section></div></div></section>

    <section class="section ranking" id="ranking"><div class="wrap"><header class="section-head"><div><span>02 / TWO SCOREBOARDS</span><h2>社区答案，与我的答案</h2></div><p>社区累计榜进入页面即可查看；个人榜在完成 16 场后揭晓，并能逐场回溯匿名字母、真实模型和原音频。</p></header><div class="score-grid"><article class="score-panel"><div class="panel-title"><span>COMMUNITY / LIVE</span><h3>决赛社区累计积分榜</h3><p>同一浏览器、同一场景只保留最后一次提交。</p></div><div class="community-meta"><strong id="finalistCommunityStatus">正在读取社区累计结果……</strong><button id="refreshFinalistCommunity">刷新</button></div><div class="community-board" id="finalistCommunityBoard"></div><small class="fine-print">匿名开放计票 · 3 / 2 / 1 分制 · 公开投票可能受重复设备影响，仅作体验参考</small></article><article class="score-panel"><div class="panel-title"><span>MY BALLOT / LOCAL</span><h3>我的决赛选择</h3><p>只计算当前浏览器保存的 16 场排名。</p></div><div class="personal-lock" id="personalLock"><b>完成全部 16 场后揭晓</b><span id="personalProgress">还差 16 场</span></div><div class="personal-board" id="personalBoard"></div><div class="actions"><button id="exportVotes">导出投票 JSON</button><button id="resetVotes">清空本轮投票</button></div></article></div><section class="reveals" id="caseReveals" hidden><header><span>MY BALLOT / CASE REVEAL</span><h3>逐场揭晓与回听</h3><p>你的匿名字母会和实际模型一一对应，随时可回听验证。</p></header><div id="caseRevealList"></div></section></div></section>

    <section class="section method" id="method"><div class="wrap"><header class="section-head"><div><span>03 / OFFICIAL PROMPT ADAPTERS</span><h2>同一个导演意图，三种官方写法</h2></div><p>不是把一段 Prompt 生硬塞给所有 API，而是保持人物、情绪弧线与禁止项一致，再使用每个平台官方支持的控制面。</p></header><div class="method-grid">${report.providers.map((p) => `<article><span>${p.name}</span><h3>${p.model}</h3><p>${p.control}</p><small>女声：${p.voiceFemale}<br>男声：${p.voiceMale}</small><a href="${p.source}" target="_blank" rel="noopener noreferrer">查看官方文档 ↗</a></article>`).join("")}</div><div class="method-note"><b>控制原则</b><p>16 个场景覆盖喜悦泄露、辩解失败、隐藏恐慌、秘密试探、冷怒、讥讽、压抑哭泣、麻木告别、战场命令、负伤保护、喜剧掩饰、危险暧昧、不可靠证词、黑色审讯、绝望后希望与微笑反派。台词正文一致；各平台仅在 Prompt 载体和标记语法上做适配。</p></div></div></section>
  </main>
  <footer class="foot"><span>中国商业 TTS · 视觉小说专项盲测</span><a href="index.html">返回首轮八模型竞技场</a></footer>
  <div class="toast" id="toast"></div>
  <script id="finalistsData" type="application/json">${safeData}</script>
  <script src="community-config.js"></script>
  <script src="finalists.js"></script>
  <script src="finalists-community.js"></script>
</body>
</html>`;

await writeFile(resolve(out, "finalists.html"), html, "utf8");
console.log(`Built finalists.html with ${scenes.length} scenes and ${scenes.length * report.providers.length} audio entries.`);
