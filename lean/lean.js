/**
 * 「阿来精益学堂 · Lean Atlas」全功能交互应用引擎
 * 视图：丰田屋总览 / 12章系统精讲 / 5大工程计算器 / 36题实战刷题 / 42条中英日词典 / 车间模板 / ⌘K全局搜索
 */
(function () {
  "use strict";

  const MODS = window.LEAN_CURRICULUM || [];
  const GLOSSARY = window.LEAN_GLOSSARY || [];
  const QUIZ = window.LEAN_QUIZ || [];
  const TEMPLATES = window.LEAN_TEMPLATES || [];

  const STORAGE_KEY = "alai_lean_atlas_v1";

  const state = {
    view: "overview",
    modId: MODS[0]?.id || "principles",
    tool: "takt",
    quizFilter: "all",
    quizList: [],
    quizIdx: 0,
    quizAnswered: null,
    quizSessionRight: 0,
    glQuery: "",
    glCat: "全部",
    // Persistent user progress
    progress: loadProgress(),
    // Live calculator states
    takt: {
      availMin: 450,
      demand: 450,
      stations: [
        { name: "1. 开料/备件", ct: 42 },
        { name: "2. 主体装配", ct: 68 },
        { name: "3. 五金紧固", ct: 34 },
        { name: "4. 表面质检", ct: 52 },
        { name: "5. 包装贴标", ct: 36 }
      ]
    },
    oee: {
      plannedMin: 480,
      downtimeMin: 48,
      idealCtSec: 30,
      totalPieces: 760,
      defectPieces: 24
    },
    vsm: {
      workMinPerDay: 480,
      steps: [
        { name: "原料入库 → 开料", waitDays: 5.0, vaSec: 180 },
        { name: "开料 → 封边加工", waitDays: 3.5, vaSec: 240 },
        { name: "封边 → 总装", waitDays: 4.0, vaSec: 420 },
        { name: "总装 → 终检包装", waitDays: 2.5, vaSec: 150 },
        { name: "成品仓待发运", waitDays: 3.0, vaSec: 90 }
      ]
    },
    kanban: {
      dailyDemand: 600,
      leadDays: 0.5,
      containerQty: 50,
      safetyPct: 20
    },
    smed: [
      { name: "去仓库寻找下一批模具与规格单", min: 10, fastMin: 4, ext: false, fast: false },
      { name: "搬运新模具到机台旁并做预热", min: 8, fastMin: 4, ext: false, fast: false },
      { name: "寻找扳手、螺栓与首检卡尺", min: 5, fastMin: 2, ext: false, fast: false },
      { name: "停机松开 8 颗旧模具紧固螺栓并吊下旧模", min: 9, fastMin: 2.5, ext: false, fast: false },
      { name: "吊装新模具并目测对中找正（改定位销一键对中）", min: 8, fastMin: 2.0, ext: false, fast: false },
      { name: "锁紧新模具压板与连接气管（改快锁夹具与快插接头）", min: 6, fastMin: 1.5, ext: false, fast: false },
      { name: "手动反复试板微调参数（改数显限位块取消试调）", min: 12, fastMin: 1.5, ext: false, fast: false },
      { name: "将旧模具清理送回模具库", min: 6, fastMin: 3, ext: false, fast: false }
    ]
  };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          doneMods: Array.isArray(parsed.doneMods) ? parsed.doneMods : [],
          checks: parsed.checks || {},
          wrongQuizIds: Array.isArray(parsed.wrongQuizIds) ? parsed.wrongQuizIds : [],
          rightQuizIds: Array.isArray(parsed.rightQuizIds) ? parsed.rightQuizIds : []
        };
      }
    } catch (_) {}
    return { doneMods: [], checks: {}, wrongQuizIds: [], rightQuizIds: [] };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    } catch (_) {}
    updateTopProgress();
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let toastTimer = null;
  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
  }

  function updateTopProgress() {
    const done = state.progress.doneMods.length;
    $("#topProgressBadge").textContent = `${done}/${MODS.length} 章`;
  }

  function switchView(view, opts = {}) {
    state.view = view;
    if (opts.modId) state.modId = opts.modId;
    if (opts.tool) state.tool = opts.tool;
    if (opts.quizFilter) {
      state.quizFilter = opts.quizFilter;
      initQuizList();
    }
    $$(".tb-tab").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    render();
    window.scrollTo(0, 0);
  }

  /* ========================================================================
     VIEW 1: 丰田屋总览 + 学习路线
     ======================================================================== */
  function renderOverview() {
    const doneCount = state.progress.doneMods.length;
    const totalAttempted = new Set([...state.progress.rightQuizIds, ...state.progress.wrongQuizIds]).size;
    const acc = totalAttempted
      ? Math.round((state.progress.rightQuizIds.length / totalAttempted) * 100) + "%"
      : "待开启";

    const nodeBtn = (id) => {
      const m = MODS.find((x) => x.id === id);
      if (!m) return "";
      const isDone = state.progress.doneMods.includes(id);
      return `
        <button type="button" class="tps-node" data-open-mod="${m.id}" style="--c:${m.accent}">
          <span><span class="num">${m.num}</span>${esc(m.title.split("：")[0].split("（")[0])}</span>
          <span class="done-dot">${isDone ? "✓" : "→"}</span>
        </button>`;
    };

    return `
      <section class="lean-hero">
        <div class="lh-eyebrow">✿ 免费开源 · 精益生产与厂内物流全栈学习工作台</div>
        <h1 class="lh-title">把精益生产学透，<span>更要能直接带去车间用</span></h1>
        <p class="lh-sub">
          专为工业工程（IE）同学、制造业管培生与精益实践者打造。这里没有空洞的教科书搬运——从交互式丰田屋、12 章全知识精讲、5 大工程计算模拟器、36 道真实情景刷题，到 42 条中英日三语术语与车间模板，一站免费掌握。
        </p>
        <div class="lh-actions">
          <button type="button" class="btn-primary" data-open-mod="${state.modId}">从第 ${MODS.find(m => m.id === state.modId)?.num || "01"} 章开始学 →</button>
          <button type="button" class="btn-soft" data-view="tools">打开 5 大精益工程计算器</button>
          <button type="button" class="btn-soft" data-view="quiz">做一组实战自测题</button>
          <button type="button" class="btn-soft" data-view="glossary">查中英日术语词典</button>
        </div>
      </section>

      <section class="kpi-strip">
        <div class="kpi-card" style="--c:#2E9E6B">
          <div class="kpi-val">${doneCount} / ${MODS.length}</div>
          <div class="kpi-lab">已掌握系统课程（本地自动保存）</div>
        </div>
        <div class="kpi-card" style="--c:#3B82C4">
          <div class="kpi-val">5 大引擎</div>
          <div class="kpi-lab">山积表 / OEE / VSM / 看板 / SMED</div>
        </div>
        <div class="kpi-card" style="--c:#E8713A">
          <div class="kpi-val">${acc}</div>
          <div class="kpi-lab">36 题实战正确率（错题 ${state.progress.wrongQuizIds.length} 道）</div>
        </div>
        <div class="kpi-card" style="--c:#7C63C9">
          <div class="kpi-val">${GLOSSARY.length} 词</div>
          <div class="kpi-lab">中 / 英 / 日三语精益核心词典</div>
        </div>
      </section>

      <div class="section-head">
        <div>
          <h2>交互式丰田屋（TPS House）全景导航</h2>
          <p>点击屋顶、左右双支柱或地基中的任意模块，直接进入对应精讲章节</p>
        </div>
      </div>

      <section class="tps-house">
        <div class="tps-roof">
          <div class="tps-roof-kicker">ROOF · 最终目标与经营思维</div>
          <h3>最佳品质 · 最低成本 · 最短交期 · 最高安全 · 高昂士气</h3>
          <div class="tps-goals">
            <span class="tps-goal-pill">Quality 品质</span>
            <span class="tps-goal-pill">Cost 成本</span>
            <span class="tps-goal-pill">Delivery 交期</span>
            <span class="tps-goal-pill">Safety 安全</span>
            <span class="tps-goal-pill">Morale 士气</span>
          </div>
          <div class="tps-node-row">
            ${nodeBtn("principles")}
            ${nodeBtn("accounting")}
          </div>
        </div>

        <div class="tps-pillars">
          <div class="tps-pillar p-jit">
            <div class="tps-pillar-title"><span>左支柱 · JIT 准时化</span><span style="font-size:12px;color:#2E9E6B">流动与拉动</span></div>
            <p class="tps-pillar-sub">在需要的时候，按需要的数量，生产并配送需要的物料</p>
            ${nodeBtn("takt")}
            ${nodeBtn("kanban")}
            ${nodeBtn("smed")}
            ${nodeBtn("intralogistics")}
          </div>

          <div class="tps-pillar p-core">
            <div style="font-family:var(--mono);font-size:12px;font-weight:800;color:#E8713A">CORE · 核心心脏</div>
            <h3 style="margin:4px 0;font-size:21px;font-weight:900">以人为本 · 现地现物<br/>持续改善（Kaizen）</h3>
            <p style="margin:0;font-size:13.5px;color:var(--fg-soft)">
              精益不是靠压榨人跑得更快，而是通过消除浪费，让每个人在安全、顺手的节奏里创造更大价值。
            </p>
            <div style="display:grid;gap:8px;margin-top:8px">
              <button type="button" class="btn-primary" style="justify-content:center" data-view="tools">⚡ 启动工程计算器</button>
              <button type="button" class="btn-soft" style="justify-content:center" data-view="templates">📋 领 4 套车间模板</button>
            </div>
          </div>

          <div class="tps-pillar p-jidoka">
            <div class="tps-pillar-title"><span>右支柱 · Jidoka 自働化</span><span style="font-size:12px;color:#7C63C9">品质内建</span></div>
            <p class="tps-pillar-sub">异常即自动停机，不制造、不流出任何不良品</p>
            ${nodeBtn("jidoka")}
            ${nodeBtn("tpm")}
            <div style="margin-top:auto;padding:12px 14px;border-radius:12px;background:#F6F4FC;font-size:12.5px;color:#52408B">
              <strong>实战提示：</strong>没有 Jidoka（自働化与防呆）兜底，盲目推行 JIT 零库存会因为一次不良就让全线断链！
            </div>
          </div>
        </div>

        <div class="tps-foundation">
          <div class="tps-foundation-head">
            <strong>地基（Foundation）· 稳定、透明与持续问题解决</strong>
            <span>地基不稳，上面的看板与流动作业都会反复反弹</span>
          </div>
          <div class="tps-foundation-grid">
            ${nodeBtn("waste")}
            ${nodeBtn("5s")}
            ${nodeBtn("vsm")}
            ${nodeBtn("problem-solving")}
          </div>
        </div>
      </section>

      <div class="section-head">
        <div>
          <h2>12 章系统精益学习路径</h2>
          <p>按推荐顺序由浅入深，学完一章可勾选「已掌握」并刷对应实战题</p>
        </div>
      </div>

      <section class="roadmap-grid">
        ${MODS.map((m) => {
          const isDone = state.progress.doneMods.includes(m.id);
          return `
            <button type="button" class="rm-card" data-open-mod="${m.id}" style="--c:${m.accent}">
              <div class="rm-top">
                <span class="rm-tag">${m.num} · ${esc(m.pillar)}</span>
                <span class="rm-status${isDone ? " done" : ""}">${isDone ? "✓ 已掌握" : `约 ${m.readMin} 分钟`}</span>
              </div>
              <h3 class="rm-title">${esc(m.title)}</h3>
              <div class="rm-jp">${esc(m.jpTerm)}</div>
              <p class="rm-desc">${esc(m.summary)}</p>
            </button>`;
        }).join("")}
      </section>
    `;
  }

  /* ========================================================================
     VIEW 2: 12 章精讲阅读工作台
     ======================================================================== */
  const MOD_TOOL_MAP = {
    vsm: { tool: "vsm", label: "打开 VSM 增值比（PCE）计算器 →" },
    takt: { tool: "takt", label: "打开节拍与山积表（Yamazumi）模拟器 →" },
    kanban: { tool: "kanban", label: "打开看板张数（Kanban）测算器 →" },
    smed: { tool: "smed", label: "打开 SMED 内外换模交互模拟器 →" },
    tpm: { tool: "oee", label: "打开 OEE 综合设备效率仪表盘 →" }
  };

  function renderLearn() {
    const idx = Math.max(0, MODS.findIndex((m) => m.id === state.modId));
    const m = MODS[idx];
    const isDone = state.progress.doneMods.includes(m.id);
    const prev = MODS[idx - 1];
    const next = MODS[idx + 1];
    const linkedTool = MOD_TOOL_MAP[m.id];

    return `
      <div class="learn-shell">
        <aside class="chapter-nav" aria-label="章节目录">
          <div class="cn-head">12 章精益全知识体系</div>
          ${MODS.map((item) => {
            const done = state.progress.doneMods.includes(item.id);
            return `
              <button type="button" class="cn-item${item.id === m.id ? " active" : ""}" data-open-mod="${item.id}" style="--c:${item.accent}">
                <span><span class="cn-num">${item.num}</span>${esc(item.title.split("：")[0].split("（")[0])}</span>
                <span style="color:${done ? "#2E9E6B" : "transparent"}">✓</span>
              </button>`;
          }).join("")}
        </aside>

        <article class="lesson-article" style="--c:${m.accent}">
          <div class="la-top">
            <div class="la-meta">
              <span class="la-pill">${m.num} · ${esc(m.pillar)}</span>
              <span class="la-jp">${esc(m.jpTerm)}</span>
            </div>
            <button type="button" class="master-btn${isDone ? " done" : ""}" data-toggle-done="${m.id}">
              ${isDone ? "✓ 已掌握本章" : "标记为已掌握"}
            </button>
          </div>

          <h1 class="la-title">${esc(m.title)}</h1>
          <div class="la-en">${esc(m.enTitle)} · 建议精读 ${m.readMin} 分钟</div>

          <div class="la-lead">${esc(m.summary)}</div>

          <h3 class="la-h3">一、核心知识拆解</h3>
          <div class="concept-grid">
            ${m.coreConcepts
              .map(
                (c) => `
              <div class="concept-item">
                <strong>${esc(c.name)}</strong>
                <p>${esc(c.detail)}</p>
              </div>`
              )
              .join("")}
          </div>

          <div class="formula-box">
            <div class="fb-title">📐 ${esc(m.formula.title)}</div>
            <div class="fb-expr">${esc(m.formula.expr)}</div>
            <p>${esc(m.formula.note)}</p>
            ${
              linkedTool
                ? `<div style="margin-top:12px"><button type="button" class="btn-primary" data-jump-tool="${linkedTool.tool}">${linkedTool.label}</button></div>`
                : ""
            }
          </div>

          <div class="case-box">
            <strong>🏭 真实一线案例：${esc(m.caseStudy.title)}</strong>
            <p>${esc(m.caseStudy.content)}</p>
          </div>

          <div class="pitfall-box">
            <strong>⚠️ 90% 工厂容易踩的误区与现实潜规则</strong>
            <ul>
              ${m.pitfalls.map((p) => `<li>${esc(p)}</li>`).join("")}
            </ul>
          </div>

          <h3 class="la-h3">二、学完自检清单（勾选自动保存）</h3>
          <div class="check-list">
            ${m.checklist
              .map((txt, ci) => {
                const key = `${m.id}_${ci}`;
                const checked = !!state.progress.checks[key];
                return `
                  <label class="check-row">
                    <input type="checkbox" data-check-key="${key}" ${checked ? "checked" : ""} />
                    <span>${esc(txt)}</span>
                  </label>`;
              })
              .join("")}
          </div>

          <div class="related-row">
            <span style="font-size:12.5px;font-weight:700;color:var(--dim)">关联知识图谱：</span>
            ${m.related
              .map((rid) => {
                const rm = MODS.find((x) => x.id === rid);
                return rm
                  ? `<button type="button" class="rel-chip" data-open-mod="${rm.id}">${rm.num} ${esc(rm.title.split("：")[0].split("（")[0])} →</button>`
                  : "";
              })
              .join("")}
            <button type="button" class="rel-chip" style="background:#EAF6EF;color:#1F7A50;border-color:#BFE3CE" data-quiz-mod="${m.id}">🎯 刷本章 3 道实战题 →</button>
          </div>

          <div class="la-footer-nav">
            ${
              prev
                ? `<button type="button" class="btn-soft" data-open-mod="${prev.id}">← 上一章：${prev.num} ${esc(prev.title.split("：")[0].split("（")[0])}</button>`
                : `<span></span>`
            }
            ${
              next
                ? `<button type="button" class="btn-primary" data-open-mod="${next.id}">下一章：${next.num} ${esc(next.title.split("：")[0].split("（")[0])} →</button>`
                : `<button type="button" class="btn-primary" data-view="quiz">学完全部 12 章！去实战测验 →</button>`
            }
          </div>
        </article>
      </div>
    `;
  }

  /* ========================================================================
     VIEW 3: 5 大精益工程计算器与交互模拟器
     ======================================================================== */
  function renderTools() {
    const tools = [
      { id: "takt", label: "① 节拍 & 山积表平衡" },
      { id: "oee", label: "② OEE 综合效率仪表" },
      { id: "vsm", label: "③ VSM 增值比（PCE）" },
      { id: "kanban", label: "④ 看板张数测算" },
      { id: "smed", label: "⑤ SMED 换模模拟器" }
    ];

    let body = "";
    if (state.tool === "takt") body = renderTaktTool();
    else if (state.tool === "oee") body = renderOeeTool();
    else if (state.tool === "vsm") body = renderVsmTool();
    else if (state.tool === "kanban") body = renderKanbanTool();
    else if (state.tool === "smed") body = renderSmedTool();

    return `
      <div class="section-head" style="margin-top:0">
        <div>
          <h2>5 大在线精益工程计算器 & 可视化模拟器</h2>
          <p>改任意参数实时绘图并给出改善诊断，手机和电脑带去车间现场就能直接算</p>
        </div>
      </div>
      <div class="tool-tabs">
        ${tools
          .map(
            (t) => `<button type="button" class="tool-tab${state.tool === t.id ? " active" : ""}" data-tool="${t.id}">${t.label}</button>`
          )
          .join("")}
      </div>
      ${body}
    `;
  }

  function renderTaktTool() {
    const { availMin, demand, stations } = state.takt;
    const takt = demand > 0 ? (availMin * 60) / demand : 0;
    const sumCt = stations.reduce((s, x) => s + (Number(x.ct) || 0), 0);
    const maxCt = Math.max(1, ...stations.map((x) => Number(x.ct) || 0));
    const bottleneck = stations.find((x) => (Number(x.ct) || 0) === maxCt) || { name: "-" };
    const lob = stations.length > 0 ? (sumCt / (stations.length * maxCt)) * 100 : 0;
    const minOps = takt > 0 ? Math.ceil(sumCt / takt) : 0;
    const overloaded = stations.filter((x) => (Number(x.ct) || 0) > takt);

    // SVG Yamazumi chart
    const svgW = Math.max(540, stations.length * 106 + 80);
    const svgH = 290;
    const chartH = 200;
    const maxVal = Math.max(takt * 1.25, maxCt * 1.18, 20);
    const taktY = 24 + chartH - (takt / maxVal) * chartH;

    const bars = stations
      .map((st, i) => {
        const val = Math.max(0, Number(st.ct) || 0);
        const bh = (val / maxVal) * chartH;
        const x = 56 + i * 100;
        const y = 24 + chartH - bh;
        const isOver = val > takt;
        const fill = isOver ? "#D95C6E" : val >= takt * 0.85 ? "#2E9E6B" : "#3B82C4";
        const nearTakt = Math.abs(y - taktY) < 22 && bh > 32;
        const labelTxt = st.name.length > 8 ? st.name.slice(0, 7) + "…" : st.name;
        return `
          <rect x="${x}" y="${y}" width="64" height="${bh}" rx="8" fill="${fill}"/>
          <text x="${x + 32}" y="${nearTakt ? y + 20 : Math.max(18, y - 8)}" text-anchor="middle" font-family="var(--mono)" font-size="13" font-weight="800" fill="${nearTakt ? "#FFFFFF" : fill}">${val}s</text>
          <text x="${x + 32}" y="${24 + chartH + 22}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#485B50">${esc(labelTxt)}</text>
        `;
      })
      .join("");

    const advice = overloaded.length
      ? `⚠️ 发现 <strong>${overloaded.length} 个过载工位</strong>（瓶颈：${esc(bottleneck.name)}，${maxCt}s > 节拍 ${takt.toFixed(1)}s），当前产线必然欠产！建议用 ECRS 从瓶颈拆出至少 <strong>${(maxCt - takt).toFixed(1)} 秒</strong>作业转给空闲工位；按总工时 ${sumCt}s 测算，理论最少只需 <strong>${minOps} 人</strong>。`
      : lob < 80
      ? `✅ 全线满足节拍，但平衡率仅 <strong>${lob.toFixed(1)}%</strong>（低于 85% 标杆），存在较多工位等待。建议合并相邻低负荷工位，按理论最少人数 <strong>${minOps} 人</strong>重组 U 型单元！`
      : `🎉 优秀！全线在节拍内且线平衡率达到 <strong>${lob.toFixed(1)}%</strong>，产线流动顺畅。`;

    return `
      <div class="calc-grid">
        <div class="calc-panel">
          <h3>输入需求与工位实测 CT</h3>
          <p class="calc-desc">修改工时、需求或各工位秒数，右侧山积表立即重绘</p>
          <div class="field-row">
            <label>每日净可用工时（分钟，已扣休息早会）</label>
            <input type="number" min="1" value="${availMin}" data-takt-field="availMin" />
          </div>
          <div class="field-row">
            <label>客户日均需求量（件 / 天）</label>
            <input type="number" min="1" value="${demand}" data-takt-field="demand" />
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 6px">
            <strong style="font-size:13px;color:var(--fg-soft)">各工位实测周期时间（秒）</strong>
            <button type="button" class="rel-chip" data-takt-add>+ 加一工位</button>
          </div>
          <div class="station-list">
            ${stations
              .map(
                (st, i) => `
              <div class="station-item">
                <input type="text" value="${esc(st.name)}" data-st-name="${i}" />
                <input type="number" min="1" value="${st.ct}" data-st-ct="${i}" />
                <button type="button" class="del-mini" data-st-del="${i}" title="删除工位">×</button>
              </div>`
              )
              .join("")}
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
            <button type="button" class="rel-chip" data-takt-preset="before">载入“改善前失衡线”</button>
            <button type="button" class="rel-chip" data-takt-preset="after">载入“改善后 4 人平衡线”</button>
          </div>
        </div>

        <div class="calc-panel">
          <div class="res-kpis">
            <div class="res-kpi" style="--c:#E8713A">
              <div class="v">${takt.toFixed(1)}s</div>
              <div class="l">客户节拍 Takt Time</div>
            </div>
            <div class="res-kpi" style="--c:${maxCt > takt ? "#D95C6E" : "#2E9E6B"}">
              <div class="v">${maxCt}s</div>
              <div class="l">当前瓶颈 CT</div>
            </div>
            <div class="res-kpi" style="--c:${lob >= 85 ? "#2E9E6B" : "#3B82C4"}">
              <div class="v">${lob.toFixed(1)}%</div>
              <div class="l">产线平衡率 LOB</div>
            </div>
            <div class="res-kpi" style="--c:#7C63C9">
              <div class="v">${minOps} 人</div>
              <div class="l">理论最少人数</div>
            </div>
          </div>

          <div class="chart-box">
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" style="max-height:300px;display:block">
              <line x1="40" y1="${24 + chartH}" x2="${svgW - 20}" y2="${24 + chartH}" stroke="#CBD8C8" stroke-width="1.5"/>
              ${bars}
              <line x1="40" y1="${taktY}" x2="${svgW - 20}" y2="${taktY}" stroke="#D95C6E" stroke-width="2.5" stroke-dasharray="7,5"/>
              <rect x="${svgW - 146}" y="${Math.max(4, taktY - 26)}" width="128" height="22" rx="11" fill="#D95C6E"/>
              <text x="${svgW - 82}" y="${Math.max(19, taktY - 11)}" text-anchor="middle" font-family="var(--mono)" font-size="11.5" font-weight="700" fill="#FFFFFF">Takt ${takt.toFixed(1)}s</text>
            </svg>
          </div>

          <div class="advice-box">${advice}</div>
        </div>
      </div>
    `;
  }

  function renderOeeTool() {
    const { plannedMin, downtimeMin, idealCtSec, totalPieces, defectPieces } = state.oee;
    const runMin = Math.max(0, plannedMin - downtimeMin);
    const avail = plannedMin > 0 ? Math.min(1, runMin / plannedMin) : 0;
    const perf = runMin > 0 && idealCtSec > 0 ? Math.min(1.2, (totalPieces * idealCtSec) / (runMin * 60)) : 0;
    const perfClamped = Math.min(1, perf);
    const goodPieces = Math.max(0, totalPieces - defectPieces);
    const qual = totalPieces > 0 ? Math.min(1, goodPieces / totalPieces) : 0;
    const oee = avail * perfClamped * qual;

    const pct = (v) => (v * 100).toFixed(1) + "%";
    const dash = 377; // 2*pi*60
    const offset = dash * (1 - oee);
    const ringCol = oee >= 0.85 ? "#2E9E6B" : oee >= 0.65 ? "#E8713A" : "#D95C6E";

    const losses = [
      { name: "时间稼动率（故障/换模损失）", val: avail, tip: "优先用 SMED 压缩换模、TPM 预防保全消除故障停机" },
      { name: "性能稼动率（微停/降速损失）", val: perfClamped, tip: "重点排查短停机、卡料空转与设备未按标准速度运行" },
      { name: "良品率（开机废品/不良损失）", val: qual, tip: "引入防呆（Poka-Yoke）与首件参数锁定，减少调机废品" }
    ];
    const weakest = losses.slice().sort((a, b) => a.val - b.val)[0];

    return `
      <div class="calc-grid">
        <div class="calc-panel">
          <h3>输入设备当班实测数据</h3>
          <p class="calc-desc">实时拆解时间稼动、性能效率与良品率三项损失</p>
          <div class="field-row"><label>计划负荷时间（分钟）</label><input type="number" min="1" value="${plannedMin}" data-oee-field="plannedMin" /></div>
          <div class="field-row"><label>非计划停机 + 换模耗时（分钟）</label><input type="number" min="0" value="${downtimeMin}" data-oee-field="downtimeMin" /></div>
          <div class="field-row"><label>理论理想节拍（秒 / 件）</label><input type="number" min="0.1" step="0.5" value="${idealCtSec}" data-oee-field="idealCtSec" /></div>
          <div class="field-row"><label>当班实际总产出（件）</label><input type="number" min="0" value="${totalPieces}" data-oee-field="totalPieces" /></div>
          <div class="field-row"><label>其中不良/返工品数（件）</label><input type="number" min="0" value="${defectPieces}" data-oee-field="defectPieces" /></div>
        </div>

        <div class="calc-panel">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:28px;margin-bottom:20px">
            <svg viewBox="0 0 160 160" width="156" height="156" style="flex-shrink:0">
              <circle cx="80" cy="80" r="60" fill="none" stroke="#E9F0E7" stroke-width="15"/>
              <circle cx="80" cy="80" r="60" fill="none" stroke="${ringCol}" stroke-width="15" stroke-linecap="round"
                stroke-dasharray="${dash}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 80 80)"/>
              <text x="80" y="76" text-anchor="middle" font-family="var(--mono)" font-size="24" font-weight="800" fill="${ringCol}">${pct(oee)}</text>
              <text x="80" y="98" text-anchor="middle" font-size="12" font-weight="700" fill="#6B7E72">综合 OEE</text>
            </svg>
            <div style="flex:1;min-width:240px;display:grid;gap:12px">
              ${losses
                .map(
                  (l) => `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:13.5px;font-weight:700;margin-bottom:4px">
                    <span>${l.name}</span>
                    <span style="font-family:var(--mono)">${pct(l.val)}</span>
                  </div>
                  <div style="height:10px;border-radius:99px;background:#EBF1E9;overflow:hidden">
                    <div style="height:100%;width:${(l.val * 100).toFixed(1)}%;background:${l.val >= 0.9 ? "#2E9E6B" : l.val >= 0.8 ? "#E8713A" : "#D95C6E"}"></div>
                  </div>
                </div>`
                )
                .join("")}
            </div>
          </div>

          <div class="res-kpis">
            <div class="res-kpi" style="--c:#2E9E6B"><div class="v">${runMin}m</div><div class="l">实际运行时间</div></div>
            <div class="res-kpi" style="--c:#3B82C4"><div class="v">${goodPieces}</div><div class="l">合格良品产出</div></div>
            <div class="res-kpi" style="--c:#E8713A"><div class="v">85.0%</div><div class="l">世界级标杆</div></div>
            <div class="res-kpi" style="--c:${oee >= 0.85 ? "#2E9E6B" : "#D95C6E"}"><div class="v">${((oee - 0.85) * 100).toFixed(1)}%</div><div class="l">距标杆差距</div></div>
          </div>

          <div class="advice-box">
            <strong>第一改善抓手定位：</strong>当前最短板是 <strong>${weakest.name}（${pct(weakest.val)}）</strong>。<br/>
            行动建议：${weakest.tip}。记住：OEE 优先盯紧瓶颈关键设备，切勿为了刷高非瓶颈机台开机率而盲目过量生产！
          </div>
        </div>
      </div>
    `;
  }

  function renderVsmTool() {
    const { workMinPerDay, steps } = state.vsm;
    const totalWaitDays = steps.reduce((s, x) => s + (Number(x.waitDays) || 0), 0);
    const totalVaSec = steps.reduce((s, x) => s + (Number(x.vaSec) || 0), 0);
    const totalWaitSec = totalWaitDays * workMinPerDay * 60;
    const totalLtSec = totalWaitSec + totalVaSec;
    const pce = totalLtSec > 0 ? (totalVaSec / totalLtSec) * 100 : 0;
    const maxWaitStep = steps.reduce((a, b) => ((Number(b.waitDays) || 0) > (Number(a.waitDays) || 0) ? b : a), steps[0]);

    return `
      <div class="calc-grid">
        <div class="calc-panel">
          <h3>输入价值流各段等待与加工时间</h3>
          <p class="calc-desc">填入各工序前的库存等待天数，以及该工序实际加工增值秒数</p>
          <div class="field-row">
            <label>每日有效工作时间（分钟，用于折算 PCE）</label>
            <input type="number" min="60" value="${workMinPerDay}" data-vsm-work />
          </div>
          <div style="display:grid;grid-template-columns:1fr 78px 78px;gap:8px;font-size:12px;font-weight:700;color:var(--dim);margin:10px 0 6px">
            <span>流程节点</span><span>等待(天)</span><span>增值(秒)</span>
          </div>
          <div class="station-list">
            ${steps
              .map(
                (st, i) => `
              <div style="display:grid;grid-template-columns:1fr 78px 78px;gap:8px">
                <input type="text" value="${esc(st.name)}" data-vsm-name="${i}" style="padding:7px 9px;border:1px solid var(--line-strong);border-radius:8px;font-size:12.5px"/>
                <input type="number" min="0" step="0.5" value="${st.waitDays}" data-vsm-wait="${i}" style="padding:7px 8px;border:1px solid var(--line-strong);border-radius:8px;font-family:var(--mono);font-size:13px"/>
                <input type="number" min="0" value="${st.vaSec}" data-vsm-va="${i}" style="padding:7px 8px;border:1px solid var(--line-strong);border-radius:8px;font-family:var(--mono);font-size:13px"/>
              </div>`
              )
              .join("")}
          </div>
        </div>

        <div class="calc-panel">
          <div class="res-kpis">
            <div class="res-kpi" style="--c:#E8713A"><div class="v">${(totalLtSec / (workMinPerDay * 60)).toFixed(2)} 天</div><div class="l">总交付周期 LT</div></div>
            <div class="res-kpi" style="--c:#2E9E6B"><div class="v">${(totalVaSec / 60).toFixed(1)} 分</div><div class="l">纯增值时间 VA</div></div>
            <div class="res-kpi" style="--c:#D95C6E"><div class="v">${pce.toFixed(2)}%</div><div class="l">增值比 PCE</div></div>
            <div class="res-kpi" style="--c:#3B82C4"><div class="v">${(100 - pce).toFixed(2)}%</div><div class="l">等待与库存占比</div></div>
          </div>

          <div class="chart-box">
            <div style="font-size:13px;font-weight:800;margin-bottom:10px">各环节等待天数分布（一眼找出最大库存堵点）</div>
            <div style="display:grid;gap:10px">
              ${steps
                .map((st) => {
                  const pctW = totalWaitDays > 0 ? ((Number(st.waitDays) || 0) / totalWaitDays) * 100 : 0;
                  const isMax = st === maxWaitStep;
                  return `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:4px">
                        <span>${esc(st.name)}</span>
                        <span style="font-family:var(--mono);color:${isMax ? "#D95C6E" : "var(--dim)"}">等待 ${st.waitDays} 天 ｜ 加工 ${st.vaSec}s</span>
                      </div>
                      <div style="height:12px;border-radius:99px;background:#EEF3EC;overflow:hidden">
                        <div style="height:100%;width:${pctW.toFixed(1)}%;background:${isMax ? "#D95C6E" : "#3B82C4"}"></div>
                      </div>
                    </div>`;
                })
                .join("")}
            </div>
          </div>

          <div class="advice-box">
            <strong>价值流震撼结论：</strong>在这个流程里，产品 <strong>${(100 - pce).toFixed(2)}%</strong> 的时间都在仓库或工序间干等，真正加工只占 <strong>${pce.toFixed(2)}%</strong>！<br/>
            最大堵点位于 <strong>「${esc(maxWaitStep?.name || "-")}」（等待 ${maxWaitStep?.waitDays || 0} 天）</strong>——哪怕你花大钱把加工速度提高一倍，交期几乎不变；但只要把最大库存堵点改成超市拉动或连续流，交付周期立刻断崖缩短！
          </div>
        </div>
      </div>
    `;
  }

  function renderKanbanTool() {
    const { dailyDemand, leadDays, containerQty, safetyPct } = state.kanban;
    const rawK = containerQty > 0 ? (dailyDemand * leadDays * (1 + safetyPct / 100)) / containerQty : 0;
    const cards = Math.max(1, Math.ceil(rawK));
    const maxInv = cards * containerQty;
    const halfCards = Math.max(1, Math.ceil((dailyDemand * (leadDays / 2) * (1 + safetyPct / 100)) / containerQty));

    return `
      <div class="calc-grid">
        <div class="calc-panel">
          <h3>看板张数与超市容量参数</h3>
          <p class="calc-desc">依据丰田标准拉动公式：K = ⌈ D × L × (1 + α) ÷ C ⌉</p>
          <div class="field-row"><label>日均需求量 D（件 / 天）</label><input type="number" min="1" value="${dailyDemand}" data-kb-field="dailyDemand" /></div>
          <div class="field-row"><label>补货提前期 L（天，例 0.5 天 = 4 小时）</label><input type="number" min="0.05" step="0.1" value="${leadDays}" data-kb-field="leadDays" /></div>
          <div class="field-row"><label>单箱标准包装数 C（SNP，件 / 箱）</label><input type="number" min="1" value="${containerQty}" data-kb-field="containerQty" /></div>
          <div class="field-row"><label>波动安全系数 α（%，通常取 10~25%）</label><input type="number" min="0" max="100" value="${safetyPct}" data-kb-field="safetyPct" /></div>
        </div>

        <div class="calc-panel">
          <div class="res-kpis">
            <div class="res-kpi" style="--c:#2E9E6B"><div class="v">${cards} 张</div><div class="l">推荐看板张数 K</div></div>
            <div class="res-kpi" style="--c:#3B82C4"><div class="v">${maxInv} 件</div><div class="l">最大超市库存上限</div></div>
            <div class="res-kpi" style="--c:#E8713A"><div class="v">${cards} 箱</div><div class="l">标准周转箱总数</div></div>
            <div class="res-kpi" style="--c:#7C63C9"><div class="v">${(maxInv / Math.max(1, dailyDemand)).toFixed(2)} 天</div><div class="l">库存周转天数</div></div>
          </div>

          <div class="chart-box">
            <div style="font-size:13.5px;font-weight:800;margin-bottom:10px">看板可视化槽位（每满 1 箱挂 1 张看板）</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              ${Array.from({ length: Math.min(cards, 36) }, (_, i) => `
                <div style="padding:8px 12px;border-radius:10px;background:#EAF6EF;border:1.5px solid #BFE3CE;font-family:var(--mono);font-size:12px;font-weight:800;color:#1F7A50">
                  KB-${String(i + 1).padStart(2, "0")} · ${containerQty}件
                </div>`).join("")}
              ${cards > 36 ? `<div style="padding:8px 12px;font-size:12.5px;color:var(--dim)">… 共 ${cards} 张看板</div>` : ""}
            </div>
          </div>

          <div class="advice-box">
            <strong>持续瘦身杠杆：</strong>如果通过 SMED 快速换模或加密水蜘蛛配送频次，把补货提前期 L 从 <strong>${leadDays} 天</strong>压缩一半至 <strong>${(leadDays / 2).toFixed(2)} 天</strong>，看板张数立刻从 <strong>${cards} 张</strong>降到 <strong>${halfCards} 张</strong>，线边库存直接释放 <strong>${((cards - halfCards) * containerQty)} 件</strong>！
          </div>
        </div>
      </div>
    `;
  }

  function renderSmedTool() {
    const baseTotal = state.smed.reduce((s, x) => s + x.min, 0);
    const currInt = state.smed.reduce((s, x) => s + (x.ext ? 0 : x.fast ? x.fastMin : x.min), 0);
    const currExt = state.smed.reduce((s, x) => s + (x.ext ? (x.fast ? x.fastMin : x.min) : 0), 0);
    const cutPct = baseTotal > 0 ? ((baseTotal - currInt) / baseTotal) * 100 : 0;

    return `
      <div class="calc-grid">
        <div class="calc-panel" style="grid-column: 1 / -1">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px">
            <div>
              <h3>SMED 快速换模交互沙盘</h3>
              <p class="calc-desc" style="margin:0">动手把本可在开机时准备的步骤切为「外部作业」，再对内部拆装启用「快拆定位」，亲眼看停机时间如何从 ${baseTotal} 分钟跌进个位数！</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="rel-chip" data-smed-preset="raw">重置为原始状态 (${baseTotal} 分)</button>
              <button type="button" class="rel-chip" style="background:#EAF6EF;color:#1F7A50;border-color:#BFE3CE" data-smed-preset="opt">一键看 SMED 优化后效果</button>
            </div>
          </div>

          <div class="res-kpis">
            <div class="res-kpi" style="--c:#8C9C92"><div class="v">${baseTotal} 分</div><div class="l">原始停机换模耗时</div></div>
            <div class="res-kpi" style="--c:${currInt < 10 ? "#2E9E6B" : "#E8713A"}"><div class="v">${currInt.toFixed(1)} 分</div><div class="l">当前停机内部耗时</div></div>
            <div class="res-kpi" style="--c:#3B82C4"><div class="v">${currExt.toFixed(1)} 分</div><div class="l">已外置开机准备耗时</div></div>
            <div class="res-kpi" style="--c:#2E9E6B"><div class="v">-${cutPct.toFixed(0)}%</div><div class="l">停机时间压缩幅度</div></div>
          </div>

          <div class="smed-list">
            ${state.smed
              .map((step, i) => {
                const effMin = step.fast ? step.fastMin.toFixed(1) : step.min;
                return `
                  <div class="smed-row${step.ext ? " is-ext" : ""}">
                    <div>
                      <strong>${i + 1}. ${esc(step.name)}</strong>
                      <span style="margin-left:10px;font-family:var(--mono);font-size:12.5px;color:var(--dim)">原 ${step.min} 分 → 现 ${effMin} 分</span>
                    </div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap">
                      <button type="button" class="smed-toggle ${step.ext ? "ext" : "int"}" data-smed-ext="${i}">
                        ${step.ext ? "外部作业（不停机）" : "内部作业（停机中）"}
                      </button>
                      <button type="button" class="smed-toggle" style="background:${step.fast ? "#1B2A22" : "#FFF"};color:${step.fast ? "#FFF" : "var(--fg-soft)"}" data-smed-fast="${i}">
                        ${step.fast ? "✓ 已加装快拆/定位" : "+ 启用快拆/免调优化"}
                      </button>
                    </div>
                  </div>`;
              })
              .join("")}
          </div>

          <div class="advice-box">
            ${
              currInt < 10
                ? `🎉 达成 <strong>Single-Minute（个位数分钟）换模</strong>！停机时间已压至 <strong>${currInt.toFixed(1)} 分钟</strong>（下降 ${cutPct.toFixed(0)}%），现在可以放心地把生产批量缩小一半以上、大幅释放现金流！`
                : `💡 继续尝试：先把“找模具、搬运预热、找工具、送回旧模”切为<strong>外部作业</strong>（0 成本立减一半停机），再给拆装与试调加上<strong>快拆夹具与限位刻度</strong>！`
            }
          </div>
        </div>
      </div>
    `;
  }

  /* ========================================================================
     VIEW 4: 36 题精益实战情景刷题台
     ======================================================================== */
  function initQuizList() {
    if (state.quizFilter === "all") {
      state.quizList = QUIZ.slice();
    } else if (state.quizFilter === "wrong") {
      state.quizList = QUIZ.filter((q) => state.progress.wrongQuizIds.includes(q.id));
    } else if (state.quizFilter === "mock10") {
      state.quizList = QUIZ.slice().sort(() => Math.random() - 0.5).slice(0, 10);
    } else {
      state.quizList = QUIZ.filter((q) => q.mod === state.quizFilter);
    }
    state.quizIdx = 0;
    state.quizAnswered = null;
    state.quizSessionRight = 0;
  }

  function renderQuiz() {
    if (!state.quizList.length && state.quizFilter !== "wrong") initQuizList();
    const wrongCount = state.progress.wrongQuizIds.length;
    const q = state.quizList[state.quizIdx];

    const filterButtons = `
      <div class="quiz-bar">
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <button type="button" class="gl-chip${state.quizFilter === "all" ? " active" : ""}" data-qf="all">全部 36 题</button>
          <button type="button" class="gl-chip${state.quizFilter === "mock10" ? " active" : ""}" data-qf="mock10">随机 10 题模拟测验</button>
          <button type="button" class="gl-chip${state.quizFilter === "wrong" ? " active" : ""}" data-qf="wrong">错题回炉 (${wrongCount})</button>
        </div>
        <select id="quizModSelect" style="padding:7px 12px;border-radius:999px;border:1px solid var(--line-strong);background:#FFF;font-size:13px;font-weight:600">
          <option value="all" ${state.quizFilter === "all" ? "selected" : ""}>按章节专项刷题…</option>
          ${MODS.map((m) => `<option value="${m.id}" ${state.quizFilter === m.id ? "selected" : ""}>${m.num} ${esc(m.title.split("：")[0].split("（")[0])}</option>`).join("")}
        </select>
      </div>
    `;

    if (!q) {
      return `
        <div class="section-head" style="margin-top:0"><div><h2>精益实战情景刷题台</h2><p>检验真实车间计算与反直觉判断，错题自动收入错题本</p></div></div>
        ${filterButtons}
        <div class="quiz-card" style="text-align:center">
          <h3 style="margin:0 0 10px">🎉 当前错题本已清空！</h3>
          <p style="color:var(--dim);margin:0 0 20px">你已经攻克了全部标记过的错题，试试做一组 10 题随机模拟测验吧。</p>
          <button type="button" class="btn-primary" data-qf="mock10">开始随机 10 题测验 →</button>
        </div>
      `;
    }

    const modObj = MODS.find((m) => m.id === q.mod);
    const isFinished = state.quizIdx >= state.quizList.length - 1 && state.quizAnswered !== null;

    return `
      <div class="section-head" style="margin-top:0">
        <div>
          <h2>精益实战情景刷题台</h2>
          <p>覆盖全 12 章核心公式、车间场景与推行潜规则（共 ${QUIZ.length} 道实战题）</p>
        </div>
      </div>
      ${filterButtons}
      <div class="quiz-card">
        <div class="q-meta">
          <span>第 ${state.quizIdx + 1} / ${state.quizList.length} 题 · 关联章节：${modObj ? `${modObj.num} ${esc(modObj.title.split("：")[0].split("（")[0])}` : ""}</span>
          <span>本轮已答对 ${state.quizSessionRight} 题</span>
        </div>
        <h3 class="q-text">${esc(q.q)}</h3>
        <div class="q-opts">
          ${q.opts
            .map((opt, oi) => {
              let cls = "q-opt";
              if (state.quizAnswered !== null) {
                if (oi === q.ans) cls += " correct";
                else if (oi === state.quizAnswered) cls += " wrong";
              }
              const letter = ["A", "B", "C", "D"][oi];
              return `
                <button type="button" class="${cls}" data-q-ans="${oi}" ${state.quizAnswered !== null ? "disabled" : ""}>
                  <span style="font-family:var(--mono);font-weight:800">${letter}.</span>
                  <span>${esc(opt)}</span>
                </button>`;
            })
            .join("")}
        </div>

        ${
          state.quizAnswered !== null
            ? `
            <div class="q-exp">
              <strong>${state.quizAnswered === q.ans ? "✅ 回答正确！" : "❌ 选错了，已加入错题本回炉"}</strong>
              <p style="margin:6px 0 0">${esc(q.exp)}</p>
              <div style="margin-top:14px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px">
                ${modObj ? `<button type="button" class="rel-chip" data-open-mod="${modObj.id}">📖 复盘第 ${modObj.num} 章精讲 →</button>` : ""}
                ${
                  isFinished
                    ? `<button type="button" class="btn-primary" data-qf="mock10">本组完成（答对 ${state.quizSessionRight}/${state.quizList.length}）· 再测一组 →</button>`
                    : `<button type="button" class="btn-primary" data-q-next>下一题 →</button>`
                }
              </div>
            </div>`
            : ""
        }
      </div>
    `;
  }

  /* ========================================================================
     VIEW 5: 42 条中/英/日三语精益术语词典
     ======================================================================== */
  function renderGlossary() {
    const cats = ["全部", ...Array.from(new Set(GLOSSARY.map((g) => g.cat)))];
    const q = state.glQuery.trim().toLowerCase();
    const list = GLOSSARY.filter((g) => {
      const catOk = state.glCat === "全部" || g.cat === state.glCat;
      if (!catOk) return false;
      if (!q) return true;
      return (
        g.zh.toLowerCase().includes(q) ||
        g.en.toLowerCase().includes(q) ||
        g.jp.toLowerCase().includes(q) ||
        g.romaji.toLowerCase().includes(q) ||
        g.def.toLowerCase().includes(q)
      );
    });

    return `
      <div class="section-head" style="margin-top:0">
        <div>
          <h2>中 / 英 / 日 三语精益核心术语词典</h2>
          <p>精益源自丰田，进外企、日企或读原典必查。支持直接输入中文、英文或日语罗马音瞬间检索</p>
        </div>
      </div>

      <div class="gl-controls">
        <input type="text" class="gl-search" id="glSearchInput" value="${esc(state.glQuery)}" placeholder="搜术语：如 Muda、Kanban、自働化、山积表、Poka-Yoke、PFEP…" />
        <span style="font-size:13px;color:var(--dim);font-family:var(--mono)">匹配 ${list.length} / ${GLOSSARY.length} 条</span>
      </div>

      <div class="gl-cats">
        ${cats
          .map(
            (c) => `<button type="button" class="gl-chip${state.glCat === c ? " active" : ""}" data-gl-cat="${esc(c)}">${esc(c)}</button>`
          )
          .join("")}
      </div>

      <div class="gl-grid">
        ${list
          .map((g) => {
            const m = MODS.find((x) => x.id === g.mod);
            return `
              <article class="gl-card">
                <div class="gl-head">
                  <span class="gl-zh">${esc(g.zh)}</span>
                  <span class="gl-cat">${esc(g.cat)}</span>
                </div>
                <div class="gl-langs">
                  <span>EN: ${esc(g.en)}</span>
                  <span class="gl-jp">JP: ${esc(g.jp)} (${esc(g.romaji)})</span>
                </div>
                <p class="gl-def">${esc(g.def)}</p>
                ${m ? `<button type="button" class="gl-jump" data-open-mod="${m.id}">查看关联章节：${m.num} ${esc(m.title.split("：")[0].split("（")[0])} →</button>` : ""}
              </article>`;
          })
          .join("")}
      </div>
    `;
  }

  /* ========================================================================
     VIEW 6: 车间实战模板库
     ======================================================================== */
  function renderTemplates() {
    return `
      <div class="section-head" style="margin-top:0">
        <div>
          <h2>车间实战模板库（免费一键复制 / 打印带走）</h2>
          <p>去形式主义，全部为一线精益改善高频刚需表格，可直接粘贴进飞书、Word、Notion 或打印带入车间</p>
        </div>
      </div>
      <div class="tpl-grid">
        ${TEMPLATES.map(
          (t) => `
          <article class="tpl-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
              <span class="la-pill" style="--c:${t.accent}">${esc(t.badge)}</span>
              <button type="button" class="btn-primary" style="padding:7px 15px;font-size:12.5px;background:${t.accent}" data-copy-tpl="${t.id}">一键复制模板</button>
            </div>
            <h3 style="margin:0;font-size:19px;font-weight:900">${esc(t.title)}</h3>
            <p style="margin:0;font-size:13.5px;color:var(--fg-soft)">${esc(t.desc)}</p>
            <pre class="tpl-pre">${esc(t.content)}</pre>
          </article>`
        ).join("")}
      </div>
    `;
  }

  /* ========================================================================
     Global Search Modal (⌘K)
     ======================================================================== */
  function openSearch() {
    $("#searchMask").classList.add("open");
    $("#searchMask").setAttribute("aria-hidden", "false");
    const inp = $("#globalSearchInput");
    inp.value = "";
    renderSearchResults("");
    setTimeout(() => inp.focus(), 30);
  }

  function closeSearch() {
    $("#searchMask").classList.remove("open");
    $("#searchMask").setAttribute("aria-hidden", "true");
  }

  function renderSearchResults(raw) {
    const q = raw.trim().toLowerCase();
    const hits = [];

    MODS.forEach((m) => {
      const hay = `${m.num} ${m.title} ${m.enTitle} ${m.jpTerm} ${m.summary} ${m.coreConcepts.map((c) => c.name).join(" ")}`.toLowerCase();
      if (!q || hay.includes(q)) {
        hits.push({
          type: `第 ${m.num} 章`,
          title: m.title,
          sub: m.jpTerm,
          action: () => switchView("learn", { modId: m.id })
        });
      }
    });

    const toolList = [
      { id: "takt", title: "节拍时间 & 山积表（Yamazumi）平衡模拟器", sub: "Takt Time / LOB / ECRS" },
      { id: "oee", title: "OEE 设备综合效率仪表盘", sub: "时间稼动率 × 性能稼动率 × 良品率" },
      { id: "vsm", title: "VSM 价值流增值比（PCE）计算器", sub: "交付周期 Lead Time vs 增值时间" },
      { id: "kanban", title: "看板张数（Kanban）测算器", sub: "超市最大库存与补货提前期" },
      { id: "smed", title: "SMED 快速换模交互沙盘", sub: "内部转外部换模模拟" }
    ];
    toolList.forEach((t) => {
      if (!q || `${t.title} ${t.sub}`.toLowerCase().includes(q)) {
        hits.push({
          type: "计算器",
          title: t.title,
          sub: t.sub,
          action: () => switchView("tools", { tool: t.id })
        });
      }
    });

    GLOSSARY.forEach((g) => {
      if (q && `${g.zh} ${g.en} ${g.jp} ${g.romaji} ${g.def}`.toLowerCase().includes(q)) {
        hits.push({
          type: "三语术语",
          title: `${g.zh} · ${g.en}`,
          sub: `${g.jp} (${g.romaji}) — ${g.def.slice(0, 38)}…`,
          action: () => {
            state.glQuery = g.zh;
            state.glCat = "全部";
            switchView("glossary");
          }
        });
      }
    });

    const limited = hits.slice(0, 14);
    const box = $("#searchResults");
    if (!limited.length) {
      box.innerHTML = `<div style="padding:24px;text-align:center;color:var(--dim);font-size:14px">没有找到与「${esc(raw)}」相关的内容，换个关键词试试</div>`;
      return;
    }

    box.innerHTML = limited
      .map(
        (h, i) => `
      <button type="button" class="sm-item" data-sm-idx="${i}">
        <div>
          <div style="font-size:14.5px;font-weight:800">${esc(h.title)}</div>
          <div style="font-size:12px;color:var(--dim)">${esc(h.sub)}</div>
        </div>
        <span class="sm-item-type">${esc(h.type)}</span>
      </button>`
      )
      .join("");

    box._handlers = limited.map((h) => h.action);
  }

  /* ========================================================================
     Render Master & Events
     ======================================================================== */
  function render() {
    const main = $("#appMain");
    if (state.view === "overview") main.innerHTML = renderOverview();
    else if (state.view === "learn") main.innerHTML = renderLearn();
    else if (state.view === "tools") main.innerHTML = renderTools();
    else if (state.view === "quiz") main.innerHTML = renderQuiz();
    else if (state.view === "glossary") main.innerHTML = renderGlossary();
    else if (state.view === "templates") main.innerHTML = renderTemplates();
    updateTopProgress();
  }

  document.addEventListener("click", (e) => {
    const viewBtn = e.target.closest("[data-view]");
    if (viewBtn) {
      switchView(viewBtn.dataset.view);
      return;
    }

    const modBtn = e.target.closest("[data-open-mod]");
    if (modBtn) {
      switchView("learn", { modId: modBtn.dataset.openMod });
      return;
    }

    const toggleDone = e.target.closest("[data-toggle-done]");
    if (toggleDone) {
      const id = toggleDone.dataset.toggleDone;
      const i = state.progress.doneMods.indexOf(id);
      if (i >= 0) {
        state.progress.doneMods.splice(i, 1);
        showToast("已取消该章掌握标记");
      } else {
        state.progress.doneMods.push(id);
        showToast("✓ 太棒了！已记录掌握本章");
      }
      saveProgress();
      render();
      return;
    }

    const jumpTool = e.target.closest("[data-jump-tool]");
    if (jumpTool) {
      switchView("tools", { tool: jumpTool.dataset.jumpTool });
      return;
    }

    const toolTab = e.target.closest("[data-tool]");
    if (toolTab) {
      state.tool = toolTab.dataset.tool;
      render();
      return;
    }

    // Takt presets & station actions
    if (e.target.closest("[data-takt-add]")) {
      state.takt.stations.push({ name: `${state.takt.stations.length + 1}. 新工位`, ct: 45 });
      render();
      return;
    }
    const delSt = e.target.closest("[data-st-del]");
    if (delSt && state.takt.stations.length > 2) {
      state.takt.stations.splice(Number(delSt.dataset.stDel), 1);
      render();
      return;
    }
    const presetTakt = e.target.closest("[data-takt-preset]");
    if (presetTakt) {
      if (presetTakt.dataset.taktPreset === "before") {
        state.takt = {
          availMin: 450,
          demand: 450,
          stations: [
            { name: "1. 开料/备件", ct: 42 },
            { name: "2. 主体装配", ct: 68 },
            { name: "3. 五金紧固", ct: 34 },
            { name: "4. 表面质检", ct: 52 },
            { name: "5. 包装贴标", ct: 36 }
          ]
        };
      } else {
        state.takt = {
          availMin: 450,
          demand: 450,
          stations: [
            { name: "1. 开料+预装", ct: 56 },
            { name: "2. 主体装配", ct: 58 },
            { name: "3. 五金+初检", ct: 55 },
            { name: "4. 终检+包装", ct: 54 }
          ]
        };
      }
      render();
      return;
    }

    // SMED interactions
    const smedExt = e.target.closest("[data-smed-ext]");
    if (smedExt) {
      const idx = Number(smedExt.dataset.smedExt);
      state.smed[idx].ext = !state.smed[idx].ext;
      render();
      return;
    }
    const smedFast = e.target.closest("[data-smed-fast]");
    if (smedFast) {
      const idx = Number(smedFast.dataset.smedFast);
      state.smed[idx].fast = !state.smed[idx].fast;
      render();
      return;
    }
    const smedPreset = e.target.closest("[data-smed-preset]");
    if (smedPreset) {
      const opt = smedPreset.dataset.smedPreset === "opt";
      state.smed.forEach((s, i) => {
        s.ext = opt && [0, 1, 2, 7].includes(i);
        s.fast = opt && [3, 4, 5, 6].includes(i);
      });
      render();
      return;
    }

    // Quiz events
    const quizMod = e.target.closest("[data-quiz-mod]");
    if (quizMod) {
      switchView("quiz", { quizFilter: quizMod.dataset.quizMod });
      return;
    }
    const qfBtn = e.target.closest("[data-qf]");
    if (qfBtn) {
      state.quizFilter = qfBtn.dataset.qf;
      initQuizList();
      render();
      return;
    }
    const qAns = e.target.closest("[data-q-ans]");
    if (qAns && state.quizAnswered === null) {
      const choice = Number(qAns.dataset.qAns);
      const q = state.quizList[state.quizIdx];
      state.quizAnswered = choice;
      if (choice === q.ans) {
        state.quizSessionRight++;
        if (!state.progress.rightQuizIds.includes(q.id)) state.progress.rightQuizIds.push(q.id);
        state.progress.wrongQuizIds = state.progress.wrongQuizIds.filter((id) => id !== q.id);
      } else {
        if (!state.progress.wrongQuizIds.includes(q.id)) state.progress.wrongQuizIds.push(q.id);
      }
      saveProgress();
      render();
      return;
    }
    if (e.target.closest("[data-q-next]")) {
      state.quizIdx++;
      state.quizAnswered = null;
      render();
      return;
    }

    // Glossary category
    const glCat = e.target.closest("[data-gl-cat]");
    if (glCat) {
      state.glCat = glCat.dataset.glCat;
      render();
      return;
    }

    // Copy template
    const copyTpl = e.target.closest("[data-copy-tpl]");
    if (copyTpl) {
      const tpl = TEMPLATES.find((t) => t.id === copyTpl.dataset.copyTpl);
      if (tpl && navigator.clipboard) {
        navigator.clipboard.writeText(tpl.content).then(() => showToast(`已复制「${tpl.title}」✓`));
      }
      return;
    }

    // Search result click
    const smItem = e.target.closest("[data-sm-idx]");
    if (smItem) {
      const handlers = $("#searchResults")._handlers || [];
      const fn = handlers[Number(smItem.dataset.smIdx)];
      closeSearch();
      if (fn) fn();
    }
  });

  // Input & Change listeners
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "globalSearchInput") {
      renderSearchResults(t.value);
      return;
    }
    if (t.id === "glSearchInput") {
      state.glQuery = t.value;
      const pos = t.selectionStart;
      render();
      const nextInp = $("#glSearchInput");
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(pos, pos);
      }
      return;
    }
    if (t.dataset.taktField) {
      state.takt[t.dataset.taktField] = Math.max(1, Number(t.value) || 1);
      render();
      return;
    }
    if (t.dataset.stName !== undefined) {
      state.takt.stations[Number(t.dataset.stName)].name = t.value;
      return;
    }
    if (t.dataset.stCt !== undefined) {
      state.takt.stations[Number(t.dataset.stCt)].ct = Math.max(1, Number(t.value) || 1);
      render();
      return;
    }
    if (t.dataset.oeeField) {
      state.oee[t.dataset.oeeField] = Math.max(0, Number(t.value) || 0);
      render();
      return;
    }
    if (t.hasAttribute("data-vsm-work")) {
      state.vsm.workMinPerDay = Math.max(60, Number(t.value) || 480);
      render();
      return;
    }
    if (t.dataset.vsmName !== undefined) {
      state.vsm.steps[Number(t.dataset.vsmName)].name = t.value;
      return;
    }
    if (t.dataset.vsmWait !== undefined) {
      state.vsm.steps[Number(t.dataset.vsmWait)].waitDays = Math.max(0, Number(t.value) || 0);
      render();
      return;
    }
    if (t.dataset.vsmVa !== undefined) {
      state.vsm.steps[Number(t.dataset.vsmVa)].vaSec = Math.max(0, Number(t.value) || 0);
      render();
      return;
    }
    if (t.dataset.kbField) {
      state.kanban[t.dataset.kbField] = Math.max(0, Number(t.value) || 0);
      render();
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.checkKey) {
      state.progress.checks[t.dataset.checkKey] = t.checked;
      saveProgress();
      return;
    }
    if (t.id === "quizModSelect") {
      state.quizFilter = t.value;
      initQuizList();
      render();
      return;
    }
    if (t.dataset.stName !== undefined || t.dataset.vsmName !== undefined) {
      render();
    }
  });

  $("#openSearch").addEventListener("click", openSearch);
  $("#closeSearch").addEventListener("click", closeSearch);
  $("#searchMask").addEventListener("click", (e) => {
    if (e.target.id === "searchMask") closeSearch();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openSearch();
    } else if (e.key === "Escape" && $("#searchMask").classList.contains("open")) {
      closeSearch();
    }
  });

  // Support URL params like ?view=tools&tool=oee or ?mod=vsm
  const params = new URLSearchParams(location.search);
  if (params.get("mod")) {
    state.view = "learn";
    state.modId = params.get("mod");
  } else if (params.get("view")) {
    state.view = params.get("view");
    if (params.get("tool")) state.tool = params.get("tool");
  }

  initQuizList();
  render();
})();
