(() => {
  const app = window.finalistsApp;
  const config = window.COMMUNITY_VOTE_CONFIG || {};
  const status = app.q("#finalistCommunityStatus");
  const board = app.q("#finalistCommunityBoard");
  const refreshButton = app.q("#refreshFinalistCommunity");
  const enabled = Boolean(config.supabaseUrl && config.supabasePublishableKey && config.supabasePublishableKey.startsWith("sb_publishable_"));
  const voterKey = "vn-tts-community-voter-v1";
  let loading = false;

  function setStatus(message, state = "idle") { status.textContent = message; status.dataset.state = state; }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16)); bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }
  function voterId() { let id = localStorage.getItem(voterKey); if (!id) { id = uuid(); localStorage.setItem(voterKey, id); } return id; }
  async function rpc(name, args = {}) {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: config.supabasePublishableKey, Authorization: `Bearer ${config.supabasePublishableKey}` }, body: JSON.stringify(args), cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Finalists community API returned ${response.status}`);
      const text = await response.text(); return text ? JSON.parse(text) : null;
    } finally { clearTimeout(timer); }
  }
  function argsFor(scene, ranks) {
    const byRank = {}; Object.entries(ranks).forEach(([id, rank]) => { byRank[rank] = id; });
    return { p_voter_id: voterId(), p_scene_id: scene.id, p_first_provider: byRank[1], p_second_provider: byRank[2], p_third_provider: byRank[3] };
  }
  function render(rows) {
    const normalized = rows.map((row) => ({ ...row, score: Number(row.score), first_votes: Number(row.first_votes), second_votes: Number(row.second_votes), third_votes: Number(row.third_votes) })).sort((a, b) => b.score - a.score || b.first_votes - a.first_votes);
    const info = normalized[0] || {};
    setStatus(`${Number(info.voter_count || 0)} 位参与者 · ${Number(info.ballot_count || 0)} 份场景排名 · ${Number(info.completed_voter_count || 0)} 位完成 16 场`, "ready");
    const max = Math.max(...normalized.map((row) => row.score), 1);
    board.innerHTML = normalized.map((row, index) => { const item = app.provider(row.provider_id); if (!item) return ""; return `<article class="score-card"><span>#${index + 1}</span><h4>${item.name}</h4><small>${item.model}</small><strong>${row.score} 分</strong><p>第一 ${row.first_votes} · 第二 ${row.second_votes} · 第三 ${row.third_votes}</p><div class="score-line"><i style="width:${Math.max((row.score / max) * 100, row.score ? 3 : 0)}%"></i></div></article>`; }).join("");
  }
  async function submit(scene, ranks) {
    if (!enabled) return false;
    setStatus("正在把本场排名加入决赛社区榜……", "loading");
    try { await rpc("submit_finalist_ballot", argsFor(scene, ranks)); await refresh(true); return true; }
    catch (error) { console.warn(error); setStatus("网络计票暂时失败，本地排名已保存。", "error"); return false; }
  }
  async function refresh() {
    if (!enabled) { setStatus("社区决赛榜尚未连接，本地盲测不受影响。", "disabled"); return; }
    if (loading) return; loading = true; refreshButton.disabled = true; setStatus("正在读取决赛社区榜……", "loading");
    try { render(await rpc("get_finalist_vote_summary") || []); }
    catch (error) { console.warn(error); setStatus("社区决赛榜暂时连接失败，请稍后刷新。", "error"); }
    finally { loading = false; refreshButton.disabled = false; }
  }
  window.finalistCommunityVotes = { submit, refresh };
  refreshButton.addEventListener("click", refresh);
  refresh();
})();
