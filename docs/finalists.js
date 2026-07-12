(() => {
  const data = JSON.parse(document.querySelector("#finalistsData").textContent);
  const key = "vn-tts-finalists-votes-v1";
  const letters = "ABC";
  let state;
  try { state = JSON.parse(localStorage.getItem(key) || "{}"); } catch { state = {}; }
  state = { votes: state.votes || {}, orders: state.orders || {}, active: Number(state.active) || 0 };
  const q = (selector) => document.querySelector(selector);
  const provider = (id) => data.providers.find((item) => item.id === id);
  const ranksFor = (scene) => state.votes[scene.id] || {};
  const isDone = (scene) => [1, 2, 3].every((rank) => Object.values(ranksFor(scene)).includes(rank));
  const isComplete = () => data.scenes.every(isDone);

  function save() {
    localStorage.setItem(key, JSON.stringify(state));
    renderProgress();
  }

  function toast(message) {
    const node = q("#toast");
    node.textContent = message;
    node.classList.add("show");
    setTimeout(() => node.classList.remove("show"), 1800);
  }

  function shuffled() {
    const ids = data.providers.map((item) => item.id);
    for (let index = ids.length - 1; index > 0; index -= 1) {
      const random = new Uint32Array(1);
      crypto.getRandomValues(random);
      const target = random[0] % (index + 1);
      [ids[index], ids[target]] = [ids[target], ids[index]];
    }
    return ids;
  }

  function orderFor(scene) {
    const known = data.providers.map((item) => item.id);
    const order = state.orders[scene.id];
    if (!Array.isArray(order) || order.length !== 3 || !known.every((id) => order.includes(id))) {
      state.orders[scene.id] = shuffled();
      localStorage.setItem(key, JSON.stringify(state));
    }
    return state.orders[scene.id];
  }

  function audioPath(scene, id) {
    return `finalists-voice/${scene.id}/${id}.${provider(id).audioExt}`;
  }

  function setRank(scene, id, rank) {
    const ranks = ranksFor(scene);
    Object.keys(ranks).forEach((other) => { if (ranks[other] === rank) delete ranks[other]; });
    if (ranks[id] === rank) delete ranks[id]; else ranks[id] = rank;
    state.votes[scene.id] = ranks;
    save();
    renderScene();
  }

  function renderTabs() {
    q("#sceneTabs").innerHTML = data.scenes.map((scene, index) => `<button class="scene-tab ${index === state.active ? "active" : ""} ${isDone(scene) ? "done" : ""}" data-index="${index}"><b>${String(index + 1).padStart(2, "0")} · ${scene.title}</b><span>${scene.role}</span></button>`).join("");
    document.querySelectorAll(".scene-tab").forEach((button) => {
      button.addEventListener("click", () => {
        state.active = Number(button.dataset.index);
        save();
        renderScene();
        document.querySelector("#arena").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function renderScene() {
    const scene = data.scenes[state.active];
    const ranks = ranksFor(scene);
    q("#sceneIndex").textContent = `SCENE / ${String(state.active + 1).padStart(2, "0")}`;
    q("#sceneGender").textContent = scene.gender === "male" ? "MALE ROLE" : "FEMALE ROLE";
    q("#sceneTitle").textContent = scene.title;
    q("#sceneRole").textContent = `${scene.role} · ${scene.category}`;
    q("#sceneText").textContent = `“${scene.text}”`;
    q("#sceneDirection").textContent = scene.direction;
    q("#sceneCriteria").textContent = scene.criteria;
    q("#promptAdapters").innerHTML = `<article><b>豆包 · context_texts</b><p>${scene.prompts.doubaoContext}</p></article><article><b>MiMo · user instruction</b><p>${scene.prompts.mimoInstruction}</p></article><article><b>StepAudio · instruction + inline</b><p>${scene.prompts.stepInstruction}</p><small>${scene.prompts.stepInput}</small></article>`;
    q("#candidateList").innerHTML = orderFor(scene).map((id, index) => `<article class="candidate"><div class="blind-id"><i>${letters[index]}</i><b>匿名 ${letters[index]}</b></div><audio controls preload="none" src="${audioPath(scene, id)}"></audio><div class="rank-set">${[1, 2, 3].map((rank) => `<button class="rank-btn ${ranks[id] === rank ? "selected" : ""}" data-id="${id}" data-rank="${rank}">${rank}</button>`).join("")}</div></article>`).join("");
    document.querySelectorAll(".rank-btn").forEach((button) => button.addEventListener("click", () => setRank(scene, button.dataset.id, Number(button.dataset.rank))));
    q("#submitVote").disabled = !isDone(scene);
    q("#voteHint").textContent = isDone(scene) ? "本场 1 / 2 / 3 名已排好，可以保存" : "三个声音必须各占一个名次";
    renderTabs();
  }

  function scores() {
    return data.providers.map((item) => {
      const counts = { 1: 0, 2: 0, 3: 0 };
      data.scenes.forEach((scene) => { const rank = ranksFor(scene)[item.id]; if (rank) counts[rank] += 1; });
      return { provider: item, counts, score: counts[1] * 3 + counts[2] * 2 + counts[3] };
    }).sort((a, b) => b.score - a.score || b.counts[1] - a.counts[1]);
  }

  function card(row, index, max) {
    const width = max ? Math.max((row.score / max) * 100, row.score ? 3 : 0) : 0;
    return `<article class="score-card"><span>#${index + 1}</span><h4>${row.provider.name}</h4><small>${row.provider.model}</small><strong>${row.score} 分</strong><p>第一 ${row.counts[1]} · 第二 ${row.counts[2]} · 第三 ${row.counts[3]}</p><div class="score-line"><i style="width:${width}%"></i></div></article>`;
  }

  function renderPersonal() {
    const complete = isComplete();
    q("#personalLock").hidden = complete;
    if (!complete) { q("#personalBoard").innerHTML = ""; return; }
    const rows = scores();
    q("#personalBoard").innerHTML = rows.map((row, index) => card(row, index, rows[0].score)).join("");
  }

  function renderReveals() {
    const section = q("#caseReveals");
    section.hidden = !isComplete();
    if (!isComplete()) return;
    q("#caseRevealList").className = "reveal-grid";
    q("#caseRevealList").innerHTML = data.scenes.map((scene, sceneIndex) => {
      const ranks = ranksFor(scene);
      const ordered = Object.entries(ranks).sort((a, b) => a[1] - b[1]);
      return `<details class="reveal-card"><summary>${String(sceneIndex + 1).padStart(2, "0")} · ${scene.title}</summary><div class="reveal-body">${ordered.map(([id, rank]) => {
        const anonymousIndex = orderFor(scene).indexOf(id);
        const item = provider(id);
        return `<div class="reveal-choice"><b>第 ${rank} 名</b><div>匿名 ${letters[anonymousIndex]} · ${item.name}<small>${item.model}</small></div><audio controls preload="none" src="${audioPath(scene, id)}"></audio></div>`;
      }).join("")}</div></details>`;
    }).join("");
  }

  function renderProgress() {
    const done = data.scenes.filter(isDone).length;
    q("#topProgress").textContent = `${done} / ${data.scenes.length}`;
    q("#personalProgress").textContent = done === data.scenes.length ? "全部完成，可以揭晓" : `还差 ${data.scenes.length - done} 场`;
    renderTabs();
    renderPersonal();
    renderReveals();
  }

  q("#submitVote").addEventListener("click", async () => {
    const scene = data.scenes[state.active];
    if (!isDone(scene)) return;
    save();
    if (window.finalistCommunityVotes) await window.finalistCommunityVotes.submit(scene, ranksFor(scene));
    toast("本场排名已保存");
    const next = data.scenes.findIndex((item, index) => index > state.active && !isDone(item));
    if (next >= 0) { state.active = next; save(); renderScene(); }
    else { renderProgress(); document.querySelector("#ranking").scrollIntoView({ behavior: "smooth" }); }
  });

  q("#resetVotes").addEventListener("click", () => {
    if (!confirm("清空这台设备上的决赛投票？社区中已经提交的记录不会被删除。")) return;
    state = { votes: {}, orders: state.orders, active: 0 };
    save(); renderScene(); toast("本轮本地投票已清空");
  });

  q("#exportVotes").addEventListener("click", () => {
    const payload = { version: 1, exportedAt: new Date().toISOString(), votes: state.votes, orders: state.orders, ranking: scores().map((row) => ({ provider: row.provider.id, score: row.score, counts: row.counts })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = "visual-novel-tts-finalists-votes.json"; link.click(); URL.revokeObjectURL(url);
  });

  window.finalistsApp = { data, q, provider, audioPath, isComplete, toast };
  renderScene(); renderProgress();
})();
