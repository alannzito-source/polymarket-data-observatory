"use strict";

(() => {
  const SNAPSHOT_URL = "./data/snapshot.json";
  const WORLD_ATLAS_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json";
  const GH_DISPATCH_URL = "https://api.github.com/repos/alannzito-source/polymarket-data-observatory/actions/workflows/refresh.yml/dispatches";
  const GH_ACTIONS_WEB = "https://github.com/alannzito-source/polymarket-data-observatory/actions/workflows/refresh.yml";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CRON_HOURS_UTC = [11, 17, 23];

  const THEMES = [
    { id: "bloomberg", name: "Bloomberg Dark", swatch: "#0b0e14" },
    { id: "cyberpunk", name: "Cyberpunk Neon", swatch: "#ff2a85" },
    { id: "stark-arc", name: "Stark Arc", swatch: "#00e5ff" },
    { id: "matrix", name: "Matrix CRT", swatch: "#00ff66" },
    { id: "synthwave", name: "Synthwave", swatch: "#ff6b6b" },
    { id: "clean-daylight", name: "Clean Daylight", swatch: "#f4f6f9" },
    { id: "editorial-paper", name: "Editorial Paper", swatch: "#f5efe6" },
    { id: "nordic-frost", name: "Nordic Frost", swatch: "#eaf0f6" },
  ];

  const NOISY_EXACT = new Set([
    "parent-for-derivative", "recurring", "hide-from-new", "featured",
    "new", "main-election", "hit-price", "ornn", "ceo", "neg-risk",
  ]);

  const COUNTRY_META = {
    "840": { pt: "Estados Unidos", en: "United States", re: /\b(us|u\.s\.|usa|united states|fed|fomc|trump|democratic|republican|senate|congress|presidential|american|nvidia)\b/i },
    "076": { pt: "Brasil", en: "Brazil", re: /\b(brazil|brasil|lula|bolsonaro|copom|bovespa)\b/i },
    "250": { pt: "França", en: "France", re: /\b(france|french|macron|le pen|paris)\b/i },
    "156": { pt: "China", en: "China", re: /\b(china|chinese|xi jinping|\bxi\b|beijing|shanghai)\b/i },
    "376": { pt: "Israel", en: "Israel", re: /\b(israel|israeli|gaza|netanyahu|idf)\b/i },
    "364": { pt: "Irã", en: "Iran", re: /\b(iran|iranian|tehran|khamenei)\b/i },
    "688": { pt: "Sérvia", en: "Serbia", re: /\b(serbia|serbian|belgrade|vucic)\b/i },
    "826": { pt: "Reino Unido", en: "United Kingdom", re: /\b(uk|britain|british|england|arsenal|premier league|starmer|london|boe)\b/i },
    "724": { pt: "Espanha", en: "Spain", re: /\b(spain|spanish|real madrid|barcelona|madrid|sanchez)\b/i },
    "643": { pt: "Rússia", en: "Russia", re: /\b(russia|russian|putin|moscow|kremlin)\b/i },
    "804": { pt: "Ucrânia", en: "Ukraine", re: /\b(ukraine|ukrainian|zelensky|kyiv)\b/i },
    "276": { pt: "Alemanha", en: "Germany", re: /\b(germany|german|bundesliga|bayern|berlin|scholz|merz)\b/i },
    "392": { pt: "Japão", en: "Japan", re: /\b(japan|japanese|boj|tokyo)\b/i },
    "124": { pt: "Canadá", en: "Canada", re: /\b(canada|canadian|ottawa|carney|trudeau)\b/i },
    "356": { pt: "Índia", en: "India", re: /\b(india|indian|modi|delhi)\b/i },
    "484": { pt: "México", en: "Mexico", re: /\b(mexico|mexican|sheinbaum)\b/i },
    "032": { pt: "Argentina", en: "Argentina", re: /\b(argentina|argentine|milei|buenos aires)\b/i },
    "036": { pt: "Austrália", en: "Australia", re: /\b(australia|australian|sydney|canberra)\b/i },
    "410": { pt: "Coreia do Sul", en: "South Korea", re: /\b(south korea|korean|seoul)\b/i },
    "158": { pt: "Taiwan", en: "Taiwan", re: /\b(taiwan|taiwanese|taipei)\b/i },
    "380": { pt: "Itália", en: "Italy", re: /\b(italy|italian|rome|meloni)\b/i },
    "792": { pt: "Turquia", en: "Turkey", re: /\b(turkey|turkish|erdogan|ankara)\b/i },
    "682": { pt: "Arábia Saudita", en: "Saudi Arabia", re: /\b(saudi arabia|saudi|riyadh)\b/i },
    "616": { pt: "Polônia", en: "Poland", re: /\b(poland|polish|warsaw)\b/i },
    "528": { pt: "Países Baixos", en: "Netherlands", re: /\b(netherlands|dutch|amsterdam)\b/i },
    "862": { pt: "Venezuela", en: "Venezuela", re: /\b(venezuela|venezuelan|maduro|caracas)\b/i },
  };

  const I18N = {
    pt: {
      subtitle_prefix: "Observatório estatístico determinístico e 100% somente leitura · Última coleta:",
      next_update_label: "Próxima:",
      view_cards: "Cards",
      view_table: "Tabela",
      view_compact: "Compacto",
      view_stark: "Stark HUD",
      view_globe: "Globo",
      btn_refresh: "Atualizar",
      btn_actions: "Coletar Agora",
      settings_title: "Aparência & Coleta Forçada",
      themes_label: "TEMAS DO TERMINAL",
      clean_mode_title: "Modo Clean",
      clean_mode_desc: "Oculta brilhos decorativos, subtítulos longos e compacta o cabeçalho.",
      forced_refresh_title: "DISPARO FORÇADO VIA GITHUB ACTIONS",
      forced_refresh_desc: "Sem token, o botão 'Coletar Agora' abre o workflow no GitHub. Opcionalmente, salve um PAT (actions:write) apenas no localStorage deste navegador para disparo em 1 clique.",
      btn_save: "Salvar",
      btn_clear: "Limpar",
      open_actions_link: "Abrir GitHub Actions ↗",
      kpi_markets: "Mercados",
      kpi_volume: "Volume 24h",
      kpi_liquidity: "Liquidez",
      kpi_trending: "Trending Spikes",
      kpi_spread: "Spread Médio",
      filter_search_label: "BUSCA",
      search_placeholder: "Filtrar por pergunta, evento, país ou tag...",
      filter_sort_label: "ORDENAR POR",
      sort_trending: "Trending / Spikes",
      sort_volume: "Volume 24h",
      sort_liquidity: "Liquidez",
      sort_spread: "Maior Spread",
      sort_delta: "Maior Variação 24h",
      sort_recent: "Recentes (Encerramento)",
      filter_liq_label: "LIQUIDEZ MÍN.",
      liq_all: "Todas",
      filter_prob_label: "FAIXA YES %",
      prob_all: "Todas",
      prob_uncertain: "Incerto (35–65%)",
      prob_favorite: "Favorito (≥70%)",
      prob_longshot: "Azarão (≤30%)",
      pill_trending: "🔥 Apenas Trending",
      pill_history: "📈 Com Série Histórica",
      results_hint: "Clique em um mercado para abrir a série histórica e métricas",
      export_json: "⬇ Export JSON",
      export_csv: "⬇ Export CSV",
      th_market: "Mercado",
      th_category: "Categoria",
      footer_disclaimer: "Aviso de Transparência: Projeto educacional e estatístico 100% somente leitura (zero operação financeira, zero carteira, zero LLM). Dados públicos via Gamma & CLOB APIs do Polymarket em ciclos batch 3x/dia.",
      footer_repo: "Repositório no GitHub",
      footer_roadmap: "Missão Real-Time (Roadmap & PRs)",
      modal_chart_title: "HISTÓRICO DE PROBABILIDADE YES (%)",
      modal_open_ref: "Abrir referência no Polymarket ↗",
      all_tags: "Todos",
      country_clear: "País:",
      stark_gauges: "TOP SPIKE RADIAL GAUGES",
      stark_bubble: "MATRIZ LIQUIDEZ × VOLUME 24H (LOG)",
      stark_treemap: "TREEMAP POR CATEGORIA (CLIQUE P/ FILTRAR)",
      stark_hist: "DISTRIBUIÇÃO DE PROBABILIDADE YES (%)",
      stark_feed: "PULSE FEED COM SPARKLINES",
      globe_3d: "Globo 3D",
      globe_flat: "Mapa Plano",
      globe_metric_vol: "Cor: Volume 24h",
      globe_metric_cnt: "Cor: Qtd Mercados",
      globe_spin: "Auto-Girar",
      globe_all_regions: "Todas as Regiões Mapeadas",
      globe_clear_country: "Limpar País",
      pat_saved: "PAT salvo apenas no localStorage.",
      pat_empty: "Nenhum PAT salvo (modo link direto).",
      dispatch_ok: "Workflow disparado no GitHub Actions! O novo snapshot estará disponível em ~45s; clique em Atualizar depois.",
      dispatch_err: "Erro ao disparar workflow:",
      no_markets: "Nenhum mercado encontrado com os filtros atuais.",
      global_sub: "Global:",
      awaiting_banner: "Snapshot aguardando primeira coleta real. Execute Refresh Polymarket Snapshot no GitHub Actions.",
    },
    en: {
      subtitle_prefix: "Deterministic 100% read-only statistical observatory · Last snapshot:",
      next_update_label: "Next:",
      view_cards: "Cards",
      view_table: "Table",
      view_compact: "Compact",
      view_stark: "Stark HUD",
      view_globe: "Globe",
      btn_refresh: "Refresh",
      btn_actions: "Collect Now",
      settings_title: "Appearance & Forced Collection",
      themes_label: "TERMINAL THEMES",
      clean_mode_title: "Clean Mode",
      clean_mode_desc: "Hides decorative glows, long subtitles and tightens header chrome.",
      forced_refresh_title: "FORCED TRIGGER VIA GITHUB ACTIONS",
      forced_refresh_desc: "Without a token, 'Collect Now' opens the GitHub workflow page. Optionally store a PAT (actions:write) in browser localStorage for 1-click dispatch.",
      btn_save: "Save",
      btn_clear: "Clear",
      open_actions_link: "Open GitHub Actions ↗",
      kpi_markets: "Markets",
      kpi_volume: "24h Volume",
      kpi_liquidity: "Liquidity",
      kpi_trending: "Trending Spikes",
      kpi_spread: "Avg Spread",
      filter_search_label: "SEARCH",
      search_placeholder: "Filter by question, event, country or tag...",
      filter_sort_label: "SORT BY",
      sort_trending: "Trending / Spikes",
      sort_volume: "24h Volume",
      sort_liquidity: "Liquidity",
      sort_spread: "Highest Spread",
      sort_delta: "Largest 24h Delta",
      sort_recent: "Soonest End Date",
      filter_liq_label: "MIN LIQUIDITY",
      liq_all: "All",
      filter_prob_label: "YES % BAND",
      prob_all: "All",
      prob_uncertain: "Uncertain (35–65%)",
      prob_favorite: "Favorite (≥70%)",
      prob_longshot: "Longshot (≤30%)",
      pill_trending: "🔥 Trending Only",
      pill_history: "📈 With Price History",
      results_hint: "Click any market to inspect price history and statistical metrics",
      export_json: "⬇ Export JSON",
      export_csv: "⬇ Export CSV",
      th_market: "Market",
      th_category: "Category",
      footer_disclaimer: "Transparency Notice: Educational & statistical project, 100% read-only (zero trading, zero wallets, zero LLMs). Public Gamma & CLOB API snapshots 3x/day.",
      footer_repo: "GitHub Repository",
      footer_roadmap: "Real-Time Mission (Roadmap & PRs)",
      modal_chart_title: "YES PROBABILITY HISTORY (%)",
      modal_open_ref: "Open reference on Polymarket ↗",
      all_tags: "All",
      country_clear: "Country:",
      stark_gauges: "TOP SPIKE RADIAL GAUGES",
      stark_bubble: "LIQUIDITY × 24H VOLUME MATRIX (LOG)",
      stark_treemap: "CATEGORY TREEMAP (CLICK TO FILTER)",
      stark_hist: "YES (%) PROBABILITY DISTRIBUTION",
      stark_feed: "SPARKLINE PULSE FEED",
      globe_3d: "3D Globe",
      globe_flat: "Flat Map",
      globe_metric_vol: "Color: 24h Vol",
      globe_metric_cnt: "Color: Market Count",
      globe_spin: "Auto-Spin",
      globe_all_regions: "All Mapped Regions",
      globe_clear_country: "Clear Country",
      pat_saved: "PAT stored in localStorage only.",
      pat_empty: "No PAT stored (direct link mode).",
      dispatch_ok: "GitHub Actions workflow dispatched! Fresh snapshot will land in ~45s; click Refresh shortly.",
      dispatch_err: "Failed to dispatch workflow:",
      no_markets: "No markets match the active filters.",
      global_sub: "Global:",
      awaiting_banner: "Snapshot awaiting first live collection. Run Refresh Polymarket Snapshot in GitHub Actions.",
    },
  };

  const state = {
    snapshot: null,
    markets: [],
    tags: [],
    view: localStorage.getItem("pdo_view") || "cards",
    lang: localStorage.getItem("pdo_lang") || "pt",
    theme: localStorage.getItem("pdo_theme") || "bloomberg",
    clean: localStorage.getItem("pdo_clean") === "true",
    search: "",
    activeTag: "all",
    activeCountry: "",
    sort: "trending",
    minLiquidity: 0,
    probBand: "all",
    onlyTrending: false,
    onlyHistory: false,
    globeProjection: "orthographic",
    globeMetric: "volume",
    globeSpin: true,
    globeRot: [-20, -22, 0],
    worldFeatures: null,
    globeTimer: null,
  };

  const els = {
    lastUpdated: document.getElementById("last-updated"),
    scheduleBadge: document.getElementById("schedule-badge"),
    countdown: document.getElementById("next-update-countdown"),
    kpiMarkets: document.getElementById("kpi-markets"),
    kpiMarketsSub: document.getElementById("kpi-markets-sub"),
    kpiVolume: document.getElementById("kpi-volume"),
    kpiVolumeSub: document.getElementById("kpi-volume-sub"),
    kpiLiquidity: document.getElementById("kpi-liquidity"),
    kpiLiquiditySub: document.getElementById("kpi-liquidity-sub"),
    kpiTrending: document.getElementById("kpi-trending"),
    kpiTrendingSub: document.getElementById("kpi-trending-sub"),
    kpiSpread: document.getElementById("kpi-spread"),
    kpiSpreadSub: document.getElementById("kpi-spread-sub"),
    viewButtons: Array.from(document.querySelectorAll(".view-toggle .toggle-btn")),
    btnLangPt: document.getElementById("btn-lang-pt"),
    btnLangEn: document.getElementById("btn-lang-en"),
    btnRefreshNow: document.getElementById("btn-refresh-now"),
    btnActionsDispatch: document.getElementById("btn-actions-dispatch"),
    btnSettings: document.getElementById("btn-settings"),
    btnCloseSettings: document.getElementById("btn-close-settings"),
    settingsPanel: document.getElementById("settings-panel"),
    themeGrid: document.getElementById("theme-grid"),
    toggleCleanMode: document.getElementById("toggle-clean-mode"),
    patInput: document.getElementById("pat-input"),
    btnSavePat: document.getElementById("btn-save-pat"),
    btnClearPat: document.getElementById("btn-clear-pat"),
    patStatus: document.getElementById("pat-status"),
    searchInput: document.getElementById("search-input"),
    sortSelect: document.getElementById("sort-select"),
    liquiditySelect: document.getElementById("liquidity-select"),
    probSelect: document.getElementById("prob-select"),
    btnFilterTrending: document.getElementById("btn-filter-trending"),
    btnFilterHistory: document.getElementById("btn-filter-history"),
    activeCountryPill: document.getElementById("active-country-pill"),
    tagChips: document.getElementById("tag-chips"),
    statusBanner: document.getElementById("status-banner"),
    resultsCount: document.getElementById("results-count"),
    btnExportJson: document.getElementById("btn-export-json"),
    btnExportCsv: document.getElementById("btn-export-csv"),
    cardsContainer: document.getElementById("cards-container"),
    tableContainer: document.getElementById("table-container"),
    tableBody: document.getElementById("table-body"),
    compactContainer: document.getElementById("compact-container"),
    starkContainer: document.getElementById("stark-container"),
    globeContainer: document.getElementById("globe-container"),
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

  function t(key) {
    const dict = I18N[state.lang] || I18N.pt;
    return dict[key] || I18N.pt[key] || key;
  }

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
    return `${num > 0 ? "+" : ""}${num.toFixed(2)}%`;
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

  function countryName(code) {
    const meta = COUNTRY_META[code];
    if (!meta) return code;
    return state.lang === "en" ? meta.en : meta.pt;
  }

  function formatLocalTimestamp(isoString) {
    if (!isoString) return "—";
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return String(isoString);
    return new Intl.DateTimeFormat(state.lang === "en" ? "en-US" : "pt-BR", {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(dt);
  }

  function isNoisyTag(tag) {
    const slug = String(tag.slug || "").toLowerCase();
    const label = String(tag.label || "").toLowerCase();
    return (
      NOISY_EXACT.has(slug) ||
      slug.startsWith("earn-") ||
      slug.startsWith("rewards") ||
      label.startsWith("rewards ") ||
      label.startsWith("earn ")
    );
  }

  function inferCountries(market, cleanTags) {
    if (Array.isArray(market.countries) && market.countries.length) {
      return market.countries;
    }
    const tagStr = cleanTags.map((tg) => `${tg.slug} ${tg.label}`).join(" ");
    const text = `${market.question || ""} ${market.event_title || ""} ${tagStr}`;
    const found = [];
    Object.entries(COUNTRY_META).forEach(([code, meta]) => {
      if (meta.re.test(text)) found.push(code);
    });
    return found;
  }

  function normalizeSnapshot(raw) {
    const markets = (raw.markets || []).map((m) => {
      const cleanTags = (m.tags || []).filter((tg) => !isNoisyTag(tg));
      const finalTags = cleanTags.length ? cleanTags : [{ slug: "general", label: "General", kind: "theme" }];
      const primary = finalTags.find((tg) => tg.kind === "theme") || finalTags[0];
      const countries = inferCountries(m, finalTags);
      return {
        ...m,
        category: primary ? primary.label : (m.category || "General"),
        tags: finalTags,
        countries,
      };
    });

    const tagMap = new Map();
    markets.forEach((m) => {
      m.tags.forEach((tg) => {
        if (!tagMap.has(tg.slug)) {
          tagMap.set(tg.slug, { slug: tg.slug, label: tg.label, kind: tg.kind, count: 0 });
        }
        tagMap.get(tg.slug).count += 1;
      });
    });

    state.snapshot = raw;
    state.markets = markets;
    state.tags = Array.from(tagMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  function applyThemeAndClean() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.setAttribute("data-clean", String(state.clean));
    els.toggleCleanMode.checked = state.clean;
    renderThemeGrid();
  }

  function renderThemeGrid() {
    els.themeGrid.replaceChildren();
    THEMES.forEach((th) => {
      const btn = el("button", "theme-card");
      btn.type = "button";
      if (state.theme === th.id) btn.classList.add("is-active");
      const sw = el("span", "theme-swatch");
      sw.style.background = th.swatch;
      btn.appendChild(sw);
      btn.appendChild(el("span", null, th.name));
      btn.addEventListener("click", () => {
        state.theme = th.id;
        localStorage.setItem("pdo_theme", th.id);
        applyThemeAndClean();
        if (state.view === "globe") renderGlobeView(getFilteredMarkets());
        if (state.view === "stark") renderStarkHud(getFilteredMarkets());
      });
      els.themeGrid.appendChild(btn);
    });
  }

  function applyI18n() {
    document.documentElement.lang = state.lang === "en" ? "en" : "pt-BR";
    els.btnLangPt.classList.toggle("is-active", state.lang === "pt");
    els.btnLangEn.classList.toggle("is-active", state.lang === "en");
    els.btnLangPt.setAttribute("aria-pressed", String(state.lang === "pt"));
    els.btnLangEn.setAttribute("aria-pressed", String(state.lang === "en"));

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (key) node.textContent = t(key);
    });
    els.searchInput.placeholder = t("search_placeholder");
    updatePatStatus();
  }

  function updatePatStatus() {
    const hasPat = Boolean(localStorage.getItem("pdo_gh_pat"));
    els.patStatus.textContent = hasPat ? t("pat_saved") : t("pat_empty");
  }

  function updateCountdown() {
    const now = new Date();
    const candidates = [];
    for (let dayOffset = 0; dayOffset <= 1; dayOffset += 1) {
      CRON_HOURS_UTC.forEach((h) => {
        const dt = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate() + dayOffset,
          h,
          0,
          0
        ));
        if (dt.getTime() > now.getTime()) candidates.push(dt);
      });
    }
    const next = candidates[0];
    if (!next) return;
    const diffSec = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
    const hh = String(Math.floor(diffSec / 3600)).padStart(2, "0");
    const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
    const ss = String(diffSec % 60).padStart(2, "0");
    const localClock = new Intl.DateTimeFormat(state.lang === "en" ? "en-US" : "pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(next);
    els.countdown.textContent = `${hh}:${mm}:${ss} (${localClock})`;
  }

  function getFilteredMarkets() {
    const query = state.search.trim().toLowerCase();
    const filtered = state.markets.filter((m) => {
      if ((Number(m.liquidity) || 0) < state.minLiquidity) return false;
      if (state.onlyTrending && !m.is_trending) return false;
      if (state.onlyHistory && !(Array.isArray(m.history) && m.history.length >= 2)) return false;

      const yes = Number(m.yes_pct) || 0;
      if (state.probBand === "uncertain" && (yes < 35 || yes > 65)) return false;
      if (state.probBand === "favorite" && yes < 70) return false;
      if (state.probBand === "longshot" && yes > 30) return false;

      if (state.activeTag !== "all") {
        if (!(m.tags || []).some((tg) => tg.slug === state.activeTag)) return false;
      }

      if (state.activeCountry) {
        if (!(m.countries || []).includes(state.activeCountry)) return false;
      }

      if (query) {
        const tagText = (m.tags || []).map((tg) => `${tg.label} ${tg.slug}`).join(" ");
        const cText = (m.countries || []).map((c) => countryName(c)).join(" ");
        const hay = `${m.question || ""} ${m.event_title || ""} ${m.category || ""} ${tagText} ${cText}`.toLowerCase();
        if (!hay.includes(query)) return false;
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
        case "delta_24h":
          return Math.abs(Number(b.delta_24h) || 0) - Math.abs(Number(a.delta_24h) || 0);
        case "yes_pct":
          return (Number(b.yes_pct) || 0) - (Number(a.yes_pct) || 0);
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

  function renderKpis(filtered) {
    const globalStats = (state.snapshot && state.snapshot.stats) || {};
    const fVol = filtered.reduce((acc, m) => acc + (Number(m.volume_24h) || 0), 0);
    const fLiq = filtered.reduce((acc, m) => acc + (Number(m.liquidity) || 0), 0);
    const fTrend = filtered.filter((m) => m.is_trending).length;
    const fSpread = filtered.length
      ? filtered.reduce((acc, m) => acc + (Number(m.spread) || 0), 0) / filtered.length
      : 0;

    els.kpiMarkets.textContent = String(filtered.length);
    els.kpiMarketsSub.textContent = `${t("global_sub")} ${globalStats.total_markets ?? state.markets.length}`;

    els.kpiVolume.textContent = formatUsd(fVol);
    els.kpiVolumeSub.textContent = `${t("global_sub")} ${formatUsd(globalStats.total_volume_24h)}`;

    els.kpiLiquidity.textContent = formatUsd(fLiq);
    els.kpiLiquiditySub.textContent = `${t("global_sub")} ${formatUsd(globalStats.total_liquidity)}`;

    els.kpiTrending.textContent = String(fTrend);
    els.kpiTrendingSub.textContent = `${t("global_sub")} ${globalStats.trending_count ?? 0}`;

    els.kpiSpread.textContent = `${(fSpread * 100).toFixed(2)}¢`;
    els.kpiSpreadSub.textContent = `${t("global_sub")} ${((Number(globalStats.avg_spread) || 0) * 100).toFixed(2)}¢`;
  }

  function renderChips() {
    els.tagChips.replaceChildren();

    const allBtn = el("button", "chip", t("all_tags"));
    allBtn.type = "button";
    if (state.activeTag === "all") allBtn.classList.add("is-active");
    allBtn.addEventListener("click", () => {
      state.activeTag = "all";
      renderChips();
      renderActiveView();
    });
    els.tagChips.appendChild(allBtn);

    state.tags.slice(0, 18).forEach((tag) => {
      const btn = el("button", "chip", `${tag.label} (${tag.count})`);
      btn.type = "button";
      if (state.activeTag === tag.slug) btn.classList.add("is-active");
      btn.addEventListener("click", () => {
        state.activeTag = state.activeTag === tag.slug ? "all" : tag.slug;
        renderChips();
        renderActiveView();
      });
      els.tagChips.appendChild(btn);
    });

    if (state.activeCountry) {
      els.activeCountryPill.hidden = false;
      els.activeCountryPill.textContent = `${t("country_clear")} ${countryName(state.activeCountry)} ×`;
    } else {
      els.activeCountryPill.hidden = true;
    }
  }

  function buildSparklineSvg(history, width, height) {
    const svg = svgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      "aria-hidden": "true",
    });
    if (!Array.isArray(history) || history.length < 2) return svg;

    const minT = Number(history[0].t);
    const maxT = Number(history[history.length - 1].t);
    const spanT = Math.max(1, maxT - minT);
    const vals = history.map((pt) => Number(pt.p) || 0);
    const minP = Math.min(...vals);
    const maxP = Math.max(...vals);
    const spanP = Math.max(1, maxP - minP);

    const pts = history.map((pt) => {
      const x = ((Number(pt.t) - minT) / spanT) * (width - 4) + 2;
      const y = height - 2 - (((Number(pt.p) - minP) / spanP) * (height - 4));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const color = vals[vals.length - 1] >= vals[0] ? "var(--green)" : "var(--red)";
    svg.appendChild(svgEl("polyline", {
      fill: "none",
      stroke: color,
      "stroke-width": "1.6",
      points: pts.join(" "),
    }));
    return svg;
  }

  function buildMetricCell(label, value, extraClass) {
    const cell = el("div", "metric-cell");
    cell.appendChild(el("span", null, label));
    cell.appendChild(el("strong", `mono ${extraClass || ""}`.trim(), value));
    return cell;
  }

  function renderCards(markets) {
    els.cardsContainer.replaceChildren();
    if (!markets.length) {
      els.cardsContainer.appendChild(el("p", "meta-hint", t("no_markets")));
      return;
    }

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

      if (Array.isArray(m.history) && m.history.length >= 2) {
        card.appendChild(buildSparklineSvg(m.history, 280, 28));
      }

      const metrics = el("div", "card-metrics");
      metrics.appendChild(buildMetricCell("Vol 24h", formatUsd(m.volume_24h)));
      metrics.appendChild(buildMetricCell(state.lang === "en" ? "Liquidity" : "Liquidez", formatUsd(m.liquidity)));
      metrics.appendChild(buildMetricCell("Spread", `${((Number(m.spread) || 0) * 100).toFixed(1)}¢`));
      metrics.appendChild(buildMetricCell("Delta 24h", formatDelta(m.delta_24h), deltaClass(m.delta_24h)));
      card.appendChild(metrics);

      els.cardsContainer.appendChild(card);
    });
  }

  function renderTable(markets) {
    els.tableBody.replaceChildren();
    if (!markets.length) {
      const tr = el("tr");
      const td = el("td", "meta-hint", t("no_markets"));
      td.colSpan = 8;
      tr.appendChild(td);
      els.tableBody.appendChild(tr);
      return;
    }

    markets.forEach((m) => {
      const tr = el("tr");
      tr.addEventListener("click", () => openModal(m));

      const tdQ = el("td", null, m.question);
      if (m.is_trending) {
        tdQ.appendChild(document.createTextNode(" "));
        tdQ.appendChild(el("span", "badge badge-trending", "TRENDING"));
      }
      tr.appendChild(tdQ);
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

  function renderCompact(markets) {
    els.compactContainer.replaceChildren();
    if (!markets.length) {
      els.compactContainer.appendChild(el("p", "meta-hint", t("no_markets")));
      return;
    }

    markets.forEach((m) => {
      const row = el("button", "compact-row");
      row.type = "button";
      row.addEventListener("click", () => openModal(m));

      row.appendChild(el("span", "mono card-cat", (m.category || "General").slice(0, 12)));
      row.appendChild(el("span", "compact-question", m.question));
      row.appendChild(el("span", "mono prob-yes", `${Number(m.yes_pct || 0).toFixed(1)}%`));
      row.appendChild(el("span", `mono ${deltaClass(m.delta_24h)}`, formatDelta(m.delta_24h)));
      row.appendChild(el("span", "mono", formatUsd(m.volume_24h)));
      row.appendChild(el("span", "mono accent-amber", `⚡${Number(m.spike_score || 0).toFixed(1)}`));
      els.compactContainer.appendChild(row);
    });
  }

  function renderStarkHud(markets) {
    els.starkContainer.replaceChildren();
    if (!markets.length) {
      els.starkContainer.appendChild(el("p", "meta-hint", t("no_markets")));
      return;
    }

    // 1. Top 4 Spike Radial Gauges
    const gaugePanel = el("div", "hud-panel");
    const gaugeTitle = el("div", "hud-panel-title");
    gaugeTitle.appendChild(el("span", null, t("stark_gauges")));
    gaugeTitle.appendChild(el("span", "mono", `TOP ${Math.min(4, markets.length)}`));
    gaugePanel.appendChild(gaugeTitle);

    const gaugesRow = el("div", "gauges-row");
    const topSpikes = [...markets].sort((a, b) => (b.spike_score || 0) - (a.spike_score || 0)).slice(0, 4);
    const maxSpike = Math.max(10, ...topSpikes.map((m) => Number(m.spike_score) || 0));

    topSpikes.forEach((m) => {
      const card = el("button", "gauge-card");
      card.type = "button";
      card.addEventListener("click", () => openModal(m));

      const r = 34;
      const circ = 2 * Math.PI * r;
      const ratio = Math.min(1, (Number(m.spike_score) || 0) / maxSpike);
      const svg = svgEl("svg", { viewBox: "0 0 90 90", width: 88, height: 88 });
      svg.appendChild(svgEl("circle", {
        cx: 45, cy: 45, r, fill: "none", stroke: "var(--border)", "stroke-width": 7,
      }));
      svg.appendChild(svgEl("circle", {
        cx: 45, cy: 45, r, fill: "none",
        stroke: m.is_trending ? "var(--amber)" : "var(--accent)",
        "stroke-width": 7,
        "stroke-dasharray": `${(circ * ratio).toFixed(1)} ${circ.toFixed(1)}`,
        transform: "rotate(-90 45 45)",
        "stroke-linecap": "round",
      }));
      const txt = svgEl("text", {
        x: 45, y: 49, "text-anchor": "middle", fill: "var(--text)",
        "font-size": "14", "font-weight": "700", "font-family": "ui-monospace, monospace",
      });
      txt.textContent = Number(m.spike_score || 0).toFixed(1);
      svg.appendChild(txt);

      card.appendChild(svg);
      card.appendChild(el("span", "gauge-title", m.question));
      card.appendChild(el("span", "mono prob-yes", `YES ${Number(m.yes_pct || 0).toFixed(0)}% · ${formatUsd(m.volume_24h)}`));
      gaugesRow.appendChild(card);
    });
    gaugePanel.appendChild(gaugesRow);
    els.starkContainer.appendChild(gaugePanel);

    const grid = el("div", "stark-grid");

    // 2. Bubble Matrix: Log(Liquidity) vs Log(Volume 24h)
    const bubblePanel = el("div", "hud-panel");
    const bTitle = el("div", "hud-panel-title");
    bTitle.appendChild(el("span", null, t("stark_bubble")));
    const bHover = el("span", "mono", `${markets.length} pts`);
    bTitle.appendChild(bHover);
    bubblePanel.appendChild(bTitle);

    const bw = 540;
    const bh = 240;
    const bSvg = svgEl("svg", { class: "hud-svg", viewBox: `0 0 ${bw} ${bh}` });
    const lLogs = markets.map((m) => Math.log10(Math.max(100, Number(m.liquidity) || 100)));
    const vLogs = markets.map((m) => Math.log10(Math.max(100, Number(m.volume_24h) || 100)));
    const minL = Math.min(...lLogs);
    const maxL = Math.max(minL + 0.5, ...lLogs);
    const minV = Math.min(...vLogs);
    const maxV = Math.max(minV + 0.5, ...vLogs);

    [0.25, 0.5, 0.75].forEach((frac) => {
      bSvg.appendChild(svgEl("line", {
        x1: 30, y1: 14 + frac * (bh - 34), x2: bw - 14, y2: 14 + frac * (bh - 34),
        stroke: "var(--border)", "stroke-dasharray": "3 3",
      }));
    });

    markets.slice(0, 80).forEach((m) => {
      const lx = Math.log10(Math.max(100, Number(m.liquidity) || 100));
      const vy = Math.log10(Math.max(100, Number(m.volume_24h) || 100));
      const cx = 34 + ((lx - minL) / (maxL - minL)) * (bw - 56);
      const cy = (bh - 22) - ((vy - minV) / (maxV - minV)) * (bh - 40);
      const rad = Math.max(4, Math.min(18, 3 + Math.sqrt(Math.max(0, Number(m.spike_score) || 0)) * 2.2));
      const color = (Number(m.delta_24h) || 0) >= 0 ? "var(--green)" : "var(--red)";
      const circle = svgEl("circle", {
        cx: cx.toFixed(1), cy: cy.toFixed(1), r: rad.toFixed(1),
        fill: color, "fill-opacity": "0.55", stroke: color, "stroke-width": "1.2",
        style: "cursor:pointer",
      });
      circle.addEventListener("mouseenter", () => {
        bHover.textContent = `${m.question.slice(0, 34)}… (${formatUsd(m.volume_24h)})`;
      });
      circle.addEventListener("click", () => openModal(m));
      bSvg.appendChild(circle);
    });
    bubblePanel.appendChild(bSvg);
    grid.appendChild(bubblePanel);

    // 3. Clickable Category Treemap (sliced proportional layout)
    const treePanel = el("div", "hud-panel");
    const tTitle = el("div", "hud-panel-title");
    tTitle.appendChild(el("span", null, t("stark_treemap")));
    treePanel.appendChild(tTitle);

    const catVol = new Map();
    markets.forEach((m) => {
      const slug = (m.tags && m.tags[0] && m.tags[0].slug) || "general";
      const label = m.category || "General";
      if (!catVol.has(label)) catVol.set(label, { label, slug, vol: 0, count: 0 });
      const entry = catVol.get(label);
      entry.vol += Math.max(1, Number(m.volume_24h) || 0);
      entry.count += 1;
    });

    const cats = Array.from(catVol.values()).sort((a, b) => b.vol - a.vol).slice(0, 10);
    const totalVol = Math.max(1, cats.reduce((acc, c) => acc + c.vol, 0));
    const tw = 540;
    const th = 240;
    const tSvg = svgEl("svg", { class: "hud-svg", viewBox: `0 0 ${tw} ${th}` });

    let xCursor = 0;
    let yCursor = 0;
    let remW = tw;
    let remH = th;
    let remVol = totalVol;

    cats.forEach((cat, idx) => {
      const frac = cat.vol / Math.max(1, remVol);
      const horizontal = idx % 2 === 0;
      const w = horizontal ? remW * frac : remW;
      const h = horizontal ? remH : remH * frac;
      const gx = xCursor;
      const gy = yCursor;

      if (horizontal) {
        xCursor += w;
        remW = Math.max(0, remW - w);
      } else {
        yCursor += h;
        remH = Math.max(0, remH - h);
      }
      remVol = Math.max(1, remVol - cat.vol);

      const g = svgEl("g", { style: "cursor:pointer" });
      const active = state.activeTag === cat.slug;
      g.appendChild(svgEl("rect", {
        x: (gx + 1.5).toFixed(1),
        y: (gy + 1.5).toFixed(1),
        width: Math.max(2, w - 3).toFixed(1),
        height: Math.max(2, h - 3).toFixed(1),
        rx: "4",
        fill: active ? "var(--amber)" : "var(--accent)",
        "fill-opacity": (0.22 + (idx % 4) * 0.1).toFixed(2),
        stroke: active ? "var(--amber)" : "var(--border-strong)",
        "stroke-width": active ? "2" : "1",
      }));
      if (w > 54 && h > 28) {
        const lbl = svgEl("text", {
          x: (gx + 8).toFixed(1),
          y: (gy + 18).toFixed(1),
          fill: "var(--text)",
          "font-size": "11",
          "font-weight": "700",
        });
        lbl.textContent = `${cat.label.slice(0, 16)} (${cat.count})`;
        g.appendChild(lbl);
        if (h > 42) {
          const sub = svgEl("text", {
            x: (gx + 8).toFixed(1),
            y: (gy + 33).toFixed(1),
            fill: "var(--text-muted)",
            "font-size": "10",
            "font-family": "ui-monospace, monospace",
          });
          sub.textContent = formatUsd(cat.vol);
          g.appendChild(sub);
        }
      }
      g.addEventListener("click", () => {
        state.activeTag = state.activeTag === cat.slug ? "all" : cat.slug;
        renderChips();
        renderActiveView();
      });
      tSvg.appendChild(g);
    });
    treePanel.appendChild(tSvg);
    grid.appendChild(treePanel);

    // 4. Probability Distribution Histogram (10 buckets)
    const histPanel = el("div", "hud-panel");
    const hTitle = el("div", "hud-panel-title");
    hTitle.appendChild(el("span", null, t("stark_hist")));
    histPanel.appendChild(hTitle);

    const buckets = new Array(10).fill(0);
    markets.forEach((m) => {
      const idx = Math.min(9, Math.max(0, Math.floor((Number(m.yes_pct) || 0) / 10)));
      buckets[idx] += 1;
    });
    const maxB = Math.max(1, ...buckets);
    const hw = 540;
    const hh = 210;
    const hSvg = svgEl("svg", { class: "hud-svg", viewBox: `0 0 ${hw} ${hh}` });
    buckets.forEach((count, i) => {
      const bwCol = (hw - 40) / 10;
      const barH = (count / maxB) * (hh - 48);
      const x = 22 + i * bwCol + 4;
      const y = hh - 24 - barH;
      hSvg.appendChild(svgEl("rect", {
        x: x.toFixed(1), y: y.toFixed(1),
        width: (bwCol - 8).toFixed(1), height: Math.max(2, barH).toFixed(1),
        rx: "3", fill: "var(--accent)", "fill-opacity": "0.75",
      }));
      const cntTxt = svgEl("text", {
        x: (x + (bwCol - 8) / 2).toFixed(1), y: (y - 5).toFixed(1),
        "text-anchor": "middle", fill: "var(--text)", "font-size": "10",
        "font-family": "ui-monospace, monospace",
      });
      cntTxt.textContent = String(count);
      hSvg.appendChild(cntTxt);

      const xLbl = svgEl("text", {
        x: (x + (bwCol - 8) / 2).toFixed(1), y: hh - 7,
        "text-anchor": "middle", fill: "var(--text-muted)", "font-size": "9.5",
        "font-family": "ui-monospace, monospace",
      });
      xLbl.textContent = `${i * 10}%`;
      hSvg.appendChild(xLbl);
    });
    histPanel.appendChild(hSvg);
    grid.appendChild(histPanel);

    // 5. Sparkline Pulse Feed
    const feedPanel = el("div", "hud-panel");
    const fTitle = el("div", "hud-panel-title");
    fTitle.appendChild(el("span", null, t("stark_feed")));
    feedPanel.appendChild(fTitle);

    const feedGrid = el("div", "sparkline-feed");
    markets.filter((m) => Array.isArray(m.history) && m.history.length >= 2).slice(0, 8).forEach((m) => {
      const item = el("button", "spark-item");
      item.type = "button";
      item.addEventListener("click", () => openModal(m));
      item.appendChild(el("span", "card-cat", `${m.category} · YES ${Number(m.yes_pct || 0).toFixed(1)}%`));
      item.appendChild(el("strong", "compact-question", m.question));
      item.appendChild(buildSparklineSvg(m.history, 240, 30));
      feedGrid.appendChild(item);
    });
    feedPanel.appendChild(feedGrid);
    grid.appendChild(feedPanel);

    els.starkContainer.appendChild(grid);
  }

  function aggregateCountries(markets) {
    const map = new Map();
    markets.forEach((m) => {
      (m.countries || []).forEach((code) => {
        if (!map.has(code)) {
          map.set(code, { code, count: 0, volume_24h: 0, trending: 0 });
        }
        const entry = map.get(code);
        entry.count += 1;
        entry.volume_24h += Number(m.volume_24h) || 0;
        if (m.is_trending) entry.trending += 1;
      });
    });
    return map;
  }

  function ensureWorldAtlas() {
    if (state.worldFeatures) return Promise.resolve(state.worldFeatures);
    return fetch(WORLD_ATLAS_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((topo) => {
        if (!window.topojson || !window.d3) throw new Error("D3/TopoJSON unavailable");
        const fc = window.topojson.feature(topo, topo.objects.countries);
        state.worldFeatures = fc.features;
        return state.worldFeatures;
      });
  }

  function renderGlobeView(markets) {
    if (state.globeTimer) {
      clearInterval(state.globeTimer);
      state.globeTimer = null;
    }
    els.globeContainer.replaceChildren();

    const countryMap = aggregateCountries(markets);
    const stage = el("div", "globe-stage");
    const toolbar = el("div", "globe-toolbar");

    const projGroup = el("div", "view-toggle");
    const btn3d = el("button", "toggle-btn", t("globe_3d"));
    btn3d.type = "button";
    btn3d.classList.toggle("is-active", state.globeProjection === "orthographic");
    btn3d.addEventListener("click", () => {
      state.globeProjection = "orthographic";
      renderGlobeView(getFilteredMarkets());
    });

    const btnFlat = el("button", "toggle-btn", t("globe_flat"));
    btnFlat.type = "button";
    btnFlat.classList.toggle("is-active", state.globeProjection === "flat");
    btnFlat.addEventListener("click", () => {
      state.globeProjection = "flat";
      renderGlobeView(getFilteredMarkets());
    });
    projGroup.appendChild(btn3d);
    projGroup.appendChild(btnFlat);
    toolbar.appendChild(projGroup);

    const metricBtn = el("button", "action-btn", state.globeMetric === "volume" ? t("globe_metric_vol") : t("globe_metric_cnt"));
    metricBtn.type = "button";
    metricBtn.addEventListener("click", () => {
      state.globeMetric = state.globeMetric === "volume" ? "count" : "volume";
      renderGlobeView(getFilteredMarkets());
    });
    toolbar.appendChild(metricBtn);

    const spinBtn = el("button", `action-btn ${state.globeSpin ? "action-primary" : ""}`, t("globe_spin"));
    spinBtn.type = "button";
    spinBtn.addEventListener("click", () => {
      state.globeSpin = !state.globeSpin;
      renderGlobeView(getFilteredMarkets());
    });
    toolbar.appendChild(spinBtn);
    stage.appendChild(toolbar);

    const tooltip = el("div", "globe-tooltip");
    tooltip.hidden = true;
    stage.appendChild(tooltip);

    const svg = svgEl("svg", { class: "globe-svg", viewBox: "0 0 640 440" });
    stage.appendChild(svg);

    const sidebar = el("div", "globe-sidebar");
    const sideTitle = el("div", "hud-panel-title");
    sideTitle.appendChild(el("span", null, state.activeCountry ? countryName(state.activeCountry) : t("globe_all_regions")));
    if (state.activeCountry) {
      const clr = el("button", "action-btn", t("globe_clear_country"));
      clr.type = "button";
      clr.addEventListener("click", () => {
        state.activeCountry = "";
        renderChips();
        renderActiveView();
      });
      sideTitle.appendChild(clr);
    }
    sidebar.appendChild(sideTitle);

    const countryList = el("div", "country-list");
    const sortedCountries = Array.from(countryMap.values()).sort((a, b) => b.volume_24h - a.volume_24h);
    sortedCountries.forEach((c) => {
      const item = el("button", `country-item ${state.activeCountry === c.code ? "is-active" : ""}`);
      item.type = "button";
      item.addEventListener("click", () => {
        state.activeCountry = state.activeCountry === c.code ? "" : c.code;
        renderChips();
        renderActiveView();
      });
      item.appendChild(el("strong", null, countryName(c.code)));
      item.appendChild(el("span", "mono", `${c.count} mkts · ${formatUsd(c.volume_24h)}`));
      countryList.appendChild(item);
    });
    sidebar.appendChild(countryList);

    if (state.activeCountry) {
      const cMarkets = markets.filter((m) => (m.countries || []).includes(state.activeCountry));
      sidebar.appendChild(el("div", "hud-panel-title", `${cMarkets.length} ${t("kpi_markets")}`));
      cMarkets.slice(0, 12).forEach((m) => {
        const card = el("button", "spark-item");
        card.type = "button";
        card.addEventListener("click", () => openModal(m));
        card.appendChild(el("span", "card-cat", `YES ${Number(m.yes_pct || 0).toFixed(1)}% · ${formatUsd(m.volume_24h)}`));
        card.appendChild(el("span", null, m.question));
        sidebar.appendChild(card);
      });
    }

    els.globeContainer.appendChild(stage);
    els.globeContainer.appendChild(sidebar);

    ensureWorldAtlas()
      .then((features) => {
        const d3 = window.d3;
        const maxVal = Math.max(
          1,
          ...Array.from(countryMap.values()).map((c) => (state.globeMetric === "volume" ? c.volume_24h : c.count))
        );

        const projection = state.globeProjection === "orthographic"
          ? d3.geoOrthographic().scale(195).translate([320, 220]).clipAngle(90).rotate(state.globeRot)
          : d3.geoNaturalEarth1().scale(118).translate([320, 230]);

        const pathGen = d3.geoPath(projection);
        const graticule = d3.geoGraticule10();

        function draw() {
          svg.replaceChildren();
          if (state.globeProjection === "orthographic") {
            svg.appendChild(svgEl("path", {
              d: pathGen({ type: "Sphere" }) || "",
              fill: "var(--bg)",
              stroke: "var(--border-strong)",
              "stroke-width": "1.5",
            }));
          }
          svg.appendChild(svgEl("path", {
            d: pathGen(graticule) || "",
            fill: "none",
            stroke: "var(--border)",
            "stroke-width": "0.5",
            "stroke-opacity": "0.55",
          }));

          features.forEach((feat) => {
            const id = String(feat.id || "").padStart(3, "0");
            const stats = countryMap.get(id);
            const dStr = pathGen(feat);
            if (!dStr) return;

            let fill = "var(--surface-elevated)";
            let opacity = "0.8";
            if (stats) {
              const val = state.globeMetric === "volume" ? stats.volume_24h : stats.count;
              const ratio = Math.min(1, Math.sqrt(val / maxVal));
              fill = state.activeCountry === id ? "var(--amber)" : "var(--accent)";
              opacity = (0.35 + ratio * 0.65).toFixed(2);
            }

            const p = svgEl("path", {
              d: dStr,
              fill,
              "fill-opacity": opacity,
              stroke: state.activeCountry === id ? "var(--amber)" : "var(--border)",
              "stroke-width": state.activeCountry === id ? "1.6" : "0.6",
              style: stats ? "cursor:pointer" : "cursor:default",
            });

            if (stats) {
              p.addEventListener("mouseenter", () => {
                tooltip.hidden = false;
                tooltip.textContent = `${countryName(id)} — ${stats.count} mkts · ${formatUsd(stats.volume_24h)} · ⚡${stats.trending}`;
              });
              p.addEventListener("mousemove", (ev) => {
                const rect = stage.getBoundingClientRect();
                tooltip.style.left = `${ev.clientX - rect.left + 12}px`;
                tooltip.style.top = `${ev.clientY - rect.top - 10}px`;
              });
              p.addEventListener("mouseleave", () => {
                tooltip.hidden = true;
              });
              p.addEventListener("click", () => {
                state.activeCountry = state.activeCountry === id ? "" : id;
                renderChips();
                renderActiveView();
              });
            }
            svg.appendChild(p);
          });
        }

        draw();

        if (state.globeProjection === "orthographic") {
          let dragging = false;
          let lastX = 0;
          let lastY = 0;
          svg.addEventListener("pointerdown", (e) => {
            dragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
          });
          window.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            state.globeRot = [
              state.globeRot[0] + dx * 0.45,
              Math.max(-70, Math.min(70, state.globeRot[1] - dy * 0.45)),
              0,
            ];
            projection.rotate(state.globeRot);
            draw();
          });
          window.addEventListener("pointerup", () => {
            dragging = false;
          });

          if (state.globeSpin) {
            state.globeTimer = setInterval(() => {
              if (dragging || state.view !== "globe") return;
              state.globeRot = [state.globeRot[0] + 0.45, state.globeRot[1], 0];
              projection.rotate(state.globeRot);
              draw();
            }, 60);
          }
        }
      })
      .catch((err) => {
        stage.appendChild(el("p", "meta-hint", `Globe error: ${err.message}`));
      });
  }

  function renderActiveView() {
    const filtered = getFilteredMarkets();
    renderKpis(filtered);
    els.resultsCount.textContent = `${filtered.length} / ${state.markets.length} ${t("kpi_markets").toLowerCase()}`;

    els.cardsContainer.hidden = state.view !== "cards";
    els.tableContainer.hidden = state.view !== "table";
    els.compactContainer.hidden = state.view !== "compact";
    els.starkContainer.hidden = state.view !== "stark";
    els.globeContainer.hidden = state.view !== "globe";

    els.viewButtons.forEach((btn) => {
      const active = btn.getAttribute("data-view") === state.view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (state.view === "cards") renderCards(filtered);
    else if (state.view === "table") renderTable(filtered);
    else if (state.view === "compact") renderCompact(filtered);
    else if (state.view === "stark") renderStarkHud(filtered);
    else if (state.view === "globe") renderGlobeView(filtered);
  }

  function renderTrendChart(history) {
    els.chartBox.replaceChildren();
    if (!Array.isArray(history) || history.length < 2) {
      els.chartNote.textContent = "—";
      els.chartBox.appendChild(el("p", "chart-note", "CLOB /prices-history unavailable for this market."));
      return;
    }
    els.chartNote.textContent = `${history.length} pts`;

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

    const svg = svgEl("svg", { class: "chart-svg", viewBox: `0 0 ${width} ${height}` });
    [0, 25, 50, 75, 100].forEach((pct) => {
      const y = padT + plotH - (pct / 100) * plotH;
      svg.appendChild(svgEl("line", {
        x1: padL, y1: y, x2: width - padR, y2: y,
        stroke: "var(--border)", "stroke-dasharray": "3 3",
      }));
      const lbl = svgEl("text", {
        x: padL - 6, y: y + 3, "text-anchor": "end",
        fill: "var(--text-muted)", "font-size": "10", "font-family": "ui-monospace, monospace",
      });
      lbl.textContent = `${pct}%`;
      svg.appendChild(lbl);
    });

    const coords = history.map((pt) => {
      const x = padL + ((Number(pt.t) - minTs) / spanTs) * plotW;
      const p = Math.max(0, Math.min(100, Number(pt.p) || 0));
      const y = padT + plotH - (p / 100) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    svg.appendChild(svgEl("polyline", {
      fill: "none", stroke: "var(--green)", "stroke-width": "2", points: coords.join(" "),
    }));
    els.chartBox.appendChild(svg);
  }

  function openModal(market) {
    els.modalCategory.textContent = market.event_title
      ? `${market.category || "General"} · ${market.event_title}`
      : (market.category || "General");
    els.modalTitle.textContent = market.question;
    renderTrendChart(market.history);

    els.modalMetricsBody.replaceChildren();
    const rows = [
      ["YES %", `${Number(market.yes_pct || 0).toFixed(2)}% (${market.price_source || "reference"})`],
      ["NO %", `${Number(market.no_pct || 0).toFixed(2)}%`],
      ["Delta 24h", formatDelta(market.delta_24h)],
      ...(market.delta_1h !== undefined ? [["Delta 1h", formatDelta(market.delta_1h)]] : []),
      ...(market.delta_1w !== undefined ? [["Delta 7d", formatDelta(market.delta_1w)]] : []),
      ["Volume 24h", formatUsd(market.volume_24h)],
      ...(market.volume_1w !== undefined ? [["Volume 7d", formatUsd(market.volume_1w)]] : []),
      ["Volume Total", formatUsd(market.volume_total)],
      ["Liquidity", formatUsd(market.liquidity)],
      ["Spread", `${((Number(market.spread) || 0) * 100).toFixed(2)}¢`],
      ["Spike Score", Number(market.spike_score || 0).toFixed(2)],
      ["Countries", (market.countries || []).map((c) => countryName(c)).join(", ") || "—"],
      ["End Date", market.end_date ? formatLocalTimestamp(market.end_date) : "—"],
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

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportFilteredJson() {
    const filtered = getFilteredMarkets();
    const payload = {
      exported_at_utc: new Date().toISOString(),
      filters: {
        search: state.search,
        tag: state.activeTag,
        country: state.activeCountry || null,
        sort: state.sort,
        min_liquidity: state.minLiquidity,
        prob_band: state.probBand,
        only_trending: state.onlyTrending,
        only_history: state.onlyHistory,
      },
      count: filtered.length,
      markets: filtered,
    };
    downloadFile(`polymarket-observatory-${Date.now()}.json`, JSON.stringify(payload, null, 2), "application/json");
  }

  function csvCell(val) {
    const str = String(val === null || val === undefined ? "" : val).replace(/"/g, '""');
    return `"${str}"`;
  }

  function exportFilteredCsv() {
    const filtered = getFilteredMarkets();
    const headers = [
      "id", "question", "category", "countries", "yes_pct", "no_pct",
      "delta_24h", "volume_24h", "volume_total", "liquidity", "spread",
      "spike_score", "is_trending", "end_date", "url",
    ];
    const lines = [headers.join(",")];
    filtered.forEach((m) => {
      const row = [
        m.id,
        m.question,
        m.category,
        (m.countries || []).map((c) => countryName(c)).join("; "),
        m.yes_pct,
        m.no_pct,
        m.delta_24h,
        m.volume_24h,
        m.volume_total,
        m.liquidity,
        m.spread,
        m.spike_score,
        m.is_trending,
        m.end_date || "",
        safeHttpUrl(m.url),
      ].map(csvCell);
      lines.push(row.join(","));
    });
    downloadFile(`polymarket-observatory-${Date.now()}.csv`, `\uFEFF${lines.join("\n")}`, "text/csv;charset=utf-8;");
  }

  async function loadSnapshot(bustCache) {
    const url = bustCache ? `${SNAPSHOT_URL}?t=${Date.now()}` : SNAPSHOT_URL;
    const resp = await fetch(url, { cache: "no-store" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const raw = await resp.json();
    normalizeSnapshot(raw);

    const schedule = raw.refresh_schedule || "3x/dia";
    els.scheduleBadge.textContent = `ASYNC SNAPSHOT (${schedule.toUpperCase()})`;
    els.lastUpdated.textContent = formatLocalTimestamp(raw.generated_at_utc);
    if (raw.generated_at_utc) els.lastUpdated.setAttribute("datetime", String(raw.generated_at_utc));

    renderChips();
    renderActiveView();

    if (raw.mode === "awaiting-first-collection" || !state.markets.length) {
      els.statusBanner.hidden = false;
      els.statusBanner.textContent = t("awaiting_banner");
    } else {
      els.statusBanner.hidden = true;
    }
  }

  async function triggerGitHubDispatch() {
    const pat = localStorage.getItem("pdo_gh_pat");
    if (!pat) {
      els.settingsPanel.hidden = false;
      els.btnSettings.setAttribute("aria-expanded", "true");
      els.patInput.focus();
      window.open(GH_ACTIONS_WEB, "_blank", "noopener,noreferrer");
      return;
    }

    try {
      const resp = await fetch(GH_DISPATCH_URL, {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${pat}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ref: "main" }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      els.statusBanner.hidden = false;
      els.statusBanner.textContent = t("dispatch_ok");
    } catch (err) {
      els.statusBanner.hidden = false;
      els.statusBanner.textContent = `${t("dispatch_err")} ${err.message}`;
    }
  }

  function bindEvents() {
    els.viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.getAttribute("data-view") || "cards";
        localStorage.setItem("pdo_view", state.view);
        renderActiveView();
      });
    });

    els.btnLangPt.addEventListener("click", () => {
      state.lang = "pt";
      localStorage.setItem("pdo_lang", "pt");
      applyI18n();
      renderChips();
      renderActiveView();
    });
    els.btnLangEn.addEventListener("click", () => {
      state.lang = "en";
      localStorage.setItem("pdo_lang", "en");
      applyI18n();
      renderChips();
      renderActiveView();
    });

    els.btnSettings.addEventListener("click", () => {
      const nextHidden = !els.settingsPanel.hidden;
      els.settingsPanel.hidden = nextHidden;
      els.btnSettings.setAttribute("aria-expanded", String(!nextHidden));
    });
    els.btnCloseSettings.addEventListener("click", () => {
      els.settingsPanel.hidden = true;
      els.btnSettings.setAttribute("aria-expanded", "false");
    });

    els.toggleCleanMode.addEventListener("change", (e) => {
      state.clean = Boolean(e.target.checked);
      localStorage.setItem("pdo_clean", String(state.clean));
      applyThemeAndClean();
    });

    els.btnSavePat.addEventListener("click", () => {
      const val = els.patInput.value.trim();
      if (val) {
        localStorage.setItem("pdo_gh_pat", val);
        els.patInput.value = "";
      }
      updatePatStatus();
    });
    els.btnClearPat.addEventListener("click", () => {
      localStorage.removeItem("pdo_gh_pat");
      els.patInput.value = "";
      updatePatStatus();
    });

    els.btnRefreshNow.addEventListener("click", () => loadSnapshot(true));
    els.btnActionsDispatch.addEventListener("click", triggerGitHubDispatch);

    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderActiveView();
    });
    els.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderActiveView();
    });
    els.liquiditySelect.addEventListener("change", (e) => {
      state.minLiquidity = Number(e.target.value) || 0;
      renderActiveView();
    });
    els.probSelect.addEventListener("change", (e) => {
      state.probBand = e.target.value;
      renderActiveView();
    });

    els.btnFilterTrending.addEventListener("click", () => {
      state.onlyTrending = !state.onlyTrending;
      els.btnFilterTrending.classList.toggle("is-active", state.onlyTrending);
      renderActiveView();
    });
    els.btnFilterHistory.addEventListener("click", () => {
      state.onlyHistory = !state.onlyHistory;
      els.btnFilterHistory.classList.toggle("is-active", state.onlyHistory);
      renderActiveView();
    });
    els.activeCountryPill.addEventListener("click", () => {
      state.activeCountry = "";
      renderChips();
      renderActiveView();
    });

    document.querySelectorAll(".market-table th[data-sort-col]").forEach((th) => {
      th.addEventListener("click", () => {
        state.sort = th.getAttribute("data-sort-col") || "trending";
        els.sortSelect.value = state.sort;
        renderActiveView();
      });
    });

    els.btnExportJson.addEventListener("click", exportFilteredJson);
    els.btnExportCsv.addEventListener("click", exportFilteredCsv);

    els.modalClose.addEventListener("click", () => {
      els.modal.hidden = true;
    });
    els.modal.addEventListener("click", (e) => {
      if (e.target === els.modal) els.modal.hidden = true;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.modal.hidden) els.modal.hidden = true;
    });
  }

  async function init() {
    applyThemeAndClean();
    applyI18n();
    bindEvents();
    updateCountdown();
    setInterval(updateCountdown, 1000);
    try {
      await loadSnapshot(false);
    } catch (err) {
      els.statusBanner.hidden = false;
      els.statusBanner.textContent = `Error loading ${SNAPSHOT_URL}: ${err.message}`;
    }
  }

  init();
})();
