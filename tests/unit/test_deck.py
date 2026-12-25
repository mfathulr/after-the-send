"""Unit tests for the reproducible executive PPTX deck generator."""

from pathlib import Path

from pptx import Presentation

from after_the_send.reporting import generate_executive_deck


def test_generate_executive_deck_creates_10_slides_without_em_dash(tmp_path: Path) -> None:
    out_pptx = tmp_path / "test_deck.pptx"
    generated = generate_executive_deck(output_path=out_pptx)
    assert generated.is_file()

    prs = Presentation(str(generated))
    assert len(prs.slides) == 10

    em_dash = "\u2014"
    for slide in prs.slides:
        for shape in slide.shapes:
            if shape.has_text_frame:
                assert em_dash not in shape.text_frame.text
            if shape.has_table:
                for row in shape.table.rows:
                    for cell in row.cells:
                        assert em_dash not in cell.text
