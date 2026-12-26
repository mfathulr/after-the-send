"""Unit tests for the local web dashboard payload builder."""

from after_the_send.dashboard import build_dashboard_payload


def test_dashboard_payload_contains_all_required_sections() -> None:
    payload = build_dashboard_payload()
    assert payload["meta"]["project_id"] == "after-the-send"
    assert payload["validity"]["overall_status"] == "PASS"
    assert len(payload["overview"]) == 3
    assert len(payload["inference"]) == 9
    assert len(payload["robustness"]) == 3
    assert len(payload["segments"]) > 0
    assert len(payload["interactions"]) > 0
    assert len(payload["economic_assumptions"]["scenarios"]) == 3
