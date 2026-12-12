(function () {
  const DEFAULT_I18N = {
    appUrl: "https://apps.apple.com/app/id6748252719?pt=127697028&ct=rock-field-guide-web&mt=8",
    countText: (n, total) => `${n} of ${total} specimens`,
    emptyTitle: "No specimen matches every active filter",
    emptyCopy: "Field samples often vary in surface color or weathering rind. Broaden your color or streak filter—or snap a quick photo for visual AI identification.",
    resetBtn: "Reset all filters",
    emptyCta: "Identify from a photo on iOS →",
    mohsLabel: "Mohs",
    lusterLabel: "Luster",
    streakLabel: "Streak",
    formulaLabel: "Chemical Formula",
    mohsSgLabel: "Mohs Hardness / Specific Gravity",
    sgPrefix: "SG",
    lusterStreakLabel: "Luster & Streak",
    streakSuffix: "streak",
    cleavageHabitLabel: "Cleavage / Crystal Habit",
    keyFieldTestLabel: "Key field test:",
    lookalikePrefix: "Lookalike Trap:",
    holdingTitle: (name) => `Holding a sample like ${name}?`,
    holdingCopy: "Want instant camera AI identification from a photo—plus hardness, origin, and lookalike checks right on the trail?",
    holdingCta: "Get Mineral & Rock Identifier on iOS →"
  };

  const rawI18n = window.ROCK_I18N || {};
  const i18n = {
    ...DEFAULT_I18N,
    ...rawI18n,
    countText: typeof rawI18n.countText === "function"
      ? rawI18n.countText
      : (rawI18n.countTemplate
        ? (n, total) => rawI18n.countTemplate.replace("{n}", n).replace("{total}", total)
        : DEFAULT_I18N.countText),
    holdingTitle: typeof rawI18n.holdingTitle === "function"
      ? rawI18n.holdingTitle
      : (rawI18n.holdingTitleTemplate
        ? (name) => rawI18n.holdingTitleTemplate.replace("{name}", name)
        : DEFAULT_I18N.holdingTitle)
  };

  const APP_URL = i18n.appUrl;
  const specimens = window.ROCK_SPECIMENS || [];

  const listEl = document.getElementById("specimen-catalog");
  if (!listEl) return;

  const searchInput = document.getElementById("filter-search");
  const colorSelect = document.getElementById("filter-color");
  const lusterSelect = document.getElementById("filter-luster");
  const streakSelect = document.getElementById("filter-streak");
  const categorySelect = document.getElementById("filter-category");
  const mohsChips = Array.from(document.querySelectorAll("[data-mohs-band]"));
  const countEl = document.getElementById("match-count");
  const resetBtn = document.getElementById("reset-filters");

  const state = {
    query: "",
    color: "all",
    luster: "all",
    streak: "all",
    category: "all",
    mohsBand: "all",
    openId: null
  };

  function matchesMohs(spec, band) {
    if (band === "all") return true;
    const [minStr, maxStr] = band.split("-");
    const lo = parseFloat(minStr);
    const hi = parseFloat(maxStr);
    return spec.mohsMax >= lo && spec.mohsMin <= hi;
  }

  function crystalSvg(hex) {
    return `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2.5L19.5 8.5L17 20.5H7L4.5 8.5L12 2.5Z" fill="${hex}" stroke="rgba(26,30,27,0.45)" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M12 2.5L9.8 10.2L12 20.5M12 2.5L14.2 10.2L12 20.5M4.5 8.5L9.8 10.2H14.2L19.5 8.5" stroke="rgba(255,255,255,0.42)" stroke-width="1" stroke-linejoin="round"/>
      </svg>`;
  }

  function chevronSvg() {
    return `
      <svg class="chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m6 9 6 6 6-6"/>
      </svg>`;
  }

  function filterSpecimens() {
    const q = state.query.trim().toLowerCase();
    return specimens.filter((s) => {
      const colorList = s.colorKeys || s.colors || [];
      const lusterVal = s.lusterKey || s.luster;
      const streakVal = s.streakKey || s.streak;
      if (state.color !== "all" && !colorList.includes(state.color)) return false;
      if (state.luster !== "all" && lusterVal !== state.luster) return false;
      if (state.streak !== "all" && streakVal !== state.streak) return false;
      if (state.category !== "all") {
        const isRock = typeof s.isRock === "boolean"
          ? s.isRock
          : /Rock|Volcanic|Fossil|Nodule/i.test(s.category);
        if (state.category === "rock" && !isRock) return false;
        if (state.category === "mineral" && isRock) return false;
      }
      if (!matchesMohs(s, state.mohsBand)) return false;
      if (q) {
        const hay = `${s.name} ${s.category} ${s.formula} ${s.luster} ${s.streak} ${(s.colors || []).join(" ")} ${s.fieldTest} ${s.lookalikeTitle} ${s.lookalikeNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function render() {
    const results = filterSpecimens();
    countEl.textContent = i18n.countText(results.length, specimens.length);

    if (results.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>${i18n.emptyTitle}</h3>
          <p>${i18n.emptyCopy}</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px;">
            <button type="button" class="btn-secondary" id="empty-reset">${i18n.resetBtn}</button>
            <a class="btn-primary" href="${APP_URL}" rel="noopener">${i18n.emptyCta}</a>
          </div>
        </div>`;
      const btn = document.getElementById("empty-reset");
      if (btn) btn.addEventListener("click", resetAll);
      return;
    }

    const html = results.map((s) => {
      const isOpen = state.openId === s.id;
      return `
        <article class="specimen-row ${isOpen ? "is-open" : ""}" id="specimen-${s.id}" data-id="${s.id}">
          <button type="button" class="specimen-summary" aria-expanded="${isOpen}" aria-controls="plate-${s.id}">
            <span class="swatch" style="background:${s.swatch}22;">${crystalSvg(s.swatch)}</span>
            <span class="spec-title">
              <span class="spec-name">${s.name}</span>
              <span class="spec-meta">
                <span>${s.category}</span>
                <span class="spec-formula">${s.formula}</span>
              </span>
            </span>
            <span class="spec-cell">
              <span class="cell-k">${i18n.mohsLabel}</span>
              <span class="cell-v mono">${s.mohsLabel}</span>
            </span>
            <span class="spec-cell hide-sm">
              <span class="cell-k">${i18n.lusterLabel}</span>
              <span class="cell-v">${s.luster}</span>
            </span>
            <span class="spec-cell hide-md">
              <span class="cell-k">${i18n.streakLabel}</span>
              <span class="cell-v">${s.streak}</span>
            </span>
            <span class="hide-md">
              <span class="trap-pill">${s.lookalikeTitle}</span>
            </span>
            ${chevronSvg()}
          </button>
          <div class="specimen-plate" id="plate-${s.id}">
            <div class="plate-grid">
              <div>
                <div class="plate-specs">
                  <div class="spec-cell">
                    <span class="cell-k">${i18n.formulaLabel}</span>
                    <span class="cell-v mono">${s.formula}</span>
                  </div>
                  <div class="spec-cell">
                    <span class="cell-k">${i18n.mohsSgLabel}</span>
                    <span class="cell-v mono">${s.mohsLabel} &nbsp;/&nbsp; ${i18n.sgPrefix} ${s.sg}</span>
                  </div>
                  <div class="spec-cell">
                    <span class="cell-k">${i18n.lusterStreakLabel}</span>
                    <span class="cell-v">${s.luster} · ${s.streak}${i18n.streakSuffix ? " " + i18n.streakSuffix : ""}</span>
                  </div>
                  <div class="spec-cell">
                    <span class="cell-k">${i18n.cleavageHabitLabel}</span>
                    <span class="cell-v">${s.cleavage} — ${s.habit}</span>
                  </div>
                </div>
                <p class="plate-field-test"><strong>${i18n.keyFieldTestLabel}</strong> ${s.fieldTest}</p>
                <div class="plate-trap-box">
                  <p class="plate-trap-title">${i18n.lookalikePrefix} ${s.lookalikeTitle}</p>
                  <p class="plate-trap-body">${s.lookalikeNote}</p>
                </div>
              </div>
              <div class="plate-cta">
                <p class="plate-cta-title">${i18n.holdingTitle(s.name)}</p>
                <p class="plate-cta-copy">${i18n.holdingCopy}</p>
                <a class="btn-primary" style="width:100%;" href="${APP_URL}" rel="noopener">${i18n.holdingCta}</a>
              </div>
            </div>
          </div>
        </article>`;
    }).join("");

    listEl.innerHTML = html;

    listEl.querySelectorAll(".specimen-summary").forEach((btn) => {
      btn.addEventListener("click", () => {
        const row = btn.closest(".specimen-row");
        const id = row.dataset.id;
        state.openId = state.openId === id ? null : id;
        render();
        if (state.openId) {
          history.replaceState(null, "", `#specimen=${state.openId}`);
        } else {
          history.replaceState(null, "", window.location.pathname);
        }
      });
    });
  }

  function resetAll() {
    state.query = "";
    state.color = "all";
    state.luster = "all";
    state.streak = "all";
    state.category = "all";
    state.mohsBand = "all";
    searchInput.value = "";
    colorSelect.value = "all";
    lusterSelect.value = "all";
    streakSelect.value = "all";
    categorySelect.value = "all";
    mohsChips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.mohsBand === "all" ? "true" : "false"));
    render();
  }

  searchInput.addEventListener("input", (e) => { state.query = e.target.value; render(); });
  colorSelect.addEventListener("change", (e) => { state.color = e.target.value; render(); });
  lusterSelect.addEventListener("change", (e) => { state.luster = e.target.value; render(); });
  streakSelect.addEventListener("change", (e) => { state.streak = e.target.value; render(); });
  categorySelect.addEventListener("change", (e) => { state.category = e.target.value; render(); });
  resetBtn.addEventListener("click", resetAll);

  mohsChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      state.mohsBand = chip.dataset.mohsBand;
      mohsChips.forEach((c) => c.setAttribute("aria-pressed", c === chip ? "true" : "false"));
      render();
    });
  });

  function applyHash() {
    const hash = window.location.hash || "";
    const m = hash.match(/specimen=([a-z0-9-]+)/i);
    if (m && specimens.some((s) => s.id === m[1])) {
      state.openId = m[1];
      render();
      const el = document.getElementById(`specimen-${m[1]}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      return true;
    }
    return false;
  }

  if (!applyHash()) {
    state.openId = specimens.some((s) => s.id === "pyrite") ? "pyrite" : (specimens[0]?.id || null);
    render();
  }
  window.addEventListener("hashchange", applyHash);
})();
