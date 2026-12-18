import sqlite3

import pandas as pd
import pytest

import scrape


@pytest.fixture
def db(tmp_path, monkeypatch):
    db_path = tmp_path / "test.db"
    monkeypatch.setattr(scrape, "DB_NAME", str(db_path))
    scrape.init_db()
    return str(db_path)


def student(ht, sgpa=9.0, credits=3, status="PASS"):
    return pd.DataFrame(
        [
            {
                "HallTicket": ht,
                "Full Name": "Test Student",
                "Branch": "IT",
                "SGPA": sgpa,
                "Credits": credits,
                "Status": status,
            }
        ]
    )


def marks(rows):
    return pd.DataFrame(rows, columns=["Code", "Subject", "G", "GP", "C"])


def fetch_one(db_path, query, params=()):
    with sqlite3.connect(db_path) as conn:
        return conn.execute(query, params).fetchone()


def fetch_all(db_path, query, params=()):
    with sqlite3.connect(db_path) as conn:
        return conn.execute(query, params).fetchall()


def test_parse_div_tables_pads_truncates_and_ignores_missing_headers():
    html = """
    <div class="table">
      <div class="row header"><div class="cell">A</div><div class="cell">B</div></div>
      <div class="row"><div class="cell">1</div></div>
      <div class="row"><div class="cell">2</div><div class="cell">3</div><div class="cell">4</div></div>
    </div>
    <div class="table"><div class="row"><div class="cell">no header</div></div></div>
    """
    tables = scrape.parse_div_tables(html)
    assert len(tables) == 1
    assert list(tables[0].columns) == ["A", "B"]
    assert tables[0].values.tolist() == [["1", ""], ["2", "3"]]


def test_save_is_idempotent_and_preserves_supply_upgrade(db):
    assert scrape.save_to_database(
        student("21VV1A1201"),
        marks(
            [
                {"Code": "S1", "Subject": "Maths", "G": "F", "GP": 0, "C": 3},
                {"Code": "S2", "Subject": "Physics", "G": "A", "GP": 9, "C": 4},
            ]
        ),
        "II-I",
        "REGULAR",
        exam_ref="regular-url",
    )
    assert fetch_one(db, "SELECT sgpa, status, credits FROM semester_results") == (
        pytest.approx(5.14),
        "FAILED",
        7.0,
    )
    assert fetch_one(db, "SELECT count(*) FROM exam_history") == (2,)

    assert scrape.save_to_database(
        student("21VV1A1201", sgpa=0, status="FAIL"),
        marks([{"Code": "S1", "Subject": "Maths", "G": "A", "GP": 9, "C": 3}]),
        "II-I",
        "NA",
        is_supply=True,
        exam_ref="supply-1",
    )
    assert fetch_one(
        db, "SELECT grade, grade_points FROM marks WHERE subject_code='S1'"
    ) == ("A", 9)
    assert fetch_one(db, "SELECT sgpa, status FROM semester_results") == (
        pytest.approx(9.0),
        "PASSED",
    )
    assert fetch_one(db, "SELECT count(*) FROM exam_history") == (3,)

    assert scrape.save_to_database(
        student("21VV1A1201"),
        marks(
            [
                {"Code": "S1", "Subject": "Maths", "G": "F", "GP": 0, "C": 3},
                {"Code": "S2", "Subject": "Physics", "G": "A", "GP": 9, "C": 4},
            ]
        ),
        "II-I",
        "REGULAR",
        exam_ref="regular-url",
    )
    assert fetch_one(
        db, "SELECT grade, grade_points FROM marks WHERE subject_code='S1'"
    ) == ("A", 9)
    assert fetch_one(db, "SELECT count(*) FROM exam_history") == (3,)


def test_save_to_database_rolls_back_history_on_failure(db):
    ok = scrape.save_to_database(
        student("21VV1A1208", 0, 3, "FAIL"),
        marks([{"Code": "S1", "Subject": "Maths", "G": "F", "GP": 0, "C": 3}]),
        "I-I",
        "NA",
        is_supply=True,
        exam_ref="supply-1",
    )
    assert ok is False
    assert fetch_one(db, "SELECT count(*) FROM exam_history") == (0,)


