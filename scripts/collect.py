#!/usr/bin/env python3
"""Polymarket Data Observatory — Synchronous, 100% Read-Only Batch Collector.

Fetches public market, event, tag, and price-history data from Polymarket's
Gamma and CLOB APIs and writes a deterministic statistical snapshot to
`docs/data/snapshot.json`.
"""

from __future__ import annotations

import json
import math
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx

ALLOWED_HOSTS = frozenset({
    "gamma-api.polymarket.com",
    "clob.polymarket.com",
})

GAMMA_BASE = "https://gamma-api.polymarket.com"
CLOB_BASE = "https://clob.polymarket.com"

ROOT_DIR = Path(__file__).resolve().parent.parent
SNAPSHOT_PATH = ROOT_DIR / "docs" / "data" / "snapshot.json"

MAX_MARKETS = 150
MAX_MARKETS_PER_EVENT = 6
HISTORY_TOP_N = 30
HISTORY_BUDGET_SECONDS = 16.0
SPREAD_MIDPOINT_THRESHOLD = 0.10

NOISY_TAG_EXACT = frozenset({
    "parent-for-derivative",
    "recurring",
    "hide-from-new",
    "featured",
    "new",
    "main-election",
    "hit-price",
    "ornn",
    "ceo",
    "neg-risk",
})

NOISY_TAG_PREFIXES = ("earn-", "rewards")

COUNTRY_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = tuple(
    (code, re.compile(pattern, re.IGNORECASE))
    for code, pattern in (
        ("840", r"\b(us|u\.s\.|usa|united states|fed|fomc|trump|democratic|republican|senate|congress|presidential|american|nvidia)\b"),
        ("076", r"\b(brazil|brasil|lula|bolsonaro|copom|bovespa)\b"),
        ("250", r"\b(france|french|macron|le pen|paris)\b"),
        ("156", r"\b(china|chinese|xi jinping|\bxi\b|beijing|shanghai)\b"),
        ("376", r"\b(israel|israeli|gaza|netanyahu|idf)\b"),
        ("364", r"\b(iran|iranian|tehran|khamenei)\b"),
        ("688", r"\b(serbia|serbian|belgrade|vucic)\b"),
        ("826", r"\b(uk|britain|british|england|arsenal|premier league|starmer|london|boe)\b"),
        ("724", r"\b(spain|spanish|real madrid|barcelona|madrid|sanchez)\b"),
        ("643", r"\b(russia|russian|putin|moscow|kremlin)\b"),
        ("804", r"\b(ukraine|ukrainian|zelensky|kyiv)\b"),
        ("276", r"\b(germany|german|bundesliga|bayern|berlin|scholz|merz)\b"),
        ("392", r"\b(japan|japanese|boj|tokyo)\b"),
        ("124", r"\b(canada|canadian|ottawa|carney|trudeau)\b"),
        ("356", r"\b(india|indian|modi|delhi)\b"),
        ("484", r"\b(mexico|mexican|sheinbaum)\b"),
        ("032", r"\b(argentina|argentine|milei|buenos aires)\b"),
        ("036", r"\b(australia|australian|sydney|canberra)\b"),
        ("410", r"\b(south korea|korean|seoul)\b"),
        ("158", r"\b(taiwan|taiwanese|taipei)\b"),
        ("380", r"\b(italy|italian|rome|meloni)\b"),
        ("792", r"\b(turkey|turkish|erdogan|ankara)\b"),
        ("682", r"\b(saudi arabia|saudi|riyadh)\b"),
        ("616", r"\b(poland|polish|warsaw)\b"),
        ("528", r"\b(netherlands|dutch|amsterdam)\b"),
        ("862", r"\b(venezuela|venezuelan|maduro|caracas)\b"),
    )
)

