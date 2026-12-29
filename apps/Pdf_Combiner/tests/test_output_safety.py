from pathlib import Path
from zipfile import ZipFile

import pymupdf
import pytest

from pdf_combiner.services import pdf_ops as ops


@pytest.fixture
def source(tmp_path):
    path = tmp_path / "notes.pdf"
    with pymupdf.open() as doc:
        doc.new_page().insert_text((32, 32), "sample")
        doc.save(path)
    return path


@pytest.mark.parametrize("prefix", ["../other", r"..\other", "/absolute", "C:relative"])
def test_merge_rejects_paths(source, tmp_path, prefix):
    with pytest.raises(ops.PdfOperationError, match="prefix"):
        ops.merge_pdfs([source], tmp_path, prefix)


@pytest.mark.parametrize("value", ["0", "1-999999999", "1,4", "0-2"])
def test_range_bounds_checked_before_expansion(value):
    with pytest.raises(ops.PdfOperationError):
        ops.parse_page_ranges(value, max_page=3)


def test_repeated_outputs_preserve_input_and_prior_results(source, tmp_path):
    previous = tmp_path / "notes_rotated.pdf"
    previous.write_bytes(b"keep me")
    result = Path(ops.rotate_pdf(source, tmp_path, 90))
    assert previous.read_bytes() == b"keep me"
    with pymupdf.open(result) as doc:
        assert doc[0].rotation == 90
    first = Path(ops.split_pdf(source, tmp_path))
    second = Path(ops.split_pdf(source, tmp_path))
    assert first != second
    assert (first / "page_1.pdf").is_file()
    extracted = Path(ops.extract_pages(source, [1], tmp_path))
    assert Path(ops.extract_pages(extracted, [1], tmp_path)) != extracted
    compressed, _ = ops.compress_pdf(source, tmp_path)
    assert ops.get_pdf_page_count(compressed) == 1
    assert "sample" in Path(ops.convert_pdf(source, tmp_path, "text")).read_text()


def test_failed_write_removes_only_new_output(source, tmp_path, monkeypatch):
    previous = tmp_path / "notes_rotated.pdf"
    previous.write_bytes(b"keep me")

    def fail_save(self, path):
        path.write_bytes(b"incomplete")
        raise OSError("write failed")

    monkeypatch.setattr(pymupdf.Document, "save", fail_save)
    with pytest.raises(ops.PdfOperationError, match="write failed"):
        ops.rotate_pdf(source, tmp_path, 90)
    assert previous.read_bytes() == b"keep me"
    assert set(tmp_path.iterdir()) == {previous, source}


def test_excel_keeps_untrusted_cell_text_literal(source, tmp_path, monkeypatch):
    table = ops.pd.DataFrame({"=1+1": ["=2+2", "https://example.org"]})
    monkeypatch.setattr(ops.tabula, "read_pdf", lambda *args, **kwargs: [table])
    with ZipFile(ops.convert_pdf(source, tmp_path, "excel")) as workbook:
        sheet = workbook.read("xl/worksheets/sheet1.xml")
        assert b"<f>" not in sheet
        assert b"<hyperlink" not in sheet
        assert b"=2+2" in workbook.read("xl/sharedStrings.xml")
