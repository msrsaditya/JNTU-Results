import pandas as pd

from analytics import compute_sgpa_trend, compute_subject_statistics, is_pure_subject


def test_is_pure_subject_filters_labs_and_projects():
    assert is_pure_subject("Mathematics-I")
    assert not is_pure_subject("Data Structures Lab")
    assert not is_pure_subject("Major Project")
    assert not is_pure_subject(None)


def test_subject_statistics_use_best_attempt_per_student():
    df = pd.DataFrame(
        [
            {
                "hall_ticket": "A",
                "subject_name": "Maths",
                "subject_type": "REGULAR",
                "grade": "F",
                "grade_points": 0,
            },
            {
                "hall_ticket": "A",
                "subject_name": "Maths",
                "subject_type": "REGULAR",
                "grade": "F",
                "grade_points": 0,
            },
            {
                "hall_ticket": "A",
                "subject_name": "Maths",
                "subject_type": "REGULAR",
                "grade": "A+",
                "grade_points": 10,
            },
            {
                "hall_ticket": "B",
                "subject_name": "Maths",
                "subject_type": "REGULAR",
                "grade": "F",
                "grade_points": 0,
            },
            {
                "hall_ticket": "A",
                "subject_name": "Maths Lab",
                "subject_type": "REGULAR",
                "grade": "A",
                "grade_points": 9,
            },
            {
                "hall_ticket": "B",
                "subject_name": "Maths",
                "subject_type": "REGULAR",
                "grade": "CMP",
                "grade_points": "-",
            },
        ]
    )
    stats = compute_subject_statistics(df)
    assert len(stats) == 1
    row = stats.iloc[0]
    assert row["Subject"] == "Maths"
    assert int(row["Students"]) == 2
    assert int(row["Failures"]) == 1
    assert row["Fail Rate"] == 50.0
    assert row["Avg CGPA"] == 5.0
    assert row["Max CGPA"] == 10.0


def test_subject_statistics_empty_input():
    stats = compute_subject_statistics(pd.DataFrame())
    assert stats.empty
    assert list(stats.columns) == [
        "Subject",
        "Type",
        "Avg CGPA",
        "Max CGPA",
        "Students",
        "Failures",
        "Fail Rate",
    ]


def test_compute_sgpa_trend_ignores_zero_and_na_semesters():
    assert compute_sgpa_trend([0, 8.0, 9.5, 0]) == 1.5
    assert compute_sgpa_trend([float("nan"), 7.0]) == 0.0
    assert compute_sgpa_trend([9.0]) == 0.0
    assert compute_sgpa_trend([9.5, 8.0]) == -1.5