def test_distinct_supply_exams_are_both_logged_and_reruns_dedupe(db):
    scrape.save_to_database(
        student("21VV1A1202"),
        marks([{"Code": "S1", "Subject": "Maths", "G": "F", "GP": 0, "C": 3}]),
        "I-I",
        "REGULAR",
        exam_ref="regular-url",
    )
    supply = marks([{"Code": "S1", "Subject": "Maths", "G": "F", "GP": 0, "C": 3}])
    assert scrape.save_to_database(
        student("21VV1A1202", 0, 3, "FAIL"),
        supply,
        "I-I",
        "NA",
        is_supply=True,
        exam_ref="supply-1",
    )
    assert scrape.save_to_database(
        student("21VV1A1202", 0, 3, "FAIL"),
        supply,
        "I-I",
        "NA",
        is_supply=True,
        exam_ref="supply-2",
    )
    assert fetch_one(
        db, "SELECT count(*) FROM exam_history WHERE exam_type='SUPPLY'"
    ) == (2,)
    assert scrape.save_to_database(
        student("21VV1A1202", 0, 3, "FAIL"),
        supply,
        "I-I",
        "NA",
        is_supply=True,
        exam_ref="supply-1",
    )
    assert fetch_one(
        db, "SELECT count(*) FROM exam_history WHERE exam_type='SUPPLY'"
    ) == (2,)


def test_calculate_overall_cgpa_rules_tracks_and_stale_prune(db):
    scrape.save_to_database(
        student("21VV1A1203"),
        marks([{"Code": "S1", "Subject": "Core", "G": "A", "GP": 9, "C": 160}]),
        "IV-II",
        "REGULAR",
        exam_ref="regular-iv",
    )
    scrape.calculate_overall_cgpa()
    row = fetch_one(
        db,
        "SELECT regular_cgpa, regular_percentage, regular_degree_status, degree_class FROM overall_cgpa",
    )
    assert row[0] == 9.0
    assert row[1] == 82.5
    assert row[2] == "AWARDED"
    assert row[3] == "FIRST CLASS WITH DISTINCTION"

    scrape.save_to_database(
        student("21VV1A1203", 9.0, 160),
        marks([{"Code": "S1", "Subject": "Core", "G": "A", "GP": 9, "C": 160}]),
        "IV-II",
        "NA",
        is_supply=True,
        exam_ref="supply-iv",
    )
    scrape.calculate_overall_cgpa()
    assert fetch_one(db, "SELECT degree_class FROM overall_cgpa") == ("FIRST CLASS",)

    scrape.save_to_database(
        student("21VV1A1204"),
        marks([{"Code": "S1", "Subject": "Core", "G": "A", "GP": 9, "C": 160}]),
        "IV-II",
        "REGULAR",
        exam_ref="regular-iv",
    )
    scrape.save_to_database(
        student("21VV1A1204", 9.0, 160),
        marks([{"Code": "H1", "Subject": "Honors", "G": "A", "GP": 9, "C": 20}]),
        "IV-II",
        "NA",
        append_marks=True,
        subject_type="HONORS",
        exam_ref="honors-iv",
    )
    scrape.calculate_overall_cgpa()
    hon = fetch_one(
        db,
        "SELECT honors_credits_secured, honors_cgpa, honors_degree_status FROM overall_cgpa WHERE hall_ticket='21VV1A1204'",
    )
    assert hon == (20.0, 9.0, "AWARDED")

    scrape.save_to_database(
        student("22VV5A1205"),
        marks([{"Code": "S1", "Subject": "Core", "G": "A+", "GP": 10, "C": 121}]),
        "IV-II",
        "LATERAL",
        exam_ref="regular-lateral",
    )
    scrape.calculate_overall_cgpa()
    assert fetch_one(
        db,
        "SELECT regular_degree_status, degree_class FROM overall_cgpa WHERE hall_ticket='22VV5A1205'",
    ) == ("AWARDED", "FIRST CLASS WITH DISTINCTION")

    with sqlite3.connect(db) as conn:
        conn.execute(
            "UPDATE students SET status='DETAINED' WHERE hall_ticket='22VV5A1205'"
        )
    scrape.calculate_overall_cgpa()
    assert fetch_one(
        db, "SELECT count(*) FROM overall_cgpa WHERE hall_ticket='22VV5A1205'"
    ) == (0,)


def test_fill_lateral_gaps_uses_nulls(db):
    with sqlite3.connect(db) as conn:
        conn.execute(
            "INSERT INTO students (hall_ticket, student_type, status) VALUES ('22VV5A1201','LATERAL','ACTIVE')"
        )
        conn.execute(
            "INSERT INTO students (hall_ticket, student_type, status) VALUES ('21VV1A1201','REGULAR','ACTIVE')"
        )
    scrape.fill_lateral_gaps()
    rows = fetch_all(
        db,
        "SELECT hall_ticket, semester, credits, sgpa, status FROM semester_results ORDER BY hall_ticket, semester",
    )
    assert rows == [
        ("22VV5A1201", "I-I", None, None, "NA"),
        ("22VV5A1201", "I-II", None, None, "NA"),
    ]


