"""Command-line interface for After the Send."""

from __future__ import annotations

import argparse
from collections.abc import Sequence

from after_the_send import __version__
from after_the_send.config import load_settings
from after_the_send.logging_utils import configure_logging


def build_parser() -> argparse.ArgumentParser:
    """Create the root CLI argument parser."""
    parser = argparse.ArgumentParser(
        prog="after-the-send",
        description="After the Send: Marketing Experimentation & Incrementality Analytics CLI.",
    )
    parser.add_argument(
        "--version",
        action="version",
        version=f"%(prog)s {__version__}",
    )

    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("info", help="Display resolved project configuration.")
    subparsers.add_parser("ingest", help="Download Hillstrom dataset (Phase 02).")
    subparsers.add_parser("validate", help="Run data quality and SRM checks (Phase 02).")
    subparsers.add_parser(
        "build",
        help="Build DuckDB raw, staging, and intermediate layers (Phase 03).",
    )
    subparsers.add_parser("marts", help="Build DuckDB analytical marts (Phase 03).")
    subparsers.add_parser("analyze", help="Run statistical and economic analyses (Phase 05-08).")
    subparsers.add_parser("report", help="Generate executive report artifacts (Phase 08).")
    subparsers.add_parser("run-all", help="Execute the complete end-to-end pipeline.")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Run the After the Send CLI."""
    logger = configure_logging()
    parser = build_parser()
    args = parser.parse_args(argv)
    settings = load_settings()

    if args.command == "info":
        project_meta = settings.project["project"]
        logger.info(
            "Project: %s (%s) v%s | Seed=%d | DB=%s",
            project_meta["name"],
            project_meta["id"],
            project_meta["version"],
            settings.random_seed,
            settings.database_path,
        )
        return 0

    raise NotImplementedError(
        f"Command '{args.command}' is scheduled for an upcoming implementation phase."
    )


if __name__ == "__main__":
    raise SystemExit(main())
