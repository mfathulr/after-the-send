.PHONY: sync ingest validate build marts dashboard analyze report run-all test lint

sync:
	uv sync

ingest:
	uv run after-the-send ingest

validate:
	uv run after-the-send validate

build:
	uv run after-the-send build

marts:
	uv run after-the-send marts

dashboard:
	uv run after-the-send dashboard

analyze:
	uv run after-the-send analyze

report:
	uv run after-the-send report

run-all:
	uv run after-the-send run-all

test:
	uv run pytest

lint:
	uv run ruff check src tests
