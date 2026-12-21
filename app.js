/**
 * 「阿来爱生活」官网交互与滚动大片引擎（春日清新利他版）
 */
(function () {
  "use strict";

  const DATA = window.SITE_DATA;
  if (!DATA) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ------------------------------------------------------------------------
     1. 渲染全部页面板块
     ------------------------------------------------------------------------ */
  function renderBrandAndNav() {
    const { brand, projects } = DATA;
    $("#brandName").textContent = brand.name;
    $("#heroEyebrow").textContent = brand.eyebrow;
    $("#heroLine1").textContent = brand.heroLine1;
    $("#heroLine2").textContent = brand.heroLine2;
    $("#heroBio").textContent = brand.bio;
    $("#cueTitle").textContent = brand.scrollCueTitle;
    $("#cueSub").textContent = brand.scrollCueSub;

    const navItems = [
      { id: "top", label: "首页", color: "#2E9E6B", dot: false },
      ...projects.map((p) => ({ id: p.id, label: p.shortNav, color: p.accent, dot: true })),
      { id: "updates", label: "阿来锦囊", color: "#E8713A", dot: false },
      { id: "now", label: "春日近况", color: "#2E9E6B", dot: false },
      { id: "me", label: "交个朋友", color: "#3B82C4", dot: false }
    ];

    $("#navLinks").innerHTML = navItems
      .map(
        (item, idx) => `
        <a class="nav-link${idx === 0 ? " on" : ""}" href="#${item.id}" data-target="${item.id}" style="--c:${item.color}">
          ${item.dot ? '<i class="dot" aria-hidden="true"></i>' : ""}
          <span>${esc(item.label)}</span>
        </a>`
      )
      .join("");

    const pillsHtml = [
      ...projects.map(
        (p) => `
        <a class="hero-pill" href="#${p.id}" style="--c:${p.accent}">
          <i class="dot" aria-hidden="true"></i>
          <span>${esc(p.num)} ${esc(p.shortNav)}</span>
        </a>`
      ),
      `<a class="hero-pill pill-ghost" href="#updates" style="--c:#E8713A"><span>可直接带走的锦囊 (${DATA.updates.length}) →</span></a>`,
      `<a class="hero-pill pill-ghost" href="#now" style="--c:#2E9E6B"><span>春日近况 →</span></a>`
    ].join("");
    $("#heroPills").innerHTML = pillsHtml;
  }

  function renderShowcases() {
    const html = DATA.projects
      .map(
        (p) => `
        <section class="act" id="${p.id}" data-accent="${p.accent}" data-name="${esc(p.shortNav)}" style="--ac:${p.accent}">
          <div class="pin">
            <div class="ghost" aria-hidden="true">${esc(p.slug)}</div>
            <div class="act-grid">
              <div class="act-copy">
                <div class="from-badge">✿ 你刚从这个工具页面过来</div>
                <div class="idx">
                  <span class="idx-num">${esc(p.num)}</span>
                  <span class="idx-meta">${esc(p.category)} · ${esc(p.tag)}</span>
                </div>
                ${p.forWho ? `<div class="for-who">${esc(p.forWho)}</div>` : ""}
                <h2 class="act-title">${esc(p.title)}</h2>
                <div class="stat">
                  <span class="stat-num">${esc(p.statNumber)}</span>
                  <span class="stat-unit">${esc(p.statUnit)}</span>
                </div>
                <p class="desc">${esc(p.desc)}</p>
                <ul class="ft">
                  ${p.features.map((f) => `<li>${f}</li>`).join("")}
                </ul>
                <div class="act-actions">
                  ${
                    p.directUrl
                      ? `<a class="go" href="${esc(p.directUrl)}"><span>${esc(p.ctaText || "立即进入")}</span><span aria-hidden="true">→</span></a>
                         <button type="button" class="go-sec" data-open-project="${p.id}">查看详细介绍</button>`
                      : `<button type="button" class="go" data-open-project="${p.id}">
                           <span>${esc(p.ctaText || "查看详情与用法")}</span>
                           <span aria-hidden="true">→</span>
                         </button>
                         ${
                           p.externalUrl
                             ? `<a class="go-sec" href="${esc(p.externalUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.externalLabel || "免费获取 ↗")}</a>`
                             : ""
                         }`
                  }
                </div>
              </div>

              <div class="vis" data-open-project="${p.id}" role="button" tabindex="0" aria-label="展开查看 ${esc(p.title)} 使用指南与细节">
                <div class="dk-wrap">
                  <div class="dk">
                    <img src="${esc(p.deskImg)}" alt="${esc(p.title)} 桌面端预览" loading="lazy" width="1680" height="1050" />
                  </div>
                </div>
                <div class="mb">
                  <img src="${esc(p.mobImg)}" alt="${esc(p.title)} 移动端预览" loading="lazy" width="693" height="1500" />
                </div>
                <span class="vis-hint">点击预览图，带走完整使用方法与清单 ↗</span>
              </div>
            </div>
          </div>
        </section>`
      )
      .join("");

    $("#showcases").innerHTML = html;
  }

  let activeCategory = "全部";

  function renderUpdates() {
    const categories = ["全部", ...Array.from(new Set(DATA.updates.map((u) => u.category)))];
    $("#filterBar").innerHTML = categories
      .map(
        (cat) => `
        <button type="button" class="filter-chip${cat === activeCategory ? " active" : ""}" data-cat="${esc(cat)}">
          ${esc(cat)}
        </button>`
      )
      .join("");

    const filtered =
      activeCategory === "全部"
        ? DATA.updates
        : DATA.updates.filter((u) => u.category === activeCategory);

    $("#updatesList").innerHTML = filtered
      .map(
        (u) => `
        <button type="button" class="update-card" data-open-post="${u.id}" style="--c:${u.accent}">
          <div class="u-date">${esc(u.date)}</div>
          <div>
            <div class="u-cat">${esc(u.category)}</div>
            <h3 class="u-title">${esc(u.title)}</h3>
            <p class="u-summary">${esc(u.summary)}</p>
            <div class="u-tags">
              ${u.tags.map((t) => `<span class="u-tag"># ${esc(t)}</span>`).join("")}
            </div>
          </div>
          <div class="u-arrow">带走干货 →</div>
        </button>`
      )
      .join("");
  }

  function renderNow() {
    const { now } = DATA;
    $("#nowTitle").textContent = now.title;
    $("#nowSub").textContent = now.subtitle;
    $("#nowUpdated").textContent = now.updatedLabel;

    $("#nowGrid").innerHTML = now.items
      .map(
        (item) => `
        <article class="now-card" style="--c:${item.accent}">
          <div class="now-top">
            <span class="now-pillar">${esc(item.code)} · ${esc(item.pillar)}</span>
            <span class="now-status">${esc(item.progress)}</span>
          </div>
          <h3>${esc(item.title)}</h3>
          <p>${esc(item.desc)}</p>
        </article>`
      )
      .join("");
  }

  function renderFooter() {
    const { brand, contact, experiments } = DATA;
    $("#endTitle").textContent = contact.heading;
    $("#endQuote").textContent = brand.manifesto;

    $("#contactLinks").innerHTML = contact.links
      .map((item) => {
        if (item.url) {
          return `
            <a class="contact-item is-link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">
              <span class="contact-label">${esc(item.label)} ↗</span>
              <span class="contact-sub">${esc(item.sub)}</span>
            </a>`;
        }
        return `
          <div class="contact-item is-text">
            <span class="contact-label">${esc(item.label)}</span>
            <span class="contact-sub">${esc(item.sub)}</span>
          </div>`;
      })
      .join("");

    $("#labGrid").innerHTML = experiments
      .map(
        (e) => `
        <div class="lab-card">
          <h4>${esc(e.title)}</h4>
          <div class="lab-meta">${esc(e.meta)}</div>
          <p>${esc(e.desc)}</p>
        </div>`
      )
      .join("");

    $("#legalLeft").textContent = brand.copyright;
    $("#legalRight").textContent = brand.footerNote;
  }

  /* ------------------------------------------------------------------------
     2. 站内详情抽屉（利他行动清单优先）
     ------------------------------------------------------------------------ */
  const drawer = $("#drawer");
  const backdrop = $("#drawerBackdrop");
  const drawerBody = $("#drawerBody");
  const drawerKicker = $("#drawerKicker");

  function openProjectDrawer(id, pushHash = true) {
    const p = DATA.projects.find((item) => item.id === id);
    if (!p) return;

    drawer.style.setProperty("--dc", p.accent);
    drawerKicker.textContent = `${p.num} · ${p.category} · ${p.slug}`;

    const d = p.detail;
    drawerBody.innerHTML = `
      <h3 class="d-title">${esc(p.title)}</h3>
      <div class="d-status">${esc(d.status)}</div>

      <div class="d-preview">
        <img src="${esc(p.deskImg)}" alt="${esc(p.title)} 预览图" />
      </div>

      <div class="d-metrics">
        ${d.metrics
          .map(
            (m) => `
          <div class="d-metric">
            <div class="d-metric-val">${esc(m.value)}</div>
            <div class="d-metric-lab">${esc(m.label)}</div>
          </div>`
          )
          .join("")}
      </div>

      ${
        d.takeaways && d.takeaways.length
          ? `<div class="d-takeaway-box">
              <h4>✿ 你现在就能直接带走的实用动作 / 获取方式</h4>
              <ul class="d-list">
                ${d.takeaways.map((t) => `<li>${esc(t)}</li>`).join("")}
              </ul>
            </div>`
          : ""
      }

      <div class="d-block">
        <h4>为什么做这件事？</h4>
        <p>${esc(d.background)}</p>
        ${d.forWho ? `<p><strong>最适合谁：</strong>${esc(d.forWho)}</p>` : ""}
      </div>

      <div class="d-block">
        <h4>核心亮点与工程保障</h4>
        <ul class="d-list">
          ${d.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}
        </ul>
      </div>

      <div class="d-block">
        <h4>实现技术栈</h4>
        <div class="d-stack">
          ${d.stack.map((s) => `<span class="d-chip">${esc(s)}</span>`).join("")}
        </div>
      </div>

      ${d.sanitizationNote ? `<div class="d-note">${esc(d.sanitizationNote)}</div>` : ""}

      <div class="d-footer-actions">
        ${
          p.externalUrl
            ? `<a class="go" style="--ac:${p.accent}" href="${esc(p.externalUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.externalLabel || "免费获取 ↗")}</a>`
            : ""
        }
        <button type="button" class="go-sec" data-copy-link="#project/${p.id}">复制分享链接给朋友</button>
      </div>
    `;

    showDrawer();
    if (pushHash) history.replaceState(null, "", `#project/${p.id}`);
  }

  function openPostDrawer(id, pushHash = true) {
    const post = DATA.updates.find((u) => u.id === id);
    if (!post) return;

    drawer.style.setProperty("--dc", post.accent);
    drawerKicker.textContent = `${post.date} · ${post.category}`;

    drawerBody.innerHTML = `
      <h3 class="d-title">${esc(post.title)}</h3>
      <div class="u-tags" style="margin-top:14px">
        ${post.tags.map((t) => `<span class="u-tag"># ${esc(t)}</span>`).join("")}
      </div>

      <div class="d-takeaway-box">
        <h4>✿ 一句话看懂这篇能帮你解决什么</h4>
        <p style="margin:0;color:var(--fg);font-size:15px;line-height:1.75">${esc(post.summary)}</p>
      </div>

      <div class="d-block">
        <h4>完整分享</h4>
        ${post.body.map((para) => `<p>${esc(para)}</p>`).join("")}
      </div>

      <div class="d-footer-actions">
        ${
          post.externalUrl
            ? `<a class="go" style="--ac:${post.accent}" href="${esc(post.externalUrl)}" target="_blank" rel="noopener noreferrer">免费下载 / 查看关联工具 ↗</a>`
            : ""
        }
        <button type="button" class="go-sec" data-copy-link="#post/${post.id}">复制这篇文章分享给朋友</button>
      </div>
    `;

    showDrawer();
    if (pushHash) history.replaceState(null, "", `#post/${post.id}`);
  }

  function showDrawer() {
    drawerBody.scrollTop = 0;
    backdrop.classList.add("open");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeDrawer() {
    backdrop.classList.remove("open");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (location.hash.startsWith("#project/") || location.hash.startsWith("#post/")) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  /* ------------------------------------------------------------------------
     3. 滚动大片引擎
     ------------------------------------------------------------------------ */
  function initScrollEngine() {
    const acts = $$(".act");
    const sections = [
      { id: "top", el: $("#top"), accent: "#2E9E6B", name: "首页" },
      ...acts.map((el) => ({
        id: el.id,
        el,
        accent: el.dataset.accent || "#2E9E6B",
        name: el.dataset.name || ""
      })),
      { id: "updates", el: $("#updates"), accent: "#E8713A", name: "阿来锦囊" },
      { id: "now", el: $("#now"), accent: "#2E9E6B", name: "春日近况" },
      { id: "me", el: $("#me"), accent: "#3B82C4", name: "交个朋友" }
    ];

    const navMap = new Map($$(".nav-link").map((a) => [a.dataset.target, a]));
    const bar = $("#progressBar");
    const cue = $("#scrollCue");
    const nextPill = $("#nextPill");
    const nextName = $("#nextName");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ticking = false;
    let currentNextId = sections[1]?.id || "updates";

    function update() {
      ticking = false;
      const scrollY = window.scrollY;
      const vh = window.innerHeight;
      const docH = Math.max(1, document.documentElement.scrollHeight - vh);
      const pct = Math.min(100, Math.max(0, (scrollY / docH) * 100));
      bar.style.width = pct.toFixed(2) + "%";

      cue.classList.toggle("hide", scrollY > Math.min(180, vh * 0.25));

      const isDesktop = window.innerWidth > 900 && !reduceMotion;
      acts.forEach((act) => {
        if (!isDesktop) {
          act.style.setProperty("--e", "1");
          act.style.setProperty("--p", "0.5");
          return;
        }
        const rect = act.getBoundingClientRect();
        const entry = Math.min(1, Math.max(0, (vh - rect.top) / (vh * 0.85)));
        const track = Math.max(1, rect.height - vh);
        const prog = Math.min(1, Math.max(0, -rect.top / track));
        act.style.setProperty("--e", entry.toFixed(4));
        act.style.setProperty("--p", prog.toFixed(4));
      });

      const probe = vh * 0.38;
      let activeIdx = 0;
      for (let i = 0; i < sections.length; i++) {
        const r = sections[i].el.getBoundingClientRect();
        if (r.top <= probe) {
          activeIdx = i;
        }
      }

      const active = sections[activeIdx];
      document.documentElement.style.setProperty("--ac", active.accent);

      navMap.forEach((link, id) => {
        link.classList.toggle("on", id === active.id);
      });

      const next = sections[activeIdx + 1];
      if (scrollY > vh * 0.35 && next) {
        currentNextId = next.id;
        nextPill.style.setProperty("--nc", next.accent);
        nextName.textContent = next.name;
        nextPill.classList.add("show");
      } else {
        nextPill.classList.remove("show");
      }
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });

    nextPill.addEventListener("click", () => {
      const target = document.getElementById(currentNextId);
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });

    $("#cueBtn").addEventListener("click", () => {
      const firstAct = acts[0];
      if (firstAct) firstAct.scrollIntoView({ behavior: "smooth" });
    });

    update();
  }

  /* ------------------------------------------------------------------------
     4. ?from=<id> 来源横幅
     ------------------------------------------------------------------------ */
  function initReturnBanner() {
    const params = new URLSearchParams(location.search);
    const from = params.get("from");
    if (!from) return;

    const matched = DATA.projects.find((p) => p.id === from);
    if (!matched) return;

    document.body.classList.add("has-return");
    const link = $("#returnLink");
    link.textContent = `← 回到你刚浏览的「${matched.shortNav}」`;
    link.href = `#${matched.id}`;

    const sec = document.getElementById(matched.id);
    if (sec) sec.classList.add("is-origin");

    $("#returnClose").addEventListener("click", () => {
      document.body.classList.remove("has-return");
    });
  }

  /* ------------------------------------------------------------------------
     5. 事件委托与 Hash 路由恢复
     ------------------------------------------------------------------------ */
  function bindEvents() {
    document.addEventListener("click", (e) => {
      const projBtn = e.target.closest("[data-open-project]");
      if (projBtn) {
        openProjectDrawer(projBtn.dataset.openProject);
        return;
      }

      const postBtn = e.target.closest("[data-open-post]");
      if (postBtn) {
        openPostDrawer(postBtn.dataset.openPost);
        return;
      }

      const catBtn = e.target.closest("[data-cat]");
      if (catBtn) {
        activeCategory = catBtn.dataset.cat;
        renderUpdates();
        return;
      }

      const copyBtn = e.target.closest("[data-copy-link]");
      if (copyBtn) {
        const url = location.origin === "null"
          ? copyBtn.dataset.copyLink
          : `${location.origin}${location.pathname}${copyBtn.dataset.copyLink}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => {
            const old = copyBtn.textContent;
            copyBtn.textContent = "已复制分享链接 ✓";
            setTimeout(() => (copyBtn.textContent = old), 1800);
          });
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("open")) {
        closeDrawer();
      }
      if ((e.key === "Enter" || e.key === " ") && document.activeElement?.dataset?.openProject) {
        if (document.activeElement.tagName !== "BUTTON") {
          e.preventDefault();
          openProjectDrawer(document.activeElement.dataset.openProject);
        }
      }
    });

    $("#drawerClose").addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);

    const hash = location.hash;
    if (hash.startsWith("#project/")) {
      openProjectDrawer(hash.slice("#project/".length), false);
    } else if (hash.startsWith("#post/")) {
      openPostDrawer(hash.slice("#post/".length), false);
    }
  }

  renderBrandAndNav();
  renderShowcases();
  renderUpdates();
  renderNow();
  renderFooter();
  initReturnBanner();
  initScrollEngine();
  bindEvents();
})();