GEO_SLUGS = {
    "us", "usa", "united-states", "uk", "britain", "europe", "eu", "china",
    "russia", "ukraine", "brazil", "brasil", "latam", "middle-east", "israel",
    "iran", "asia", "india", "japan", "canada", "mexico", "france", "germany",
    "geopolitics", "world", "elections", "global",
}


def validate_allowed_url(url: str) -> str:
    """Ensure every outbound request targets an allowlisted HTTPS host."""
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.netloc not in ALLOWED_HOSTS:
        raise ValueError(
            f"Blocked non-allowlisted URL: {url!r}. "
            f"Allowed hosts: {sorted(ALLOWED_HOSTS)}"
        )
    return url


def safe_get_json(
    client: httpx.Client,
    url: str,
    params: dict[str, Any] | None = None,
    timeout: float = 10.0,
) -> Any:
    """Perform a strictly read-only GET request to an allowlisted host."""
    validate_allowed_url(url)
    resp = client.get(url, params=params, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def parse_json_list(value: Any) -> list[Any]:
    """Defensively parse fields that may be a list or a JSON-encoded string."""
    if value is None:
        return []
    if isinstance(value, list):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return []
        try:
            parsed = json.loads(stripped)
            return parsed if isinstance(parsed, list) else []
        except json.JSONDecodeError:
            return []
    return []


def to_float(value: Any, default: float = 0.0) -> float:
    """Safely convert numeric-like values to finite floats."""
    if value is None or isinstance(value, bool):
        return default
    try:
        num = float(value)
        return num if math.isfinite(num) else default
    except (TypeError, ValueError):
        return default


def clamp_prob(value: float) -> float:
    """Clamp a probability in [0.0, 1.0]."""
    return max(0.0, min(1.0, value))


def extract_token_ids(market: dict[str, Any]) -> list[str]:
    """Support both Gamma v1 `clobTokenIds` and Protocol V2 `positionIds`."""
    v1_ids = parse_json_list(market.get("clobTokenIds"))
    if v1_ids:
        return [str(x) for x in v1_ids if x is not None and str(x).strip()]
    v2_ids = parse_json_list(market.get("positionIds"))
    if v2_ids:
        return [str(x) for x in v2_ids if x is not None and str(x).strip()]
    return []


def resolve_yes_index(outcomes: list[Any]) -> int:
    """Find the 'Yes' outcome index (case-insensitive), falling back to 0."""
    for idx, item in enumerate(outcomes):
        if str(item).strip().lower() == "yes":
            return idx
    return 0


def compute_displayed_probability(market: dict[str, Any]) -> tuple[float, str]:
    """Compute YES probability (0..1) and price source ('midpoint' or 'reference').

    Uses midpoint when spread <= 0.10 and valid bid/ask exist; otherwise uses
    last reference price (lastTradePrice or outcomePrices).
    """
    outcomes = parse_json_list(market.get("outcomes"))
    prices = parse_json_list(market.get("outcomePrices"))
    yes_idx = resolve_yes_index(outcomes)

    ref_price = 0.5
    if prices and yes_idx < len(prices):
        ref_price = clamp_prob(to_float(prices[yes_idx], 0.5))
    elif market.get("lastTradePrice") is not None:
        ref_price = clamp_prob(to_float(market.get("lastTradePrice"), 0.5))

    best_bid = market.get("bestBid")
    best_ask = market.get("bestAsk")
    raw_spread = market.get("spread")

    bid_val = to_float(best_bid, -1.0)
    ask_val = to_float(best_ask, -1.0)
    has_book = 0.0 <= bid_val <= 1.0 and 0.0 <= ask_val <= 1.0 and ask_val >= bid_val

    if raw_spread is not None:
        spread = max(0.0, to_float(raw_spread, 1.0))
    elif has_book:
        spread = max(0.0, ask_val - bid_val)
    else:
        spread = 1.0

    if has_book and spread <= SPREAD_MIDPOINT_THRESHOLD:
        midpoint = clamp_prob((bid_val + ask_val) / 2.0)
        return midpoint, "midpoint"

    last_trade = market.get("lastTradePrice")
    if last_trade is not None:
        last_val = clamp_prob(to_float(last_trade, ref_price))
        if last_val > 0.0 or ref_price == 0.0:
            return last_val, "reference"

    return ref_price, "reference"


def compute_spread(market: dict[str, Any]) -> float:
    """Compute non-negative bid-ask spread rounded to 4 decimals."""
    raw_spread = market.get("spread")
    if raw_spread is not None:
        return round(max(0.0, to_float(raw_spread, 0.0)), 4)
    bid = to_float(market.get("bestBid"), -1.0)
    ask = to_float(market.get("bestAsk"), -1.0)
    if 0.0 <= bid <= 1.0 and 0.0 <= ask <= 1.0 and ask >= bid:
        return round(ask - bid, 4)
    return 0.0


def compute_spike_score(
    volume_24h: float,
    liquidity: float,
    delta_24h_pct: float,
) -> float:
    """Compute a deterministic spike score from volume/liquidity turnover and price delta."""
    safe_liq = max(liquidity, 1000.0)
    turnover = volume_24h / safe_liq
    abs_delta = abs(delta_24h_pct)
    score = turnover * (1.0 + abs_delta * 0.25) + abs_delta * 0.8
    return round(score, 2)


def is_noisy_tag(slug: str, label: str) -> bool:
    """Return True for internal Polymarket operational tags that add UI noise."""
    s = slug.strip().lower()
    lbl = label.strip().lower()
    if s in NOISY_TAG_EXACT:
        return True
    if any(s.startswith(prefix) for prefix in NOISY_TAG_PREFIXES):
        return True
    if lbl.startswith("rewards ") or lbl.startswith("earn "):
        return True
    return False


def extract_countries(
    question: str,
    tags: list[dict[str, str]],
    event_title: str = "",
) -> list[str]:
    """Extract sorted unique ISO-3166-1 numeric 3-digit country codes."""
    tag_text = " ".join(f"{t.get('slug', '')} {t.get('label', '')}" for t in tags)
    haystack = f"{question} {event_title} {tag_text}"
    matched = [code for code, pattern in COUNTRY_PATTERNS if pattern.search(haystack)]
    return sorted(set(matched))


def normalize_tags(
    raw_tags: list[dict[str, Any]] | None,
    official_tag_map: dict[str, dict[str, str]],
) -> tuple[str, list[dict[str, str]]]:
    """Normalize event/market tags into (primary_category, tag_list)."""
    seen: set[str] = set()
    normalized: list[dict[str, str]] = []

    for item in raw_tags or []:
        if not isinstance(item, dict):
            continue
        slug = str(item.get("slug") or "").strip().lower()
        label = str(item.get("label") or slug).strip()
        if not slug and not label:
            continue
        if not slug:
            slug = label.lower().replace(" ", "-")
        if slug in seen:
            continue
        official = official_tag_map.get(slug)
        final_label = official["label"] if official else label
        if is_noisy_tag(slug, final_label):
            continue
        seen.add(slug)
        kind = "geo" if slug in GEO_SLUGS else "theme"
        normalized.append({"slug": slug, "label": final_label, "kind": kind})

    if not normalized:
        normalized.append({"slug": "general", "label": "General", "kind": "theme"})

    primary = next((t["label"] for t in normalized if t["kind"] == "theme"), normalized[0]["label"])
    return primary, normalized


def build_market_record(
    market: dict[str, Any],
    event_tags: list[dict[str, Any]] | None,
    event_slug: str,
    official_tag_map: dict[str, dict[str, str]],
    event_id: str = "",
    event_title: str = "",
    event_comment_count: int = 0,
    event_neg_risk: bool = False,
) -> dict[str, Any]:
    """Transform a raw Gamma market dict into a normalized observatory record."""
    outcomes = [str(o) for o in parse_json_list(market.get("outcomes"))] or ["Yes", "No"]
    token_ids = extract_token_ids(market)
    yes_idx = resolve_yes_index(outcomes)
    primary_token_id = token_ids[yes_idx] if yes_idx < len(token_ids) else (token_ids[0] if token_ids else "")

    yes_prob, price_source = compute_displayed_probability(market)
    yes_pct = round(yes_prob * 100.0, 2)
    no_pct = round(max(0.0, 100.0 - yes_pct), 2)

    volume_24h = round(max(0.0, to_float(market.get("volume24hr") or market.get("volume24hrClob"), 0.0)), 2)
    volume_1w = round(max(0.0, to_float(market.get("volume1wk"), 0.0)), 2)
    volume_1m = round(max(0.0, to_float(market.get("volume1mo"), 0.0)), 2)
    volume_total = round(max(0.0, to_float(market.get("volumeNum") or market.get("volume"), 0.0)), 2)
    liquidity = round(max(0.0, to_float(market.get("liquidityNum") or market.get("liquidity"), 0.0)), 2)
    spread = compute_spread(market)

    best_bid = round(max(0.0, to_float(market.get("bestBid"), 0.0)), 4)
    best_ask = round(max(0.0, to_float(market.get("bestAsk"), 0.0)), 4)
    last_trade_price = round(max(0.0, to_float(market.get("lastTradePrice"), 0.0)), 4)

    delta_1h_pct = round(to_float(market.get("oneHourPriceChange"), 0.0) * 100.0, 2)
    delta_24h_pct = round(to_float(market.get("oneDayPriceChange"), 0.0) * 100.0, 2)
    delta_1w_pct = round(to_float(market.get("oneWeekPriceChange"), 0.0) * 100.0, 2)

    spike_score = compute_spike_score(volume_24h, liquidity, delta_24h_pct)
    is_trending = (spike_score >= 2.5 and volume_24h >= 5000.0) or (abs(delta_24h_pct) >= 5.0 and volume_24h >= 2500.0)

    merged_raw_tags = list(event_tags or []) + list(market.get("tags") or [])
    category, tags = normalize_tags(merged_raw_tags, official_tag_map)
    question = str(market.get("question") or market.get("title") or "Untitled Market").strip()
    countries = extract_countries(question, tags, event_title)

    slug = str(market.get("slug") or event_slug or market.get("id") or "").strip()
    url_slug = event_slug or slug
    market_url = f"https://polymarket.com/event/{url_slug}" if url_slug else "https://polymarket.com"

    comment_count = int(to_float(market.get("commentCount"), 0)) or event_comment_count
    competitive = round(to_float(market.get("competitive"), 0.0), 4)
    created_at = market.get("createdAt") or None
    neg_risk = bool(market.get("negRisk") or event_neg_risk)

    return {
        "id": str(market.get("id") or slug),
        "event_id": event_id,
        "event_slug": event_slug or slug,
        "event_title": event_title,
        "question": question,
        "slug": slug,
        "url": market_url,
        "category": category,
        "tags": tags,
        "countries": countries,
        "outcomes": outcomes[:2] if len(outcomes) >= 2 else outcomes,
        "yes_pct": yes_pct,
        "no_pct": no_pct,
        "price_source": price_source,
        "best_bid": best_bid,
        "best_ask": best_ask,
        "last_trade_price": last_trade_price,
        "volume_24h": volume_24h,
        "volume_1w": volume_1w,
        "volume_1m": volume_1m,
        "volume_total": volume_total,
        "liquidity": liquidity,
        "spread": spread,
        "delta_1h": delta_1h_pct,
        "delta_24h": delta_24h_pct,
        "delta_1w": delta_1w_pct,
        "spike_score": spike_score,
        "is_trending": bool(is_trending),
        "comment_count": comment_count,
        "competitive": competitive,
        "neg_risk": neg_risk,
        "created_at": created_at,
        "end_date": market.get("endDate") or market.get("endDateIso") or None,
        "primary_token_id": primary_token_id,
        "history": [],
    }


def fetch_price_history(
    client: httpx.Client,
    token_id: str,
    timeout: float = 3.0,
) -> list[dict[str, float | int]]:
    """Fetch price history for a token from CLOB API, degrading gracefully on failure."""
    if not token_id:
        return []
    try:
        payload = safe_get_json(
            client,
            f"{CLOB_BASE}/prices-history",
            params={"market": token_id, "interval": "1w", "fidelity": 360},
            timeout=timeout,
        )
        raw_points = payload.get("history", []) if isinstance(payload, dict) else []
        cleaned: list[dict[str, float | int]] = []
        for pt in raw_points:
            if not isinstance(pt, dict):
                continue
            ts = pt.get("t")
            price = pt.get("p")
            if ts is None or price is None:
                continue
            cleaned.append({
                "t": int(ts),
                "p": round(clamp_prob(to_float(price, 0.5)) * 100.0, 2),
            })
        return cleaned
    except (httpx.HTTPError, ValueError, TypeError, KeyError):
        return []


def collect_snapshot(
    output_path: Path = SNAPSHOT_PATH,
    client: httpx.Client | None = None,
) -> dict[str, Any]:
    """Run full read-only collection pipeline and write snapshot JSON."""
    started = time.monotonic()
    owns_client = client is None
    if client is None:
        client = httpx.Client(
            headers={"User-Agent": "polymarket-data-observatory/1.0 (+read-only)"},
            follow_redirects=True,
        )

    try:
        raw_tags = safe_get_json(client, f"{GAMMA_BASE}/tags", params={"limit": 100}, timeout=10.0)
        official_tag_map: dict[str, dict[str, str]] = {}
        if isinstance(raw_tags, list):
            for tag in raw_tags:
                if not isinstance(tag, dict):
                    continue
                slug = str(tag.get("slug") or "").strip().lower()
                label = str(tag.get("label") or slug).strip()
                if slug:
                    official_tag_map[slug] = {"slug": slug, "label": label}

        raw_events = safe_get_json(
            client,
            f"{GAMMA_BASE}/events",
            params={
                "closed": "false",
                "active": "true",
                "limit": 100,
                "order": "volume24hr",
                "ascending": "false",
            },
            timeout=12.0,
        )

        candidates: list[dict[str, Any]] = []
        seen_ids: set[str] = set()

        if isinstance(raw_events, list):
            for event in raw_events:
                if not isinstance(event, dict):
                    continue
                event_tags = event.get("tags") if isinstance(event.get("tags"), list) else []
                event_slug = str(event.get("slug") or "").strip()
                event_id = str(event.get("id") or event_slug).strip()
                event_title = str(event.get("title") or "").strip()
                event_comments = int(to_float(event.get("commentCount"), 0))
                event_neg_risk = bool(event.get("negRisk"))
                event_created_at = event.get("createdAt") or None
                markets = event.get("markets") if isinstance(event.get("markets"), list) else []
                event_records: list[dict[str, Any]] = []
                for market in markets:
                    if not isinstance(market, dict):
                        continue
                    if market.get("closed") is True or market.get("active") is False:
                        continue
                    record = build_market_record(
                        market,
                        event_tags,
                        event_slug,
                        official_tag_map,
                        event_id=event_id,
                        event_title=event_title,
                        event_comment_count=event_comments,
                        event_neg_risk=event_neg_risk,
                    )
                    if record["created_at"] is None and event_created_at is not None:
                        record["created_at"] = event_created_at
                    if record["id"] in seen_ids:
                        continue
                    seen_ids.add(record["id"])
                    event_records.append(record)
                event_records.sort(key=lambda m: (m["volume_24h"], m["liquidity"]), reverse=True)
                candidates.extend(event_records[:MAX_MARKETS_PER_EVENT])

        candidates.sort(key=lambda m: (m["volume_24h"], m["liquidity"]), reverse=True)
        top_markets = candidates[:MAX_MARKETS]

        # Enrich top N markets with CLOB price history within a strict time budget.
        for record in top_markets[:HISTORY_TOP_N]:
            if time.monotonic() - started > HISTORY_BUDGET_SECONDS:
                break
            token_id = record.get("primary_token_id", "")
            history = fetch_price_history(client, token_id, timeout=2.5)
            record["history"] = history
            if record["delta_24h"] == 0.0 and len(history) >= 2:
                latest_p = float(history[-1]["p"])
                cutoff_ts = int(history[-1]["t"]) - 86400
                ref_point = min(history, key=lambda pt: abs(int(pt["t"]) - cutoff_ts))
                delta = round(latest_p - float(ref_point["p"]), 2)
                record["delta_24h"] = delta
                record["spike_score"] = compute_spike_score(
                    record["volume_24h"], record["liquidity"], delta
                )
                record["is_trending"] = (
                    (record["spike_score"] >= 2.5 and record["volume_24h"] >= 5000.0)
                    or (abs(delta) >= 5.0 and record["volume_24h"] >= 2500.0)
                )

        for record in top_markets:
            record.pop("primary_token_id", None)

        tag_counts: dict[str, dict[str, Any]] = {}
        for m in top_markets:
            for t in m["tags"]:
                slug = t["slug"]
                if slug not in tag_counts:
                    tag_counts[slug] = {
                        "slug": slug,
                        "label": t["label"],
                        "kind": t["kind"],
                        "count": 0,
                    }
                tag_counts[slug]["count"] += 1

        sorted_tags = sorted(tag_counts.values(), key=lambda x: (-x["count"], x["label"]))

        country_stats: dict[str, dict[str, Any]] = {}
        for m in top_markets:
            for code in m.get("countries", []):
                if code not in country_stats:
                    country_stats[code] = {
                        "code": code,
                        "count": 0,
                        "volume_24h": 0.0,
                        "liquidity": 0.0,
                        "trending_count": 0,
                    }
                entry = country_stats[code]
                entry["count"] += 1
                entry["volume_24h"] = round(entry["volume_24h"] + m["volume_24h"], 2)
                entry["liquidity"] = round(entry["liquidity"] + m["liquidity"], 2)
                if m["is_trending"]:
                    entry["trending_count"] += 1

        sorted_countries = sorted(
            country_stats.values(),
            key=lambda x: (-x["volume_24h"], -x["count"], x["code"]),
        )

        total_markets = len(top_markets)
        total_vol_24h = round(sum(m["volume_24h"] for m in top_markets), 2)
        total_liq = round(sum(m["liquidity"] for m in top_markets), 2)
        trending_count = sum(1 for m in top_markets if m["is_trending"])
        avg_spread = round(
            sum(m["spread"] for m in top_markets) / total_markets, 4
        ) if total_markets else 0.0

        snapshot = {
            "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "refresh_schedule": "3x/dia",
            "mode": "read-only-async-snapshot",
            "stats": {
                "total_markets": total_markets,
                "total_volume_24h": total_vol_24h,
                "total_liquidity": total_liq,
                "trending_count": trending_count,
                "avg_spread": avg_spread,
            },
            "tags": sorted_tags[:30],
            "countries": sorted_countries,
            "markets": top_markets,
        }

        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        return snapshot
    finally:
        if owns_client:
            client.close()


if __name__ == "__main__":
    snap = collect_snapshot()
    print(
        f"Snapshot saved: {snap['stats']['total_markets']} markets, "
        f"vol_24h=${snap['stats']['total_volume_24h']:,.2f}, "
        f"trending={snap['stats']['trending_count']}"
    )
