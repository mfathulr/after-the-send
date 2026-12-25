"""Unit tests for the CLI entrypoint."""

import pytest

from after_the_send.cli import main


def test_cli_info_command_succeeds() -> None:
    exit_code = main(["info"])
    assert exit_code == 0


def test_cli_unimplemented_command_raises_not_implemented() -> None:
    with pytest.raises(NotImplementedError):
        main(["analyze"])
