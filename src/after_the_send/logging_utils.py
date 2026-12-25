"""Structured logging setup for After the Send."""

from __future__ import annotations

import logging
import os


def configure_logging(level: str | None = None) -> logging.Logger:
    """Configure application logging with a consistent format."""
    resolved_level = (level or os.getenv("AFTER_THE_SEND_LOG_LEVEL", "INFO")).upper()
    logging.basicConfig(
        level=getattr(logging, resolved_level, logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    return logging.getLogger("after_the_send")