def test_detained_check_skips_failed_fetches_and_preserves_type(db):
    with sqlite3.connect(db) as conn:
        conn.execute(
            "INSERT INTO students (hall_ticket, student_type, status) VALUES ('22VV5A1202','LATERAL','ACTIVE')"
        )
        conn.execute(
            "INSERT INTO students (hall_ticket, student_type, status) VALUES ('21VV1A1209','REGULAR','ACTIVE')"
        )
    rolls = [
        ("21VV1A1201", "REGULAR"),
        ("22VV5A1202", "LATERAL"),
        ("21VV1A1209", "REGULAR"),
    ]
    scrape.check_detained_students(rolls, failed_rolls={"21VV1A1209"})
    assert fetch_one(
        db,
        "SELECT status, student_type, full_name FROM students WHERE hall_ticket='21VV1A1201'",
    ) == ("DETAINED", "REGULAR", None)
    assert fetch_one(
        db, "SELECT status, student_type FROM students WHERE hall_ticket='22VV5A1202'"
    ) == ("DETAINED", "LATERAL")
    assert fetch_one(
        db, "SELECT status FROM students WHERE hall_ticket='21VV1A1209'"
    ) == ("ACTIVE",)
    assert fetch_one(
        db, "SELECT count(*) FROM students WHERE hall_ticket='21VV1A1209'"
    ) == (1,)


def test_normalize_database_uses_nulls_and_infers_student_type(db):
    with sqlite3.connect(db) as conn:
        conn.execute("""
            INSERT INTO students (hall_ticket, full_name, branch, student_type, status, blood_group, dob, phone, address)
            VALUES ('21VV1A1210', '?', '-', 'NA', 'ACTIVE', '', 'NA', '?', 'Some Address')
        """)
        conn.execute("""
            INSERT INTO students (hall_ticket, full_name, branch, student_type, status, blood_group, dob, phone, address)
            VALUES ('21VV1A1211', 'NA', 'NA', 'NA', 'DETAINED', 'NA', 'NA', 'NA', 'NA')
        """)
    scrape.normalize_database()
    row = fetch_one(
        db,
        "SELECT full_name, branch, student_type, blood_group, dob, phone, address FROM students WHERE hall_ticket='21VV1A1210'",
    )
    assert row == (None, None, "REGULAR", None, None, None, "Some Address")
    row = fetch_one(
        db,
        "SELECT full_name, branch, student_type, address FROM students WHERE hall_ticket='21VV1A1211'",
    )
    assert row == (None, None, "REGULAR", None)


def test_migrate_legacy_exam_history_and_sentinels(tmp_path):
    legacy = tmp_path / "legacy.db"
    conn = sqlite3.connect(legacy)
    conn.execute("""CREATE TABLE students (hall_ticket TEXT PRIMARY KEY, full_name TEXT, branch TEXT,
        student_type TEXT, degree_type TEXT, status TEXT, blood_group TEXT, dob TEXT, phone TEXT, address TEXT, photo BLOB)""")
    conn.execute("""CREATE TABLE semester_results (id INTEGER PRIMARY KEY AUTOINCREMENT, hall_ticket TEXT, semester TEXT,
        credits REAL, sgpa REAL, status TEXT, honors_sgpa REAL, minors_sgpa REAL)""")
    conn.execute("""CREATE TABLE marks (id INTEGER PRIMARY KEY AUTOINCREMENT, result_id INTEGER, subject_code TEXT,
        subject_name TEXT, credits REAL, grade_points INTEGER, grade TEXT, subject_type TEXT)""")
    conn.execute("""CREATE TABLE exam_history (id INTEGER PRIMARY KEY AUTOINCREMENT, hall_ticket TEXT, semester TEXT,
        exam_type TEXT, subject_code TEXT, subject_name TEXT, grade TEXT, grade_points INTEGER, credits REAL, subject_type TEXT)""")
    conn.execute(
        "INSERT INTO students (hall_ticket, full_name, branch, student_type, status, phone) VALUES ('21VV1A1201','Test','IT','REGULAR','ACTIVE','?')"
    )
    conn.execute(
        "INSERT INTO students (hall_ticket, student_type, status) VALUES ('22VV5A1202','NA','DETAINED')"
    )
    conn.execute(
        "INSERT INTO semester_results (hall_ticket, semester, credits, sgpa, status) VALUES ('22VV5A1202','I-I',0,'NA','NA')"
    )
    conn.execute(
        "INSERT INTO exam_history (hall_ticket, semester, exam_type, subject_code, subject_name, grade, grade_points, credits, subject_type) VALUES ('21VV1A1201','I-I','REGULAR','S1','Maths','A',9,3,'REGULAR')"
    )
    conn.execute(
        "INSERT INTO exam_history (hall_ticket, semester, exam_type, subject_code, subject_name, grade, grade_points, credits, subject_type) VALUES ('21VV1A1201','I-I','REGULAR','S1','Maths','F',0,3,'REGULAR')"
    )
    scrape.migrate_database(conn)
    conn.commit()
    cols = {row[1] for row in conn.execute("PRAGMA table_info(exam_history)")}
    assert "exam_ref" in cols
    refs = [
        row[0] for row in conn.execute("SELECT exam_ref FROM exam_history ORDER BY id")
    ]
    assert len(refs) == 2 and all(refs) and refs[0] != refs[1]
    assert conn.execute(
        "SELECT phone FROM students WHERE hall_ticket='21VV1A1201'"
    ).fetchone() == (None,)
    assert conn.execute(
        "SELECT student_type FROM students WHERE hall_ticket='22VV5A1202'"
    ).fetchone() == ("LATERAL",)
    assert conn.execute("SELECT sgpa FROM semester_results").fetchone() == (None,)
    index_names = [row[1] for row in conn.execute("PRAGMA index_list(exam_history)")]
    assert "idx_exam_history_attempt" in index_names
    conn.close()


