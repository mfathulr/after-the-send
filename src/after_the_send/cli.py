"""Command-line interface for After the Send."""

from __future__ import annotations

import argparse
from collections.abc import Sequence

from after_the_send import __version__
from after_the_send.config import load_settings
from after_the_send.dashboard import export_dashboard_snapshot, serve_dashboard
from after_the_send.database import build_base_layers, build_marts, export_marts_to_csv
from after_the_send.ingestion import ingest_hillstrom_dataset, load_raw_hillstrom
from after_the_send.logging_utils import configure_logging
from after_the_send.reporting import (
    export_analysis_artifacts,
    generate_executive_deck,
    run_analysis_suite,
)
from after_the_send.validation import run_full_validation, write_validation_report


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

    ingest_parser = subparsers.add_parser(
        "ingest",
        help="Download Hillstrom dataset and write ingestion metadata.",
    )
    ingest_parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download the raw dataset even if it already exists locally.",
    )

    subparsers.add_parser(
        "validate",
        help="Run Pandera schema checks, SRM test, and baseline SMD balance report.",
    )
    subparsers.add_parser(
        "build",
        help="Build DuckDB raw, staging, and intermediate layers.",
    )
    subparsers.add_parser(
        "marts",
        help="Build DuckDB analytical marts, run SQL checks, and export CSVs.",
    )

    dash_parser = subparsers.add_parser(
        "dashboard",
        help="Launch the local interactive React/Vite web dashboard on localhost.",
    )
    dash_parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1).")
    dash_parser.add_argument("--port", type=int, default=8050, help="Bind port (default: 8050).")

    subparsers.add_parser("analyze", help="Run statistical, HTE, and economic analyses.")
    subparsers.add_parser("report", help="Export analytical summary tables and JSON reports.")
    subparsers.add_parser("deck", help="Generate the 10-slide executive PPTX presentation deck.")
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

    if args.command == "ingest":
        ingest_hillstrom_dataset(settings=settings, force=bool(args.force))
        return 0

    if args.command == "validate":
        df = load_raw_hillstrom(settings=settings)
        report = run_full_validation(df=df, settings=settings)
        out_dir = settings.root_dir / settings.project["paths"]["artifacts_reports"]
        json_path, md_path = write_validation_report(report, out_dir)
        logger.info("Validation reports saved to %s and %s", json_path, md_path)
        return 0 if report.overall_status == "PASS" else 1

    if args.command == "build":
        build_base_layers(settings=settings)
        return 0

    if args.command == "marts":
        build_marts(settings=settings)
        export_marts_to_csv(settings=settings)
        return 0

    if args.command == "analyze":
        results = run_analysis_suite(settings=settings)
        export_analysis_artifacts(results=results, settings=settings)
        return 0

    if args.command == "report":
        results = run_analysis_suite(settings=settings)
        export_analysis_artifacts(results=results, settings=settings)
        export_dashboard_snapshot(settings=settings)
        return 0

    if args.command == "deck":
        generate_executive_deck(settings=settings)
        return 0

    if args.command == "run-all":
        ingest_hillstrom_dataset(settings=settings, force=False)
        df = load_raw_hillstrom(settings=settings)
        val_report = run_full_validation(df=df, settings=settings)
        out_dir = settings.root_dir / settings.project["paths"]["artifacts_reports"]
        write_validation_report(val_report, out_dir)
        if val_report.overall_status != "PASS":
            logger.error("Quality gate failed; aborting pipeline.")
            return 1
        build_base_layers(settings=settings)
        build_marts(settings=settings)
        export_marts_to_csv(settings=settings)
        results = run_analysis_suite(settings=settings)
        export_analysis_artifacts(results=results, settings=settings)
        logger.info("Complete After the Send pipeline finished successfully.")
        return 0

    if args.command == "dashboard":
        serve_dashboard(host=args.host, port=args.port, settings=settings)
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
