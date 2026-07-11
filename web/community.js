(() => {
  const app = window.BENCHMARK_APP;
  const config = window.COMMUNITY_VOTE_CONFIG || {};
  if (!app) return;

  const status = app.q("#communityStatus");
  const board = app.q("#communityBoard");
  const refreshButton = app.q("#refreshCommunity");
  const insights = app.q("#communityInsights");
  const insightGrid = app.q("#communityInsightGrid");
  const enabled = Boolean(
    config.supabaseUrl
    && config.supabasePublishableKey
    && config.supabasePublishableKey.startsWith("sb_publishable_"),
  );
  const voterKey = "vn-tts-community-voter-v1";
  let loading = false;
  let loaded = false;
  let leaderboardRows = [];

  function setStatus(message, state = "idle") {
    status.textContent = message;
    status.dataset.state = state;
  }

  function createUuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }

  function voterId() {
    let id = localStorage.getItem(voterKey);
    if (!id) {
      id = createUuid();
      localStorage.setItem(voterKey, id);
    }
    return id;
  }

  async function rpc(functionName, args = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${functionName}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: config.supabasePublishableKey,
          Authorization: `Bearer ${config.supabasePublishableKey}`,
        },
        body: JSON.stringify(args),
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Community API returned ${response.status}`);
      if (response.status === 204) return null;
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    } finally {
      clearTimeout(timer);
    }
  }

  function ballotArgs(scene, ranks) {
    const byRank = {};
    Object.entries(ranks).forEach(([providerId, rank]) => { byRank[rank] = providerId; });
    if (!byRank[1] || !byRank[2] || !byRank[3]) return null;
    return {
      p_voter_id: voterId(),
      p_scene_id: scene.id,
      p_first_provider: byRank[1],
      p_second_provider: byRank[2],
      p_third_provider: byRank[3],
    };
  }

  async function submitScene(scene, ranks) {
    const args = ballotArgs(scene, ranks);
    if (!args) return false;
    await rpc("submit_community_ballot", args);
    return true;
  }

  function renderRows(rows) {
    const sorted = rows
      .map((row) => ({ ...row, score: Number(row.score), first_votes: Number(row.first_votes), second_votes: Number(row.second_votes), third_votes: Number(row.third_votes) }))
      .sort((a, b) => b.score - a.score || b.first_votes - a.first_votes);
    leaderboardRows = sorted;
    const first = sorted[0] || {};
    const ballots = Number(first.ballot_count || 0);
    const voters = Number(first.voter_count || 0);
    const completed = Number(first.completed_voter_count || 0);

    setStatus(`${voters} 位参与者 · ${ballots} 份场景排名 · ${completed} 位完成全部六场`, "ready");
    const max = Math.max(...sorted.map((row) => row.score), 1);
    board.innerHTML = sorted.map((row, index) => {
      const provider = app.provider(row.provider_id);
      if (!provider) return "";
      const width = Math.max((row.score / max) * 100, row.score ? 3 : 0);
      return `<article class="community-card ${index < 3 ? "podium" : ""}"><span class="community-rank">#${index + 1}</span><h3>${provider.name}</h3><small>${provider.model}</small><strong>${row.score} 分</strong><p>第一 ${row.first_votes} · 第二 ${row.second_votes} · 第三 ${row.third_votes}</p><div class="community-line"><i style="width:${width}%"></i></div></article>`;
    }).join("");
    board.classList.add("show");
  }

  function renderSceneInsights(rows) {
    if (!app.isComplete() || !Array.isArray(rows) || !rows.length) {
      insights.hidden = true;
      return;
    }

    const normalized = rows.map((row) => ({
      ...row,
      score: Number(row.score),
      first_votes: Number(row.first_votes),
      second_votes: Number(row.second_votes),
      third_votes: Number(row.third_votes),
    }));
    const bestBy = (field) => normalized.slice().sort((a, b) => (
      b[field] - a[field] || b.score - a.score || b.first_votes - a.first_votes
    ))[0];
    const rankHighlights = [
      { label: "最多第一名", row: bestBy("first_votes"), field: "first_votes", suffix: "次第一" },
      { label: "最多第二名", row: bestBy("second_votes"), field: "second_votes", suffix: "次第二" },
      { label: "最多第三名", row: bestBy("third_votes"), field: "third_votes", suffix: "次第三" },
    ];
    const representatives = leaderboardRows.slice(0, 4).map((leader, index) => {
      const row = normalized
        .filter((item) => item.provider_id === leader.provider_id)
        .sort((a, b) => b.score - a.score || b.first_votes - a.first_votes)[0];
      return { label: `总榜 #${index + 1} 代表作`, row, field: "score", suffix: "分" };
    });
    const cards = [...rankHighlights, ...representatives].filter((item) => item.row);

    insightGrid.innerHTML = cards.map(({ label, row, field, suffix }) => {
      const scene = app.data.scenes.find((item) => item.id === row.scene_id);
      const provider = app.provider(row.provider_id);
      if (!scene || !provider) return "";
      return `<article class="insight-card"><span>${label}</span><h5>${provider.name}</h5><small>${provider.model} · ${scene.title}</small><strong>${row[field]} ${suffix}</strong><audio controls preload="none" src="${app.audioPath(scene, provider.id)}"></audio></article>`;
    }).join("");
    insights.hidden = false;
  }

  async function submit(scene, ranks) {
    if (!enabled) return false;
    setStatus("正在把本场匿名排名加入社区计票……", "loading");
    try {
      await submitScene(scene, ranks);
      loaded = false;
      setStatus("本场已匿名计入；完成六场后揭晓社区榜。", "saved");
      return true;
    } catch (error) {
      console.warn("Community vote sync failed", error);
      setStatus("网络计票暂时失败。本地排名仍已保存，稍后刷新会自动补交。", "error");
      return false;
    }
  }

  async function refresh(force = false) {
    if (!enabled) {
      board.classList.remove("show");
      setStatus("社区累计计票尚未连接；本地盲测和个人总榜不受影响。", "disabled");
      return;
    }
    if (loading || (loaded && !force)) return;

    loading = true;
    refreshButton.disabled = true;
    setStatus("正在读取社区累计结果……", "loading");
    try {
      const rows = await rpc("get_community_vote_summary");
      renderRows(Array.isArray(rows) ? rows : []);
      if (app.isComplete()) {
        try {
          const sceneRows = await rpc("get_community_scene_summary");
          renderSceneInsights(sceneRows);
        } catch (error) {
          console.warn("Community scene replay load failed", error);
          insights.hidden = true;
        }
      } else {
        insights.hidden = true;
      }
      loaded = true;
    } catch (error) {
      console.warn("Community ranking load failed", error);
      setStatus("社区榜暂时连接失败，请稍后点击刷新。你的本地排名不会丢失。", "error");
    } finally {
      loading = false;
      refreshButton.disabled = false;
    }
  }

  window.communityVotes = { submit, refresh };
  refreshButton.addEventListener("click", () => refresh(true));
  refresh();
})();
