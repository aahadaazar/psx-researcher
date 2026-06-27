from __future__ import annotations

import json
import re
from typing import Any

from pydantic import ValidationError

from psx_research.schemas import SipScorecard


_SIP_SUMMARY_BLOCK_RE = re.compile(
    r"```[^\n`]*\bsip_summary\b[^\n`]*\n(?P<body>.*?)```",
    re.IGNORECASE | re.DOTALL,
)


def extract_sip_summary(markdown: str | None) -> SipScorecard | None:
    if not markdown:
        return None

    match = _SIP_SUMMARY_BLOCK_RE.search(markdown)
    if match is None:
        return None

    try:
        raw_summary: Any = json.loads(match.group("body").strip())
        if isinstance(raw_summary, dict):
            verdict = raw_summary.get("verdict")
            if verdict == "Viable":
                raw_summary["verdict"] = "SIP"
            elif verdict == "Not Viable":
                raw_summary["verdict"] = "Avoid"
        return SipScorecard.model_validate(raw_summary)
    except (json.JSONDecodeError, ValidationError, TypeError, ValueError):
        return None
