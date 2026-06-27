from psx_research.sip_summary import extract_sip_summary


VALID_SUMMARY = """
Some report text.

```sip_summary
{
  "verdict": "Watchlist",
  "weighted_score": 68.5,
  "confidence_score": 72,
  "categories": [
    {
      "name": "Financial health",
      "weight": 25,
      "score": 70,
      "weighted_score": 17.5,
      "rationale": "Debt appears manageable but liquidity data is incomplete."
    }
  ],
  "key_metrics": [
    {
      "metric": "P/E Ratio",
      "value": "8.2x",
      "benchmark": "Sector average 10x",
      "signal": "Positive",
      "explanation": "The valuation is below the sector reference point."
    }
  ],
  "risks": ["Cyclical earnings"],
  "unavailable_metrics": ["Interest Coverage Ratio"]
}
```
"""


def test_extract_sip_summary_valid_block():
    summary = extract_sip_summary(VALID_SUMMARY)

    assert summary is not None
    assert summary.verdict == "Watchlist"
    assert summary.weighted_score == 68.5
    assert summary.confidence_score == 72
    assert summary.categories[0].name == "Financial health"
    assert summary.key_metrics[0].signal == "Positive"
    assert summary.risks == ["Cyclical earnings"]
    assert summary.unavailable_metrics == ["Interest Coverage Ratio"]


def test_extract_sip_summary_missing_block_returns_none():
    assert extract_sip_summary("No structured summary here.") is None


def test_extract_sip_summary_invalid_json_returns_none():
    markdown = """
```sip_summary
{"verdict": "Watchlist",
```
"""

    assert extract_sip_summary(markdown) is None


def test_extract_sip_summary_invalid_shape_returns_none():
    markdown = """
```sip_summary
{"verdict": "Watchlist"}
```
"""

    assert extract_sip_summary(markdown) is None


def test_extract_sip_summary_normalizes_legacy_verdict_labels():
    markdown = VALID_SUMMARY.replace('"Watchlist"', '"Not Viable"', 1)

    summary = extract_sip_summary(markdown)

    assert summary is not None
    assert summary.verdict == "Avoid"
