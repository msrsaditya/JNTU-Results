import pandas as pd

FAIL_GRADE_TOKENS = {"F", "AB", "ABSENT", "FAIL"}
MIN_STUDENTS_FOR_SUBJECT_STATS = 5
EXCLUDED_SUBJECT_TERMS = (
    'LAB', 'LABORATORY', 'PROJECT', 'INTERNSHIP', 'SEMINAR',
    'WORKSHOP', 'MINI', 'TERM PAPER', 'COMPREHENSIVE',
)


def is_pure_subject(subject_name):
    if not subject_name:
        return False
    u_name = str(subject_name).upper()
    return not any(term in u_name for term in EXCLUDED_SUBJECT_TERMS)


def compute_subject_statistics(exam_history_df):
    """Compute subject statistics using each student's best attempt per subject.

    Using distinct students (rather than raw attempts) prevents repeated supplementary
    attempts from biasing failure rates.
    """
    columns = ['Subject', 'Type', 'Avg CGPA', 'Max CGPA', 'Students', 'Failures', 'Fail Rate']
    if exam_history_df is None or exam_history_df.empty:
        return pd.DataFrame(columns=columns)

    filtered = exam_history_df.copy()
    filtered = filtered[filtered['subject_name'].apply(is_pure_subject)]
    if filtered.empty:
        return pd.DataFrame(columns=columns)

    filtered['grade_text'] = filtered['grade'].fillna('').astype(str).str.strip().str.upper()
    filtered = filtered[filtered['grade_text'] != 'CMP']
    if filtered.empty:
        return pd.DataFrame(columns=columns)

    filtered['grade_points'] = pd.to_numeric(filtered['grade_points'], errors='coerce')
    filtered['failed'] = (
        filtered['grade_text'].isin(FAIL_GRADE_TOKENS)
        | (filtered['grade_points'].notna() & (filtered['grade_points'] <= 0))
    )

    # Best attempt per distinct student/subject/type (0 remains a failure when never cleared).
    sorted_df = filtered.sort_values(
        ['hall_ticket', 'subject_name', 'subject_type', 'grade_points'],
        ascending=[True, True, True, False],
        na_position='last',
    )
    best = sorted_df.drop_duplicates(subset=['hall_ticket', 'subject_name', 'subject_type'], keep='first')

    stats = best.groupby(['subject_name', 'subject_type'], dropna=False).agg(
        Avg_CGPA=('grade_points', 'mean'),
        Max_CGPA=('grade_points', 'max'),
        Students=('hall_ticket', 'nunique'),
        Failures=('failed', 'sum'),
    ).reset_index()
    stats['Fail Rate'] = (stats['Failures'] / stats['Students'] * 100).fillna(0)
    stats = stats.rename(columns={
        'subject_name': 'Subject',
        'subject_type': 'Type',
        'Avg_CGPA': 'Avg CGPA',
        'Max_CGPA': 'Max CGPA',
    })
    return stats[columns]


def compute_sgpa_trend(sgpa_values):
    """Trend = last valid SGPA minus first valid SGPA (ignoring 0/NA gap semesters)."""
    if sgpa_values is None:
        return 0.0
    series = pd.to_numeric(pd.Series(sgpa_values), errors='coerce')
    valid = [float(v) for v in series if pd.notna(v) and 0 < float(v) <= 10]
    if len(valid) < 2:
        return 0.0
    return round(valid[-1] - valid[0], 2)
