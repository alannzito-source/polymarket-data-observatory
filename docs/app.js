"use strict";

(() => {
  const SNAPSHOT_URL = "./data/snapshot.json";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const state = {
    snapshot: null,
    view: "cards",
    search: "",
    activeTag: "all",
    sort: "trending",
    minLiquidity: 0,
  };

  const els = {
    lastUpdated: document.getElementById("last-updated"),
    scheduleBadge: document.getElementById("schedule-badge"),
    kpiMarkets: document.getElementById("kpi-markets"),
    kpiVolume: document.getElementById("kpi-volume"),
    kpiLiquidity: document.getElementById("kpi-liquidity"),
    kpiTrending: document.getElementById("kpi-trending"),
    kpiSpread: document.getElementById("kpi-spread"),
    btnCards: document.getElementById("btn-view-cards"),
    btnTable: document.getElementById("btn-view-table"),
    searchInput: document.getElementById("search-input"),
    sortSelect: document.getElementById("sort-select"),
    liquiditySelect: document.getElementById("liquidity-select"),
    tagChips: document.getElementById("tag-chips"),
    statusBanner: document.getElementById("status-banner"),
    resultsCount: document.getElementById("results-count"),
    cardsContainer: document.getElementById("cards-container"),
    tableContainer: document.getElementById("table-container"),
    tableBody: document.getElementById("table-body"),
    modal: document.getElementById("detail-modal"),
    modalClose: document.getElementById("modal-close"),
    modalCategory: document.getElementById("modal-category"),
    modalTitle: document.getElementById("modal-title"),
    chartNote: document.getElementById("chart-note"),
    chartBox: document.getElementById("chart-box"),
    modalMetricsBody: document.getElementById("modal-metrics-body"),
    modalMarketId: document.getElementById("modal-market-id"),
    modalRefLink: document.getElementById("modal-ref-link"),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    }
    return node;
  }

  function formatUsd(val) {
    const num = Number(val) || 0;
    if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `$${(num / 1_000).toFixed(1)}k`;
    return `$${num.toFixed(0)}`;
  }

  function formatDelta(val) {
    const num = Number(val) || 0;
    const sign = num > 0 ? "+" : "";
    return `${sign}${num.toFixed(2)}%`;
  }

  function deltaClass(val) {
    const num = Number(val) || 0;
    if (num > 0.05) return "delta-pos";
    if (num < -0.05) return "delta-neg";
    return "delta-flat";
  }

  function safeHttpUrl(rawUrl) {
    try {
      const parsed = new URL(String(rawUrl || ""));
      if (parsed.protocol === "https:") return parsed.href;
    } catch (_) {
      // fallback below
    }
    return "https://polymarket.com";
  }

  function formatLocalTimestamp(isoString) {
    if (!isoString) return "Aguardando primeira coleta";
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return String(isoString);
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(dt);
  }

  function renderHeader(snapshot) {
    const stats = snapshot.stats || {};
    const schedule = snapshot.refresh_schedule || "3x/dia";
    els.scheduleBadge.textContent = `ASYNC SNAPSHOT (${schedule.toUpperCase()})`;
    els.lastUpdated.textContent = formatLocalTimestamp(snapshot.generated_at_utc);
    if (snapshot.generated_at_utc) {
      els.lastUpdated.setAttribute("datetime", String(snapshot.generated_at_utc));
    }

    els.kpiMarkets.textContent = String(stats.total_markets ?? 0);
    els.kpiVolume.textContent = formatUsd(stats.total_volume_24h);
    els.kpiLiquidity.textContent = formatUsd(stats.total_liquidity);
    els.kpiTrending.textContent = String(stats.trending_count ?? 0);
    els.kpiSpread.textContent = `${((Number(stats.avg_spread) || 0) * 100).toFixed(2)}¢`;
  }

  function renderChips(tags) {
    els.tagChips.replaceChildren();

    const allBtn = el("button", "chip", "Todos");
    allBtn.type = "button";
    if (state.activeTag === "all") allBtn.classList.add("is-active");
    allBtn.addEventListener("click", () => {
      state.activeTag = "all";
      renderChips(tags);
      renderMarkets();
    });
    els.tagChips.appendChild(allBtn);

    (tags || []).slice(0, 18).forEach((tag) => {
      const btn = el("button", "chip", `${tag.label} (${tag.count})`);
      btn.type = "button";
      if (state.activeTag === tag.slug) btn.classList.add("is-active");
      btn.addEventListener("click", () => {
        state.activeTag = tag.slug;
        renderChips(tags);
        renderMarkets();
      });
      els.tagChips.appendChild(btn);
    });
  }

  function getFilteredMarkets() {
    const markets = (state.snapshot && state.snapshot.markets) || [];
    const query = state.search.trim().toLowerCase();

    const filtered = markets.filter((m) => {
      if ((Number(m.liquidity) || 0) < state.minLiquidity) return false;
      if (state.activeTag !== "all") {
        const hasTag = (m.tags || []).some((t) => t.slug === state.activeTag);
        if (!hasTag) return false;
      }
      if (query) {
        const tagText = (m.tags || []).map((t) => `${t.label} ${t.slug}`).join(" ");
        const haystack = `${m.question || ""} ${m.category || ""} ${tagText}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      switch (state.sort) {
        case "volume_24h":
          return (Number(b.volume_24h) || 0) - (Number(a.volume_24h) || 0);
        case "liquidity":
          return (Number(b.liquidity) || 0) - (Number(a.liquidity) || 0);
        case "spread":
          return (Number(b.spread) || 0) - (Number(a.spread) || 0);
        case "recent": {
          const ta = a.end_date ? Date.parse(a.end_date) : Number.MAX_SAFE_INTEGER;
          const tb = b.end_date ? Date.parse(b.end_date) : Number.MAX_SAFE_INTEGER;
          return ta - tb;
        }
        case "trending":
        default:
          return (
            Number(Boolean(b.is_trending)) - Number(Boolean(a.is_trending)) ||
            (Number(b.spike_score) || 0) - (Number(a.spike_score) || 0) ||
            (Number(b.volume_24h) || 0) - (Number(a.volume_24h) || 0)
          );
      }
    });

    return filtered;
  }

  function buildMetricCell(label, value, extraClass) {
    const cell = el("div", "metric-cell");
    cell.appendChild(el("span", null, label));
    const strong = el("strong", `mono ${extraClass || ""}`.trim(), value);
    cell.appendChild(strong);
    return cell;
  }

  function renderCards(markets) {
    els.cardsContainer.replaceChildren();
    markets.forEach((m) => {
      const card = el("button", "market-card");
      card.type = "button";
      card.addEventListener("click", () => openModal(m));

      const top = el("div", "card-top");
      top.appendChild(el("span", "card-cat", m.category || "General"));
      if (m.is_trending) {
        top.appendChild(el("span", "badge badge-trending", `TRENDING · ${Number(m.spike_score || 0).toFixed(1)}`));
      }
      card.appendChild(top);

      card.appendChild(el("h3", "card-question", m.question));

      const probBlock = el("div", "prob-block");
      const labels = el("div", "prob-labels");
      const yesPct = Math.max(0, Math.min(100, Number(m.yes_pct) || 0));
      const noPct = Math.max(0, Math.min(100, Number(m.no_pct) || 0));
      labels.appendChild(el("span", "mono prob-yes", `YES ${yesPct.toFixed(1)}%`));
      labels.appendChild(el("span", "mono prob-no", `NO ${noPct.toFixed(1)}%`));
      probBlock.appendChild(labels);

      const bar = el("div", "prob-bar");
      const fill = el("div", "prob-fill");
      fill.style.width = `${yesPct}%`;
      bar.appendChild(fill);
      probBlock.appendChild(bar);
      card.appendChild(probBlock);

      const metrics = el("div", "card-metrics");
      metrics.appendChild(buildMetricCell("Vol 24h", formatUsd(m.volume_24h)));
      metrics.appendChild(buildMetricCell("Liquidez", formatUsd(m.liquidity)));
      metrics.appendChild(buildMetricCell("Spread", `${((Number(m.spread) || 0) * 100).toFixed(1)}¢`));
      metrics.appendChild(buildMetricCell("Delta 24h", formatDelta(m.delta_24h), deltaClass(m.delta_24h)));
      card.appendChild(metrics);

      els.cardsContainer.appendChild(card);
    });
  }

  function renderTable(markets) {
    els.tableBody.replaceChildren();
    markets.forEach((m) => {
      const tr = el("tr");
      tr.addEventListener("click", () => openModal(m));

      const tdQuestion = el("td", null, m.question);
      if (m.is_trending) {
        tdQuestion.appendChild(document.createTextNode(" "));
        tdQuestion.appendChild(el("span", "badge badge-trending", "TRENDING"));
      }
      tr.appendChild(tdQuestion);
      tr.appendChild(el("td", "mono", m.category || "General"));
      tr.appendChild(el("td", "num mono prob-yes", `${Number(m.yes_pct || 0).toFixed(1)}%`));
      tr.appendChild(el("td", `num mono ${deltaClass(m.delta_24h)}`, formatDelta(m.delta_24h)));
      tr.appendChild(el("td", "num mono", formatUsd(m.volume_24h)));
      tr.appendChild(el("td", "num mono", formatUsd(m.liquidity)));
      tr.appendChild(el("td", "num mono", `${((Number(m.spread) || 0) * 100).toFixed(1)}¢`));
      tr.appendChild(el("td", "num mono", Number(m.spike_score || 0).toFixed(2)));
      els.tableBody.appendChild(tr);
    });
  }

  function renderMarkets() {
    const filtered = getFilteredMarkets();
    els.resultsCount.textContent = `${filtered.length} mercado${filtered.length === 1 ? "" : "s"} exibido${filtered.length === 1 ? "" : "s"}`;

    if (state.view === "cards") {
      els.cardsContainer.hidden = false;
      els.tableContainer.hidden = true;
      renderCards(filtered);
    } else {
      els.cardsContainer.hidden = true;
      els.tableContainer.hidden = false;
      renderTable(filtered);
    }
  }

  function renderTrendChart(history) {
    els.chartBox.replaceChildren();
    if (!Array.isArray(history) || history.length < 2) {
      els.chartNote.textContent = "Série histórica indisponível para este mercado neste snapshot.";
      els.chartBox.appendChild(el("p", "chart-note", "Sem pontos históricos suficientes no CLOB /prices-history."));
      return;
    }

    els.chartNote.textContent = `${history.length} pontos (janela 7d)`;

    const width = 640;
    const height = 190;
    const padL = 36;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minTs = Number(history[0].t);
    const maxTs = Number(history[history.length - 1].t);
    const spanTs = Math.max(1, maxTs - minTs);

    const svg = svgEl("svg", {
      class: "chart-svg",
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": "Gráfico de tendência de probabilidade YES",
    });

    [0, 25, 50, 75, 100].forEach((pct) => {
      const y = padT + plotH - (pct / 100) * plotH;
      svg.appendChild(svgEl("line", {
        x1: padL,
        y1: y,
        x2: width - padR,
        y2: y,
        stroke: "#232d3f",
        "stroke-dasharray": "3 3",
      }));
      const label = svgEl("text", {
        x: padL - 6,
        y: y + 3,
        "text-anchor": "end",
        fill: "#8b9bb4",
        "font-size": "10",
        "font-family": "ui-monospace, monospace",
      });
      label.textContent = `${pct}%`;
      svg.appendChild(label);
    });

    const coords = history.map((pt) => {
      const x = padL + ((Number(pt.t) - minTs) / spanTs) * plotW;
      const p = Math.max(0, Math.min(100, Number(pt.p) || 0));
      const y = padT + plotH - (p / 100) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    svg.appendChild(svgEl("polyline", {
      fill: "none",
      stroke: "#22c55e",
      "stroke-width": "2",
      points: coords.join(" "),
    }));

    const last = history[history.length - 1];
    const lastX = padL + ((Number(last.t) - minTs) / spanTs) * plotW;
    const lastY = padT + plotH - (Math.max(0, Math.min(100, Number(last.p) || 0)) / 100) * plotH;
    svg.appendChild(svgEl("circle", {
      cx: lastX.toFixed(1),
      cy: lastY.toFixed(1),
      r: "4",
      fill: "#22c55e",
    }));

    els.chartBox.appendChild(svg);
  }

  function openModal(market) {
    els.modalCategory.textContent = market.category || "General";
    els.modalTitle.textContent = market.question;
    renderTrendChart(market.history);

    els.modalMetricsBody.replaceChildren();
    const rows = [
      ["Probabilidade YES", `${Number(market.yes_pct || 0).toFixed(2)}% (${market.price_source || "reference"})`],
      ["Probabilidade NO", `${Number(market.no_pct || 0).toFixed(2)}%`],
      ["Variação 24h", formatDelta(market.delta_24h)],
      ["Volume 24h", formatUsd(market.volume_24h)],
      ["Volume Total", formatUsd(market.volume_total)],
      ["Liquidez", formatUsd(market.liquidity)],
      ["Spread Bid-Ask", `${((Number(market.spread) || 0) * 100).toFixed(2)}¢`],
      ["Spike Score", Number(market.spike_score || 0).toFixed(2)],
      ["Encerramento", market.end_date ? formatLocalTimestamp(market.end_date) : "Sem data definida"],
    ];

    rows.forEach(([k, v]) => {
      const tr = el("tr");
      tr.appendChild(el("td", null, k));
      tr.appendChild(el("td", null, v));
      els.modalMetricsBody.appendChild(tr);
    });

    els.modalMarketId.textContent = `ID: ${market.id}`;
    els.modalRefLink.href = safeHttpUrl(market.url);
    els.modal.hidden = false;
  }

  function closeModal() {
    els.modal.hidden = true;
  }

  function setView(view) {
    state.view = view;
    const isCards = view === "cards";
    els.btnCards.classList.toggle("is-active", isCards);
    els.btnTable.classList.toggle("is-active", !isCards);
    els.btnCards.setAttribute("aria-pressed", String(isCards));
    els.btnTable.setAttribute("aria-pressed", String(!isCards));
    renderMarkets();
  }

  function bindEvents() {
    els.btnCards.addEventListener("click", () => setView("cards"));
    els.btnTable.addEventListener("click", () => setView("table"));
    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderMarkets();
    });
    els.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderMarkets();
    });
    els.liquiditySelect.addEventListener("change", (e) => {
      state.minLiquidity = Number(e.target.value) || 0;
      renderMarkets();
    });
    els.modalClose.addEventListener("click", closeModal);
    els.modal.addEventListener("click", (e) => {
      if (e.target === els.modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.modal.hidden) closeModal();
    });
  }

  async function init() {
    bindEvents();
    try {
      const resp = await fetch(SNAPSHOT_URL, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      state.snapshot = data;
      renderHeader(data);
      renderChips(data.tags || []);
      renderMarkets();

      if (data.mode === "awaiting-first-collection" || !(data.markets || []).length) {
        els.statusBanner.hidden = false;
        els.statusBanner.textContent =
          "Snapshot aguardando primeira coleta real. Execute o workflow 'Refresh Polymarket Snapshot' via GitHub Actions (workflow_dispatch) ou rode `python scripts/collect.py`.";
      } else {
        els.statusBanner.hidden = true;
      }
    } catch (err) {
      els.statusBanner.hidden = false;
      els.statusBanner.textContent = `Não foi possível carregar ${SNAPSHOT_URL}: ${err.message}`;
    }
  }

  init();
})();
