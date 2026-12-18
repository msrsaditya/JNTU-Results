from extract import (
    choose_best_image,
    format_date_string,
    parse_student_record,
    sanitize_address_text,
)

SAMPLE_TEXT = """JNTU-GV COLLEGE OF ENGINEERING
VIZIANAGARAM (AUTONOMOUS)
AP, INDIA. Phone: 01234-999999
ALICE EXAMPLE
Course: B.Tech (IT)
Roll No: 21VV1A1201
Blood Group: O+
DOB: 1/28/2003
PRINCIPAL
Valid up to August 2025
4-77 SANTHOSHIMATHA
STREET, TEKKALI, SRIKAKULAM
Ph.No.: 9 346450937
"""


def test_parse_student_record_generic_phone():
    record = parse_student_record(SAMPLE_TEXT)
    assert record == {
        "Roll No": "21VV1A1201",
        "Name": "ALICE EXAMPLE",
        "Course": "B.Tech (IT)",
        "Blood Group": "O+",
        "DOB": "28-01-2003",
        "Phone": "9346450937",
        "Address": "4-77 SANTHOSHIMATHA STREET, TEKKALI, SRIKAKULAM",
    }


def test_parse_student_record_missing_roll_returns_none():
    assert parse_student_record("Course: B.Tech (IT)\nName without roll") is None
    assert parse_student_record("") is None


def test_parse_student_record_missing_fields_use_dash():
    text = "Course: B.Tech (IT)\nRoll No: 21VV1A1202\nDOB: 13/40/2003\nPh.No.: 123"
    record = parse_student_record(text)
    assert record["Roll No"] == "21VV1A1202"
    assert record["Blood Group"] == "-"
    assert record["DOB"] == "-"
    assert record["Phone"] == "-"
    assert record["Address"] == "-"


def test_sanitize_address_and_dates():
    assert sanitize_address_text("Valid up to August 2025\n1 MAIN ROAD PRINCIPAL") == "1 MAIN ROAD"
    assert sanitize_address_text("") == "-"
    assert format_date_string("1/28/2003") == "28-01-2003"
    assert format_date_string("not-a-date") == "-"
    assert format_date_string("") == "-"


def test_choose_best_image_rejects_logos_and_picks_portrait():
    images = [
        {"width": 200, "height": 200, "ext": "p", "image": b"logo", "area": 40000},
        {"width": 40, "height": 40, "ext": "p", "image": b"tiny", "area": 1600},
        {"width": 120, "height": 140, "ext": "jpeg", "image": b"photo", "area": 16800},
        {"width": 100, "height": 100, "ext": "jpeg", "image": b"square", "area": 10000},
    ]
    # 200x200 square is valid but larger; use a clearly wide banner to test rejection.
    images[0] = {"width": 400, "height": 100, "ext": "p", "image": b"banner", "area": 40000}
    best = choose_best_image(images)
    assert best["image"] == b"photo"
    assert choose_best_image([]) is None
