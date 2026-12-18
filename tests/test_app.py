import warnings

import plotly.graph_objects as go
import pytest

warnings.filterwarnings("ignore")

import app


def test_clean_status_handles_not_awarded_and_na():
    assert app.clean_status("NOT AWARDED") == "Fail"
    assert app.clean_status("AWARDED") == "Pass"
    assert app.clean_status("PASSED") == "Pass"
    assert app.clean_status("FAILED") == "Fail"
    assert app.clean_status("NA") == "N/A"
    assert app.clean_status(None) == "-"


def test_escape_and_display_helpers():
    assert app.esc('<script>"x"</script>') == "&lt;script&gt;&quot;x&quot;&lt;/script&gt;"
    assert app.esc(None) == "-"
    assert app.display_value(None) == "-"
    assert app.display_value(float("nan")) == "-"
    assert app.display_value("O+") == "O+"


def test_format_phone_number_handles_missing_and_country_code():
    assert app.format_phone_number(None) == "-"
    assert app.format_phone_number(float("nan")) == "-"
    assert app.format_phone_number("919346450937") == "+919346450937"
    assert app.format_phone_number("9346450937") == "9346450937"


def test_subject_chart_layout_does_not_override_requested_range():
    fig = go.Figure(go.Bar(x=[1], y=["a"]))
    fig = app.fix_subject_chart_layout(fig, x_range=[0, 10.5])
    assert tuple(fig.layout.xaxis.range) == (0, 10.5)
    fig2 = go.Figure(go.Bar(x=[1], y=["a"]))
    fig2 = app.fix_subject_chart_layout(fig2)
    assert fig2.layout.xaxis.range is None


def test_lfs_pointer_detection(tmp_path):
    pointer = tmp_path / "Results.db"
    pointer.write_text("version https://git-lfs.github.com/spec/v1\noid sha256:abc\nsize 10\n")
    regular = tmp_path / "normal.db"
    regular.write_bytes(b"SQLite format 3\x00")
    assert app.is_lfs_pointer_file(str(pointer))
    assert not app.is_lfs_pointer_file(str(regular))
    assert not app.is_lfs_pointer_file(str(tmp_path / "missing"))


def test_database_connection_rejects_missing_and_pointer_files(tmp_path, monkeypatch):
    app.get_database_connection.clear()
    monkeypatch.setattr(app, "DB_PATH", str(tmp_path / "missing.db"))
    with pytest.raises(RuntimeError):
        app.get_database_connection()

    pointer = tmp_path / "pointer.db"
    pointer.write_text("version https://git-lfs.github.com/spec/v1\noid sha256:abc\nsize 10\n")
    monkeypatch.setattr(app, "DB_PATH", str(pointer))
    app.get_database_connection.clear()
    with pytest.raises(RuntimeError):
        app.get_database_connection()
    app.get_database_connection.clear()