def test_merge_extraction_data_cleans_missing_values(db, tmp_path, monkeypatch):
    with sqlite3.connect(db) as conn:
        conn.execute(
            "INSERT INTO students (hall_ticket, student_type, status) VALUES ('21VV1A1201','REGULAR','ACTIVE')"
        )
        conn.execute(
            "INSERT INTO students (hall_ticket, student_type, status) VALUES ('21VV1A1202','REGULAR','ACTIVE')"
        )
    csv_path = tmp_path / "Results.csv"
    csv_path.write_text(
        "Roll No,Name,Course,Blood Group,DOB,Phone,Address\n"
        "21VV1A1201,A,IT,O+,28-01-2003,+919346450937,Addr\n"
        "21VV1A1202,B,IT,-,-,-,-\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(scrape, "CSV_PATH", str(csv_path))
    monkeypatch.setattr(scrape, "PHOTOS_DIR", str(tmp_path / "missing_photos"))
    scrape.merge_extraction_data()
    assert fetch_one(
        db,
        "SELECT blood_group, dob, phone, address FROM students WHERE hall_ticket='21VV1A1201'",
    ) == ("O+", "28-01-2003", "+919346450937", "Addr")
    assert fetch_one(
        db,
        "SELECT blood_group, dob, phone, address FROM students WHERE hall_ticket='21VV1A1202'",
    ) == (None, None, None, None)


class _FakeLocator:
    def __init__(self, page):
        self.page = page
        self.script = None
        self.arg = None

    def evaluate(self, script, arg):
        self.script = script
        self.arg = arg

    def click(self, timeout=None):
        self.page.clicked = True


class _FakeResponseContext:
    def __init__(self, response):
        self.value = response

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class _FakeResponse:
    def __init__(self, status=200, text=""):
        self.status = status
        self._text = text

    def text(self):
        return self._text


class _FakePage:
    def __init__(self, failures_before_success, html):
        self.failures_before_success = failures_before_success
        self.goto_attempts = 0
        self.html = html
        self.clicked = False
        self.locator_obj = _FakeLocator(self)

    def goto(self, *args, **kwargs):
        self.goto_attempts += 1
        if self.goto_attempts <= self.failures_before_success:
            raise RuntimeError("network failure")

    def locator(self, selector):
        return self.locator_obj

    def expect_response(self, predicate, timeout=None):
        return _FakeResponseContext(_FakeResponse(200, self.html))


def test_fetch_result_retries_then_succeeds_with_parameterized_roll(monkeypatch):
    monkeypatch.setattr(scrape, "REQUEST_DELAY_SECONDS", 0)
    monkeypatch.setattr(scrape, "RETRY_BACKOFF_SECONDS", 0)
    monkeypatch.setattr(scrape.time, "sleep", lambda *_: None)
    html = '<div class="table"><div class="row header"><div class="cell">HallTicket</div></div><div class="row"><div class="cell">X</div></div></div>'
    page = _FakePage(failures_before_success=2, html=html)
    tables = scrape.fetch_result(
        page, "https://example.test/result", "21VV1A1201", max_retries=3
    )
    assert page.goto_attempts == 3
    assert len(tables) == 1
    assert page.locator_obj.arg == "21VV1A1201"
    assert "21VV1A1201" not in page.locator_obj.script


def test_fetch_result_raises_after_exhausting_retries(monkeypatch):
    monkeypatch.setattr(scrape, "REQUEST_DELAY_SECONDS", 0)
    monkeypatch.setattr(scrape, "RETRY_BACKOFF_SECONDS", 0)
    monkeypatch.setattr(scrape.time, "sleep", lambda *_: None)
    page = _FakePage(failures_before_success=5, html="")
    with pytest.raises(scrape.FetchError):
        scrape.fetch_result(
            page, "https://example.test/result", "21VV1A1201", max_retries=2
        )
    assert page.goto_attempts == 2
