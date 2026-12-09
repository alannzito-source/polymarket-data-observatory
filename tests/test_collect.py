"""Tests for Polymarket Data Observatory collector: parsing, security, and schema."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import httpx
import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from scripts import collect

COLLECT_SOURCE = (ROOT_DIR / "scripts" / "collect.py").read_text(encoding="utf-8")
SNAPSHOT_PATH = ROOT_DIR / "docs" / "data" / "snapshot.json"


def test_parse_json_list_accepts_list_and_json_string():
    assert collect.parse_json_list(["Yes", "No"]) == ["Yes", "No"]
    assert collect.parse_json_list('["Yes", "No"]') == ["Yes", "No"]
    assert collect.parse_json_list('["0.62", "0.38"]') == ["0.62", "0.38"]
    assert collect.parse_json_list(None) == []
    assert collect.parse_json_list("") == []
    assert collect.parse_json_list("{invalid") == []


def test_extract_token_ids_supports_v1_and_v2():
    v1_market = {"clobTokenIds": '["111", "222"]'}
    v2_market = {"positionIds": ["333", "444"]}
    assert collect.extract_token_ids(v1_market) == ["111", "222"]
    assert collect.extract_token_ids(v2_market) == ["333", "444"]
    assert collect.extract_token_ids({}) == []


def test_displayed_probability_spread_rule():
    tight_market = {
        "outcomes": '["Yes", "No"]',
        "outcomePrices": '["0.40", "0.60"]',
        "bestBid": 0.60,
        "bestAsk": 0.64,
        "spread": 0.04,
        "lastTradePrice": 0.55,
    }
    prob_tight, src_tight = collect.compute_displayed_probability(tight_market)
    assert src_tight == "midpoint"
    assert prob_tight == pytest.approx(0.62, abs=1e-6)

    wide_market = {
        "outcomes": '["Yes", "No"]',
        "outcomePrices": '["0.73", "0.27"]',
        "bestBid": 0.40,
        "bestAsk": 0.80,
        "spread": 0.40,
        "lastTradePrice": 0.71,
    }
    prob_wide, src_wide = collect.compute_displayed_probability(wide_market)
    assert src_wide == "reference"
    assert prob_wide == pytest.approx(0.71, abs=1e-6)


def test_host_allowlist_blocks_disallowed_urls():
    assert collect.validate_allowed_url("https://gamma-api.polymarket.com/events")
    assert collect.validate_allowed_url("https://clob.polymarket.com/prices-history")
    with pytest.raises(ValueError):
        collect.validate_allowed_url("https://data-api.polymarket.com/trades")
    with pytest.raises(ValueError):
        collect.validate_allowed_url("http://gamma-api.polymarket.com/events")
    with pytest.raises(ValueError):
        collect.validate_allowed_url("https://evil.example.com/steal")


def test_read_only_security_audit_on_collector_source():
    forbidden_patterns = [
        r"\bweb3\b",
        r"\beth_account\b",
        r"POLY_API_KEY",
        r"POLY_SIGNATURE",
        r"\.post\(",
        r"\.put\(",
        r"\.delete\(",
        r"\.patch\(",
        r"data-api\.polymarket\.com",
    ]
    for pattern in forbidden_patterns:
        assert re.search(pattern, COLLECT_SOURCE, re.IGNORECASE) is None, (
            f"Forbidden pattern found in collect.py: {pattern}"
        )


def test_collect_snapshot_pipeline_with_graceful_clob_degradation(tmp_path: Path):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "gamma-api.polymarket.com" and request.url.path == "/tags":
            return httpx.Response(200, json=[{"slug": "politics", "label": "Politics"}])
        if request.url.host == "gamma-api.polymarket.com" and request.url.path == "/events":
            return httpx.Response(
                200,
                json=[
                    {
                        "slug": "test-event",
                        "tags": [{"slug": "politics", "label": "Politics"}],
                        "markets": [
                            {
                                "id": "m1",
                                "question": "Test market?",
                                "slug": "test-market",
                                "outcomes": '["Yes", "No"]',
                                "outcomePrices": '["0.65", "0.35"]',
                                "clobTokenIds": '["tok1", "tok2"]',
                                "bestBid": 0.64,
                                "bestAsk": 0.66,
                                "spread": 0.02,
                                "volume24hr": 25000,
                                "volumeNum": 120000,
                                "liquidityNum": 8000,
                                "oneDayPriceChange": 0.05,
                                "active": True,
                                "closed": False,
                            }
                        ],
                    }
                ],
            )
        if request.url.host == "clob.polymarket.com" and request.url.path == "/prices-history":
            return httpx.Response(503, text="Service Unavailable")
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    out_file = tmp_path / "snapshot.json"
    with httpx.Client(transport=transport) as client:
        snap = collect.collect_snapshot(output_path=out_file, client=client)

    assert out_file.exists()
    assert snap["refresh_schedule"] == "3x/dia"
    assert snap["stats"]["total_markets"] == 1
    assert snap["markets"][0]["history"] == []
    assert snap["markets"][0]["yes_pct"] == 65.0
    assert snap["markets"][0]["is_trending"] is True


def test_real_snapshot_integrity():
    assert SNAPSHOT_PATH.exists(), "docs/data/snapshot.json must exist"
    data = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))
    for key in ("generated_at_utc", "refresh_schedule", "mode", "stats", "tags", "markets"):
        assert key in data
    assert data["refresh_schedule"] == "3x/dia"
    assert isinstance(data["markets"], list)
    if data["mode"] == "awaiting-first-collection":
        assert data["markets"] == []
        assert data["stats"]["total_markets"] == 0
    else:
        assert len(data["markets"]) >= 20
        sample = data["markets"][0]
        for field in (
            "id",
            "question",
            "yes_pct",
            "no_pct",
            "volume_24h",
            "volume_total",
            "liquidity",
            "spread",
            "delta_24h",
            "spike_score",
            "is_trending",
            "tags",
        ):
            assert field in sample
