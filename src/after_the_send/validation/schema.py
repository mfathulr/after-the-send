"""Pandera schema and business-rule validation for the Hillstrom dataset."""

from __future__ import annotations

import pandas as pd
import pandera.pandas as pa

VALID_SEGMENTS = ("Mens E-Mail", "Womens E-Mail", "No E-Mail")
VALID_CHANNELS = ("Phone", "Web", "Multichannel")
VALID_ZIP_CODES = ("Urban", "Surburban", "Rural")


def build_hillstrom_schema() -> pa.DataFrameSchema:
    """Create the Pandera DataFrameSchema for the Hillstrom dataset."""
    return pa.DataFrameSchema(
        columns={
            "customer_id": pa.Column(
                int,
                nullable=False,
                unique=True,
                checks=pa.Check.ge(1),
            ),
            "recency": pa.Column(
                int,
                nullable=False,
                checks=pa.Check.in_range(1, 12),
            ),
            "history_segment": pa.Column(str, nullable=False),
            "history": pa.Column(float, nullable=False, checks=pa.Check.ge(0.0)),
            "mens": pa.Column(int, nullable=False, checks=pa.Check.isin([0, 1])),
            "womens": pa.Column(int, nullable=False, checks=pa.Check.isin([0, 1])),
            "zip_code": pa.Column(
                str,
                nullable=False,
                checks=pa.Check.isin(VALID_ZIP_CODES),
            ),
            "newbie": pa.Column(int, nullable=False, checks=pa.Check.isin([0, 1])),
            "channel": pa.Column(
                str,
                nullable=False,
                checks=pa.Check.isin(VALID_CHANNELS),
            ),
            "segment": pa.Column(
                str,
                nullable=False,
                checks=pa.Check.isin(VALID_SEGMENTS),
            ),
            "visit": pa.Column(int, nullable=False, checks=pa.Check.isin([0, 1])),
            "conversion": pa.Column(int, nullable=False, checks=pa.Check.isin([0, 1])),
            "spend": pa.Column(float, nullable=False, checks=pa.Check.ge(0.0)),
        },
        checks=[
            pa.Check(
                lambda df: (df["conversion"] <= df["visit"]).all(),
                name="conversion_not_exceeding_visit",
                error="Conversion cannot occur without a visit (conversion <= visit violated).",
            ),
            pa.Check(
                lambda df: ((df["spend"] > 0) <= (df["conversion"] == 1)).all(),
                name="positive_spend_implies_conversion",
                error="Positive spend requires conversion == 1.",
            ),
        ],
        coerce=True,
    )


def validate_hillstrom_schema(df: pd.DataFrame) -> pd.DataFrame:
    """Validate the Hillstrom DataFrame against schema and business rules."""
    schema = build_hillstrom_schema()
    return schema.validate(df, lazy=True)
