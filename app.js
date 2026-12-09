(() => {
  const CAT = window.RAINBOW_CATALOG;
  const PHY = window.RAINBOW_PHYSICS;
  const STORAGE_KEY = "rainbowmc_web_runs_v1";

  const UI_TEXT = {
    subtitle: ["成果与计算", "Results and calculations"],
    engineBadge: ["浏览器实时引擎 · 免后端", "In-browser live engine · Serverless"],
    langBtn: ["English", "中文"],
    tabCatalog: ["成果", "Results"],
    tabWorkspace: ["计算", "Calculations"],
    lblSearch: ["搜索成果", "Search results"],
    searchPlaceholder: ["", ""],
    btnCatRun: ["打开跑次", "Open run"],
    btnCatRunUnavailable: ["仅归档图", "Archived only"],
    btnEnlarge: ["放大图", "Enlarge"],
    btnSources: ["查看资料", "Sources"],
    btnCopy: ["复制复算入口", "Copy reproduction entry"],
    btnNewRun: ["运行计算…", "Run…"],
    btnCompare: ["比较", "Compare"],
    btnCompareOff: ["取消比较", "Clear compare"],
    btnMore: ["更多… ▾", "More… ▾"],
    wsLibrary: ["实验库", "Runs"],
    btn3D: ["打开三维查看器", "Open 3D viewer"],
    btnCsv: ["导出 CSV", "Export CSV"],
    btnJson: ["导出 JSON", "Export JSON"],
    btnDelete: ["删除跑次", "Delete run"],
    btnReset: ["重置示例", "Reset presets"],
    colRun: ["跑次", "Run"],
    colState: ["状态", "State"],
    stateDone: ["已完成", "Complete"],
    subPlot: ["图表", "Plot"],
    subData: ["数据", "Data"],
    subSummary: ["摘要", "Summary"],
    modalNewTitle: ["新建计算", "New calculation"],
    lblNrKind: ["计算模块", "Module"],
    lblNrLabel: ["跑次名称", "Run label"],
    nrPlaceholder: ["留空自动命名", "Auto-generated if blank"],
    btnCancel: ["取消", "Cancel"],
    btnSubmit: ["开始计算", "Run now"],
    modal3dTitle: ["三维水滴光路查看器", "3D Droplet Ray Viewer"],
    groupStory: ["核心问题导览", "Follow the radius"],
    groupChecks: ["准确性与速度核验", "Verification results"],
    groupResults: ["全部实验成果", "All results"],
    copiedToast: ["已复制复算命令到剪贴板", "CLI command copied to clipboard"],
  };

  let lang = 0; // 0 = zh, 1 = en
  let activeTab = "catalog";
  let activeSubTab = "plot";
  let selectedCatId = "story:sphere";
  let activeExtraFigIdx = 0;
  let sourcesOpen = false;
  let collapsedGroups = { results: true };

  let runs = [];
  let selectedRunId = null;
  let compareRunId = null;

  const viewer3dState = {
    yaw: 0.48,
    pitch: 0.28,
    zoom: 1.0,
    m: 1.3333,
    b: 0.86,
    order: 1,
    dragging: false,
    lastX: 0,
    lastY: 0,
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function makeId() {
    return "run_" + Math.random().toString(36).slice(2, 9);
  }

  function defaultPresetRuns() {
    return [
      { id: "preset_sphere", label: "单颗水滴主虹光追", kind: "sphere", params: { m: 1.3333, rays: 8192, max_order: 2, focus_order: 1 } },
      { id: "preset_wave", label: "单色波动与附属条纹 (100 μm)", kind: "wave", params: { radius_um: 100, wavelength_nm: 550, fwhm_deg: 0.0 } },
      { id: "preset_scan", label: "模拟观测与反推水滴半径", kind: "radius-scan", params: { true_radius_um: 110, wavelength_nm: 532, fwhm_deg: 0.25, sigma: 0.03, seed: 20261201 } },
      { id: "preset_spectrum", label: "水色散多色彩虹", kind: "spectrum", params: { rays: 6144 } },
      { id: "preset_mixture", label: "雨虹与雾虹对比", kind: "mixture", params: { rain_mean_um: 250, fog_mean_um: 22, spread: 0.2 } },
    ];
  }

  function loadRuns() {
    let specs;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      specs = Array.isArray(saved) && saved.length > 0 ? saved : defaultPresetRuns();
    } catch {
      specs = defaultPresetRuns();
    }
    runs = specs.map((s) => ({
      id: s.id || makeId(),
      label: s.label,
      ...PHY.execute(s.kind, s.params),
    }));
    selectedRunId = runs[0]?.id || null;
  }

  function saveRuns() {
    try {
      const compact = runs.map(r => ({ id: r.id, label: r.label, kind: r.kind, params: r.params }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch { /* ignore quota */ }
  }

  function getSelectedRun() {
    return runs.find(r => r.id === selectedRunId) || runs[0] || null;
  }

  function getCompareRun() {
    if (!compareRunId || compareRunId === selectedRunId) return null;
    return runs.find(r => r.id === compareRunId) || null;
  }

  // ---------------------------------------------------------------------------
  // BILINGUAL STATIC LABELS
  // ---------------------------------------------------------------------------
  function applyLanguage() {
    document.title = lang === 0 ? "RainbowMC-NN | 成果与计算" : "RainbowMC-NN | Results and calculations";
    $("wb-subtitle").textContent = UI_TEXT.subtitle[lang];
    $("btn-lang").textContent = UI_TEXT.langBtn[lang];
    $("tab-catalog").textContent = UI_TEXT.tabCatalog[lang];
    $("tab-workspace").textContent = UI_TEXT.tabWorkspace[lang];
    $("lbl-search").textContent = UI_TEXT.lblSearch[lang];
    $("catalog-search").placeholder = UI_TEXT.searchPlaceholder[lang];
    $("btn-cat-enlarge").textContent = UI_TEXT.btnEnlarge[lang];
    $("btn-cat-copy").textContent = UI_TEXT.btnCopy[lang];
    $("btn-ws-new").textContent = UI_TEXT.btnNewRun[lang];
    $("btn-ws-compare").textContent = compareRunId ? UI_TEXT.btnCompareOff[lang] : UI_TEXT.btnCompare[lang];
    $("btn-ws-more").textContent = UI_TEXT.btnMore[lang];
    $("lbl-ws-library").textContent = UI_TEXT.wsLibrary[lang];
    $("btn-ws-3d").textContent = UI_TEXT.btn3D[lang];
    $("btn-ws-csv").textContent = UI_TEXT.btnCsv[lang];
    $("btn-ws-json").textContent = UI_TEXT.btnJson[lang];
    $("btn-ws-delete").textContent = UI_TEXT.btnDelete[lang];
    $("btn-ws-reset").textContent = UI_TEXT.btnReset[lang];
    $("lbl-col-run").textContent = UI_TEXT.colRun[lang];
    $("lbl-col-state").textContent = UI_TEXT.colState[lang];
    $("subtab-plot").textContent = UI_TEXT.subPlot[lang];
    $("subtab-data").textContent = UI_TEXT.subData[lang];
    $("subtab-summary").textContent = UI_TEXT.subSummary[lang];
    $("modal-new-title").textContent = UI_TEXT.modalNewTitle[lang];
    $("lbl-nr-kind").textContent = UI_TEXT.lblNrKind[lang];
    $("lbl-nr-label").textContent = UI_TEXT.lblNrLabel[lang];
    $("nr-label").placeholder = UI_TEXT.nrPlaceholder[lang];
    $("btn-nr-cancel").textContent = UI_TEXT.btnCancel[lang];
    $("btn-nr-submit").textContent = UI_TEXT.btnSubmit[lang];
    $("modal-3d-title").textContent = UI_TEXT.modal3dTitle[lang];
    $("modal-lb-title").textContent = UI_TEXT.btnEnlarge[lang];

    renderCatalogTree();
    renderCatalogDetail();
    renderRunList();
    renderSelectedRun();
    populateKindSelect();
    updateStatusBar();
  }

  // ---------------------------------------------------------------------------
  // CATALOG VIEW (TAB 1)
  // ---------------------------------------------------------------------------
  function allCatalogItems() {
    const map = {};
    CAT.STORY.forEach(s => { map[s.id] = s; });
    CAT.CHECKS.forEach(c => { map[c.id] = c; });
    CAT.RESULTS.forEach(r => { map[`result:${r.key}`] = { ...r, id: `result:${r.key}` }; });
    return map;
  }

  function renderCatalogTree() {
    const tree = $("catalog-tree");
    const q = $("catalog-search").value.trim().toLowerCase();
    tree.innerHTML = "";

    const matches = (item) => {
      if (!q) return true;
      const hay = `${item.title[0]} ${item.title[1]} ${item.finding[0]} ${item.finding[1]} ${item.key || item.resultKey || ""}`.toLowerCase();
      return hay.includes(q);
    };

    const addGroup = (key, label, items, parentEl) => {
      const visible = items.filter(matches);
      if (q && visible.length === 0) return 0;
      const isCollapsed = !q && !!collapsedGroups[key];

      const header = document.createElement("div");
      header.className = "tree-group-header";
      header.innerHTML = `<span class="tree-caret">${isCollapsed ? "▷" : "▽"}</span><span>${label}</span>`;
      header.onclick = () => {
        collapsedGroups[key] = !collapsedGroups[key];
        renderCatalogTree();
      };
      parentEl.appendChild(header);

      const box = document.createElement("div");
      box.className = "tree-children" + (isCollapsed ? " collapsed" : "");
      visible.forEach(it => {
        const row = document.createElement("div");
        row.className = "tree-item" + (it.id === selectedCatId ? " selected" : "");
        row.innerHTML = `<span>${it.title[lang]}</span>${it.liveKind ? `<span class="tree-live-dot" title="${lang === 0 ? "支持前端实时计算" : "Live in-browser module"}"></span>` : ""}`;
        row.onclick = () => {
          selectedCatId = it.id;
          activeExtraFigIdx = 0;
          renderCatalogTree();
          renderCatalogDetail();
        };
        box.appendChild(row);
      });
      parentEl.appendChild(box);
      return visible.length;
    };

    addGroup("story", UI_TEXT.groupStory[lang], CAT.STORY, tree);
    addGroup("checks", UI_TEXT.groupChecks[lang], CAT.CHECKS, tree);

    // Grouped Results
    const resCollapsed = !q && !!collapsedGroups["results"];
    const resHeader = document.createElement("div");
    resHeader.className = "tree-group-header";
    resHeader.innerHTML = `<span class="tree-caret">${resCollapsed ? "▷" : "▽"}</span><span>${UI_TEXT.groupResults[lang]}</span>`;
    resHeader.onclick = () => {
      collapsedGroups["results"] = !collapsedGroups["results"];
      renderCatalogTree();
    };
    tree.appendChild(resHeader);

    const resBox = document.createElement("div");
    resBox.className = "tree-children tree-subgroup" + (resCollapsed ? " collapsed" : "");
    Object.entries(CAT.GROUPS).forEach(([gKey, gTitles]) => {
      const gItems = CAT.RESULTS.filter(r => r.group === gKey).map(r => ({ ...r, id: `result:${r.key}` }));
      addGroup(`g:${gKey}`, gTitles[lang], gItems, resBox);
    });
    tree.appendChild(resBox);
  }

  function renderCatalogDetail() {
    const items = allCatalogItems();
    const item = items[selectedCatId] || CAT.STORY[0];
    if (!item) return;

    $("cat-heading").textContent = item.title[lang];
    $("cat-desc").textContent = item.finding[lang];

    const runBtn = $("btn-cat-run");
    if (item.liveKind) {
      runBtn.disabled = false;
      runBtn.textContent = UI_TEXT.btnCatRun[lang];
    } else {
      runBtn.disabled = true;
      runBtn.textContent = UI_TEXT.btnCatRunUnavailable[lang];
    }

    const baseFig = lang === 0
      ? (item.figureZh || item.figure)
      : (item.figureEn || item.figure);
    const extraList = lang === 0
      ? (item.extraFiguresZh || item.extraFigures || [])
      : (item.extraFigures || []);
    const figs = [baseFig, ...extraList];
    const figPath = figs[Math.min(activeExtraFigIdx, figs.length - 1)];
    $("cat-figure").src = figPath;

    const extraWrap = $("cat-extra-figs");
    extraWrap.innerHTML = "";
    if (figs.length > 1) {
      figs.forEach((f, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-sm" + (idx === activeExtraFigIdx ? " btn-primary" : "");
        b.textContent = `${lang === 0 ? "图" : "Fig"} ${idx + 1}`;
        b.onclick = () => { activeExtraFigIdx = idx; renderCatalogDetail(); };
        extraWrap.appendChild(b);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // WORKSPACE VIEW (TAB 2)
  // ---------------------------------------------------------------------------
  function renderRunList() {
    const body = $("run-list-body");
    body.innerHTML = "";
    runs.forEach(r => {
      const row = document.createElement("div");
      row.className = "run-row" + (r.id === selectedRunId ? " selected" : "");
      const cmpTag = r.id === compareRunId ? (lang === 0 ? " [对比]" : " [Cmp]") : "";
      row.innerHTML = `
        <div class="run-row-name">${r.label}${cmpTag}</div>
        <span class="run-state-text">${UI_TEXT.stateDone[lang]}</span>
      `;
      row.onclick = () => {
        selectedRunId = r.id;
        renderRunList();
        renderSelectedRun();
      };
      body.appendChild(row);
    });
    updateStatusBar();
  }

  function renderQuickControls(run) {
    const bar = $("ws-quick-controls");
    bar.innerHTML = "";
    if (!run) return;

    const addSlider = (labelZh, labelEn, key, min, max, step, fmt) => {
      const wrap = document.createElement("div");
      wrap.className = "slider-group";
      const val = run.params[key];
      const lbl = document.createElement("label");
      lbl.textContent = lang === 0 ? labelZh : labelEn;
      const input = document.createElement("input");
      input.type = "range";
      input.min = min; input.max = max; input.step = step; input.value = val;
      const span = document.createElement("span");
      span.className = "slider-val";
      span.textContent = fmt(val);
      input.oninput = () => {
        const nextVal = Number(input.value);
        span.textContent = fmt(nextVal);
        const nextParams = { ...run.params, [key]: nextVal };
        const updated = { id: run.id, label: run.label, ...PHY.execute(run.kind, nextParams) };
        const idx = runs.findIndex(x => x.id === run.id);
        if (idx >= 0) runs[idx] = updated;
        saveRuns();
        renderPlotAndTables(updated);
      };
      wrap.append(lbl, input, span);
      bar.appendChild(wrap);
    };

    if (run.kind === "sphere") {
      addSlider("折射率 m", "Index m", "m", 1.25, 1.55, 0.005, v => v.toFixed(3));
      addSlider("虹级 p", "Order p", "focus_order", 1, Math.max(2, run.params.max_order || 2), 1, v => `p=${v}`);
      addSlider("光线数", "Rays", "rays", 1024, 32768, 1024, v => `${v}`);
    } else if (run.kind === "spectrum") {
      addSlider("每波长光线数", "Rays / λ", "rays", 1024, 24576, 1024, v => `${v}`);
    } else if (run.kind === "wave") {
      addSlider("液滴半径 a", "Radius a", "radius_um", 20, 400, 5, v => `${v} μm`);
      addSlider("波长 λ", "Wavelength λ", "wavelength_nm", 420, 680, 5, v => `${v} nm`);
      addSlider("角响应 FWHM", "FWHM", "fwhm_deg", 0, 1.2, 0.05, v => `${v.toFixed(2)}°`);
    } else if (run.kind === "radius-scan") {
      addSlider("真值半径", "True a", "true_radius_um", 40, 200, 5, v => `${v} μm`);
      addSlider("探测器 FWHM", "FWHM", "fwhm_deg", 0.05, 0.9, 0.05, v => `${v.toFixed(2)}°`);
      addSlider("噪声 σ", "Noise σ", "sigma", 0.005, 0.10, 0.005, v => v.toFixed(3));
    } else if (run.kind === "mixture") {
      addSlider("雨滴半径", "Rain a", "rain_mean_um", 100, 500, 10, v => `${v} μm`);
      addSlider("雾滴半径", "Fog a", "fog_mean_um", 12, 60, 2, v => `${v} μm`);
      addSlider("分布宽度", "Spread", "spread", 0.05, 0.40, 0.05, v => v.toFixed(2));
    }
  }

  function renderPlotAndTables(run) {
    if (!run) return;
    $("ws-run-heading").textContent = run.label;
    $("ws-run-sub").textContent = `${CAT.KIND_LABELS[run.kind]?.[lang] || run.kind} · ${UI_TEXT.stateDone[lang]}`;
    $("ws-left-footer").textContent = lang === 0
      ? `已完成 ${runs.length} 条 / 共 ${runs.length} 条`
      : `Complete ${runs.length} / Total ${runs.length}`;
    const canvas = $("ws-canvas");
    if (activeTab === "workspace" && activeSubTab === "plot") {
      PHY.renderRunPlot(canvas, run, lang, getCompareRun());
    }

    // Table
    const table = $("ws-data-table");
    const headHtml = "<thead><tr>" + run.tableHeaders.map(h => `<th>${h}</th>`).join("") + "</tr></thead>";
    const bodyHtml = "<tbody>" + run.tableRows.slice(0, 250).map(row =>
      "<tr>" + row.map(cell => `<td>${cell}</td>`).join("") + "</tr>"
    ).join("") + "</tbody>";
    table.innerHTML = headHtml + bodyHtml;

    // Summary metrics
    const grid = $("ws-metrics-grid");
    grid.innerHTML = run.metrics.map(m => `
      <div class="metric-card">
        <div class="metric-label">${m.label[lang]}</div>
        <div class="metric-value">${m.value}</div>
      </div>
    `).join("");

    $("ws-json-box").textContent = JSON.stringify(run.summary, null, 2);
    updateStatusBar();
  }

  function renderSelectedRun() {
    const run = getSelectedRun();
    renderQuickControls(run);
    renderPlotAndTables(run);
  }

  function updateStatusBar() {
    const run = getSelectedRun();
    const nText = lang === 0
      ? `跑次: ${runs.length} | 当前: ${run ? `${run.label} (${run.elapsedMs.toFixed(1)} ms)` : "无"}`
      : `Runs: ${runs.length} | Active: ${run ? `${run.label} (${run.elapsedMs.toFixed(1)} ms)` : "none"}`;
    $("status-left").textContent = nText;
  }

  // ---------------------------------------------------------------------------
  // NEW RUN MODAL
  // ---------------------------------------------------------------------------
  const MODULE_PARAM_DEFS = {
    sphere: [
      { key: "m", label: ["折射率 m", "Refractive index m"], def: 1.3333, step: 0.001 },
      { key: "rays", label: ["光线数", "Ray count"], def: 8192, step: 1024 },
      { key: "max_order", label: ["最大阶数 (1-4)", "Max order (1-4)"], def: 2, step: 1 },
      { key: "focus_order", label: ["显示阶数 p", "Display order p"], def: 1, step: 1 },
    ],
    spectrum: [
      { key: "rays", label: ["每波长光线数", "Rays per wavelength"], def: 6144, step: 1024 },
    ],
    wave: [
      { key: "radius_um", label: ["液滴半径 a (μm)", "Radius a (μm)"], def: 100, step: 5 },
      { key: "wavelength_nm", label: ["波长 λ (nm)", "Wavelength λ (nm)"], def: 550, step: 5 },
      { key: "fwhm_deg", label: ["角响应 FWHM (°)", "Detector FWHM (°)"], def: 0.0, step: 0.05 },
    ],
    "radius-scan": [
      { key: "true_radius_um", label: ["真值半径 (μm)", "True radius (μm)"], def: 110, step: 5 },
      { key: "wavelength_nm", label: ["波长 λ (nm)", "Wavelength λ (nm)"], def: 532, step: 1 },
      { key: "fwhm_deg", label: ["探测器 FWHM (°)", "Detector FWHM (°)"], def: 0.25, step: 0.05 },
      { key: "sigma", label: ["噪声水平 σ", "Noise σ"], def: 0.03, step: 0.005 },
    ],
    mixture: [
      { key: "rain_mean_um", label: ["雨滴中位半径 (μm)", "Rain median (μm)"], def: 250, step: 10 },
      { key: "fog_mean_um", label: ["雾滴中位半径 (μm)", "Fog median (μm)"], def: 22, step: 2 },
      { key: "spread", label: ["对数展宽", "Log spread"], def: 0.2, step: 0.05 },
    ],
  };

  function populateKindSelect() {
    const sel = $("nr-kind");
    const cur = sel.value || "sphere";
    sel.innerHTML = Object.entries(CAT.KIND_LABELS).map(([k, labels]) =>
      `<option value="${k}">${labels[lang]}</option>`
    ).join("");
    sel.value = cur;
    renderNewRunParams();
  }

  function renderNewRunParams() {
    const kind = $("nr-kind").value || "sphere";
    const box = $("nr-dynamic-params");
    const defs = MODULE_PARAM_DEFS[kind] || [];
    box.innerHTML = defs.map(d => `
      <label for="nrp-${d.key}">${d.label[lang]}</label>
      <input class="text-input" id="nrp-${d.key}" type="number" step="${d.step}" value="${d.def}">
    `).join("");
  }

  function openNewRunModal(preselectKind = null) {
    if (preselectKind && CAT.KIND_LABELS[preselectKind]) {
      $("nr-kind").value = preselectKind;
    }
    $("nr-label").value = "";
    renderNewRunParams();
    $("modal-new-run").classList.add("open");
  }

  // ---------------------------------------------------------------------------
  // 3D DROP RAY VIEWER MODAL
  // ---------------------------------------------------------------------------
  function setup3DControls() {
    const bar = $("viewer3d-controls");
    bar.innerHTML = "";
    const add = (lz, le, key, min, max, step, fmt) => {
      const g = document.createElement("div");
      g.className = "slider-group";
      const lbl = document.createElement("label");
      lbl.textContent = lang === 0 ? lz : le;
      const inp = document.createElement("input");
      inp.type = "range"; inp.min = min; inp.max = max; inp.step = step; inp.value = viewer3dState[key];
      const sp = document.createElement("span");
      sp.className = "slider-val"; sp.textContent = fmt(viewer3dState[key]);
      inp.oninput = () => {
        viewer3dState[key] = Number(inp.value);
        sp.textContent = fmt(viewer3dState[key]);
        PHY.render3DViewer($("canvas-3d"), viewer3dState, lang);
      };
      g.append(lbl, inp, sp);
      bar.appendChild(g);
    };
    add("折射率 m", "Index m", "m", 1.25, 1.55, 0.005, v => v.toFixed(3));
    add("瞄准距 b", "Impact b", "b", 0.15, 0.98, 0.01, v => v.toFixed(2));
    add("内反射阶数 p", "Order p", "order", 1, 3, 1, v => `p=${v}`);
  }

  function bind3DCanvasEvents() {
    const c = $("canvas-3d");
    c.addEventListener("pointerdown", (e) => {
      viewer3dState.dragging = true;
      viewer3dState.lastX = e.clientX;
      viewer3dState.lastY = e.clientY;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener("pointermove", (e) => {
      if (!viewer3dState.dragging) return;
      viewer3dState.yaw += (e.clientX - viewer3dState.lastX) * 0.01;
      viewer3dState.pitch = Math.max(-1.3, Math.min(1.3, viewer3dState.pitch + (e.clientY - viewer3dState.lastY) * 0.01));
      viewer3dState.lastX = e.clientX;
      viewer3dState.lastY = e.clientY;
      PHY.render3DViewer(c, viewer3dState, lang);
    });
    c.addEventListener("pointerup", () => { viewer3dState.dragging = false; });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      viewer3dState.zoom = Math.max(0.6, Math.min(1.8, viewer3dState.zoom - e.deltaY * 0.0008));
      PHY.render3DViewer(c, viewer3dState, lang);
    }, { passive: false });
  }

  // ---------------------------------------------------------------------------
  // EXPORT HELPERS
  // ---------------------------------------------------------------------------
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------------------------------------------------------------------------
  // TAB SWITCHING & EVENTS
  // ---------------------------------------------------------------------------
  function switchMainTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".wb-tab").forEach(el => el.classList.toggle("active", el.dataset.tab === tab));
    document.querySelectorAll(".wb-pane").forEach(el => el.classList.toggle("active", el.id === `pane-${tab}`));
    if (tab === "workspace") {
      requestAnimationFrame(() => renderPlotAndTables(getSelectedRun()));
    }
  }

  function switchSubTab(sub) {
    activeSubTab = sub;
    document.querySelectorAll(".sub-tab").forEach(el => el.classList.toggle("active", el.dataset.subtab === sub));
    document.querySelectorAll(".sub-pane").forEach(el => el.classList.toggle("active", el.id === `subpane-${sub}`));
    if (sub === "plot") {
      requestAnimationFrame(() => renderPlotAndTables(getSelectedRun()));
    }
  }

  function init() {
    loadRuns();

    $("btn-lang").onclick = () => {
      lang = lang === 0 ? 1 : 0;
      applyLanguage();
    };

    document.querySelectorAll(".wb-tab").forEach(btn => {
      btn.onclick = () => switchMainTab(btn.dataset.tab);
    });
    document.querySelectorAll(".sub-tab").forEach(btn => {
      btn.onclick = () => switchSubTab(btn.dataset.subtab);
    });

    $("catalog-search").oninput = () => renderCatalogTree();

    $("btn-cat-run").onclick = () => {
      const item = allCatalogItems()[selectedCatId];
      if (!item || !item.liveKind) return;
      switchMainTab("workspace");
      openNewRunModal(item.liveKind);
    };

    const openLightbox = () => {
      $("lb-img").src = $("cat-figure").src;
      $("modal-lightbox").classList.add("open");
    };
    $("btn-cat-enlarge").onclick = openLightbox;
    $("cat-figure").ondblclick = openLightbox;
    $("cat-figure").onclick = openLightbox;

    $("btn-cat-copy").onclick = async () => {
      const item = allCatalogItems()[selectedCatId];
      if (!item) return;
      try { await navigator.clipboard.writeText(item.command); } catch { /* ignore */ }
      showToast(UI_TEXT.copiedToast[lang]);
    };

    $("btn-ws-new").onclick = () => openNewRunModal();
    $("btn-ws-more").onclick = (e) => {
      e.stopPropagation();
      $("ws-more-menu").classList.toggle("open");
    };
    document.addEventListener("click", () => $("ws-more-menu").classList.remove("open"));
    $("nr-kind").onchange = () => renderNewRunParams();

    $("btn-nr-submit").onclick = () => {
      const kind = $("nr-kind").value;
      const defs = MODULE_PARAM_DEFS[kind] || [];
      const params = {};
      defs.forEach(d => {
        const el = $(`nrp-${d.key}`);
        if (el) params[d.key] = Number(el.value);
      });
      const labelInput = $("nr-label").value.trim();
      const label = labelInput || `${CAT.KIND_LABELS[kind][lang]} #${runs.length + 1}`;
      const newRun = { id: makeId(), label, ...PHY.execute(kind, params) };
      runs.unshift(newRun);
      selectedRunId = newRun.id;
      saveRuns();
      $("modal-new-run").classList.remove("open");
      switchSubTab("plot");
      renderRunList();
      renderSelectedRun();
      showToast(lang === 0 ? `计算完成 (${newRun.elapsedMs.toFixed(1)} ms)` : `Done (${newRun.elapsedMs.toFixed(1)} ms)`);
    };

    $("btn-ws-compare").onclick = () => {
      if (compareRunId) {
        compareRunId = null;
      } else {
        const cur = getSelectedRun();
        const other = runs.find(r => r.id !== cur?.id && r.kind === cur?.kind);
        if (!other) {
          showToast(lang === 0 ? "请先运行另一个同类型计算再比较" : "Create another run of the same kind to compare");
          return;
        }
        compareRunId = other.id;
      }
      $("btn-ws-compare").textContent = compareRunId ? UI_TEXT.btnCompareOff[lang] : UI_TEXT.btnCompare[lang];
      renderRunList();
      renderPlotAndTables(getSelectedRun());
    };

    $("btn-ws-3d").onclick = () => {
      setup3DControls();
      $("modal-3d").classList.add("open");
      requestAnimationFrame(() => PHY.render3DViewer($("canvas-3d"), viewer3dState, lang));
    };

    $("btn-ws-csv").onclick = () => {
      const r = getSelectedRun();
      if (!r) return;
      const csv = [r.tableHeaders.join(","), ...r.tableRows.map(row => row.join(","))].join("\n");
      downloadFile(`${r.kind}-${r.id}.csv`, csv, "text/csv;charset=utf-8");
    };

    $("btn-ws-json").onclick = () => {
      const r = getSelectedRun();
      if (!r) return;
      downloadFile(`${r.kind}-${r.id}.json`, JSON.stringify(r.summary, null, 2), "application/json");
    };

    $("btn-ws-delete").onclick = () => {
      if (runs.length <= 1) {
        showToast(lang === 0 ? "至少保留一条跑次记录" : "Keep at least one run");
        return;
      }
      runs = runs.filter(r => r.id !== selectedRunId);
      if (compareRunId === selectedRunId) compareRunId = null;
      selectedRunId = runs[0].id;
      saveRuns();
      renderRunList();
      renderSelectedRun();
    };

    $("btn-ws-reset").onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      compareRunId = null;
      loadRuns();
      renderRunList();
      renderSelectedRun();
      showToast(lang === 0 ? "已恢复默认示例跑次" : "Default runs restored");
    };

    document.querySelectorAll("[data-close]").forEach(btn => {
      btn.onclick = () => $(btn.dataset.close).classList.remove("open");
    });
    document.querySelectorAll(".modal-backdrop").forEach(bg => {
      bg.onclick = (e) => { if (e.target === bg) bg.classList.remove("open"); };
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
      }
    });

    bind3DCanvasEvents();
    window.addEventListener("resize", () => {
      if (activeTab === "workspace" && activeSubTab === "plot") {
        PHY.renderRunPlot($("ws-canvas"), getSelectedRun(), lang, getCompareRun());
      }
      if ($("modal-3d").classList.contains("open")) {
        PHY.render3DViewer($("canvas-3d"), viewer3dState, lang);
      }
    });

    applyLanguage();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
