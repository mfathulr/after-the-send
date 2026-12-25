"""Unit tests for the CLI entrypoint."""

from after_the_send.cli import build_parser, main


def test_cli_info_command_succeeds() -> None:
    exit_code = main(["info"])
    assert exit_code == 0


def test_cli_parser_registers_all_pipeline_subcommands() -> None:
    parser = build_parser()
    for cmd in ("info", "ingest", "validate", "build", "marts", "analyze", "report", "run-all"):
        parsed = parser.parse_args([cmd])
        assert parsed.command == cmd
