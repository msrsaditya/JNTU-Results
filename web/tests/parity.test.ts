import { afterAll, describe, expect, it } from "vitest";
import { resetDbConnection } from "@/lib/db";
import { formatDecimal } from "@/lib/format";
import {
  qualifiesAsConsistentPerformer,
  sortConsistentPerformers,
  sortEasySubjects,
} from "@/lib/analytics";
import {
  getActiveStudentsLite,
  getCohortsData,
  getOverviewData,
  getSemestersData,
  getStudentPageData,
  getSubjectsData,
  getToppersData,
} from "@/lib/queries";

afterAll(() => {
  resetDbConnection();
});

describe("parity with the Streamlit dashboard on the real Results.db", () => {
  it("matches overview metrics and distributions", () => {
    const overview = getOverviewData();
    expect(overview.totalStudents).toBe(71);
    expect(overview.honorsCount).toBe(20);
    expect(overview.minorsCount).toBe(5);
    expect(overview.highestCgpa).toBe(9);
    expect(overview.averageCgpa).toBeCloseTo(7.9730985915, 8);
    expect(overview.medianCgpa).toBe(7.99);
    expect(overview.degreeDistribution).toEqual([
      { name: "FIRST CLASS WITH DISTINCTION", value: 46 },
      { name: "FIRST CLASS", value: 24 },
      { name: "SECOND CLASS", value: 1 },
    ]);
    expect(overview.gradeDistribution).toEqual([
      { name: "A", value: 1103 },
      { name: "A+", value: 673 },
      { name: "B", value: 955 },
      { name: "C", value: 875 },
      { name: "D", value: 421 },
      { name: "E", value: 176 },
    ]);
  });

  it("matches toppers, semester toppers, and consistent performers", () => {
    const data = getToppersData();
    expect(data.topperRows[0]).toMatchObject({
      hallTicket: "22VV5A1267",
      fullName: "GOPISETTY ESWARAMMA",
      regularCgpa: 9,
    });
    expect(data.semesterToppers).toHaveLength(8);
    expect(
      data.semesterToppers.find((row) => row.semester === "III-II"),
    ).toMatchObject({
      hallTicket: "21VV1A1220",
      name: "DOKALA JAYA DEEPIKA (+1)",
      sgpa: 8.74,
    });
    expect(
      data.semesterToppers.find((row) => row.semester === "IV-II"),
    ).toMatchObject({
      hallTicket: "21VV1A1201",
      name: "AARI ESWAR (+61)",
      sgpa: 10,
    });
    expect(data.consistentPerformers).toHaveLength(10);
    expect(data.consistentPerformers[0]).toMatchObject({
      hallTicket: "21VV1A1203",
      fullName: "ANDROTHU HARSHA VIVEK GANGADHAR",
      batchRank: 47,
    });
    expect(data.consistentPerformers[0].meanSgpa).toBeCloseTo(7.865, 6);
    expect(data.consistentPerformers[0].stdDev).toBeCloseTo(0.5335059245, 6);
    expect(data.consistentPerformers[7].hallTicket).toBe("21VV1A1253");
    expect(data.consistentPerformers[7].meanSgpa).toBeCloseTo(8.775, 10);
    expect(formatDecimal(data.consistentPerformers[7].meanSgpa)).toBe("8.78");
    expect(data.consistentPerformers[9].hallTicket).toBe("21VV1A1232");
    expect(data.topperRows).toHaveLength(71);
    expect(
      data.topperRows.find((row) => row.hallTicket === "21VV1A1253")
        ?.medianSgpa,
    ).toBe(8.75);
    expect(
      data.topperRows.find((row) => row.hallTicket === "22VV5A1267")
        ?.medianSgpa,
    ).toBe(8.74);
    expect(data.consistentPerformerCandidates).toHaveLength(71);
    expect(
      data.consistentPerformerCandidates.filter((row) =>
        qualifiesAsConsistentPerformer(row, "average"),
      ),
    ).toHaveLength(54);
    expect(
      data.consistentPerformerCandidates.filter((row) =>
        qualifiesAsConsistentPerformer(row, "median"),
      ),
    ).toHaveLength(53);
    const medianTop = sortConsistentPerformers(
      data.consistentPerformerCandidates.filter((row) =>
        qualifiesAsConsistentPerformer(row, "median"),
      ),
      "median",
    );
    expect(medianTop).toHaveLength(53);
    expect(medianTop.slice(0, 10).map((row) => row.hallTicket)).toEqual([
      "21VV1A1203",
      "21VV1A1223",
      "21VV1A1225",
      "21VV1A1244",
      "21VV1A1255",
      "21VV1A1214",
      "21VV1A1251",
      "21VV1A1253",
      "21VV1A1220",
      "21VV1A1232",
    ]);
  });

  it("matches semester aggregates, grade counts, and averages", () => {
    const data = getSemestersData();
    expect(data.semesters).toEqual([
      "I-I",
      "I-II",
      "II-I",
      "II-II",
      "III-I",
      "III-II",
      "IV-I",
      "IV-II",
    ]);
    expect(data.rowsBySemesterForClient["I-I"]).toHaveLength(71);
    expect(data.rowsBySemesterForClient["IV-II"][0].sgpa).toBe(10);
    expect(data.boxValues["I-I"].filter((value) => value === 0)).toHaveLength(
      8,
    );
    expect(data.averages).toHaveLength(8);
    expect(data.averages[0].semester).toBe("I-I");
    expect(data.averages[0].count).toBe(63);
    expect(data.averages[0].mean).toBeCloseTo(7.4384126984, 8);
    expect(data.averages[7].mean).toBeCloseTo(9.8732394366, 8);
    expect(data.averages[7].median).toBe(10);
    const gradeA = data.gradeSeries.find((series) => series.grade === "A");
    expect(gradeA?.data).toHaveLength(8);
    expect(gradeA?.data.reduce((sum, value) => sum + value, 0)).toBe(1103);
  });

  it("matches subject analytics for the failure-score ranking", () => {
    const data = getSubjectsData();
    expect(data.validCount).toBe(43);
    expect(data.hard).toHaveLength(43);
    expect(data.easy).toHaveLength(43);

    expect(data.hard.slice(0, 10).map((row) => row.subject)).toEqual([
      "Calculus and Differential Equations",
      "Applied Chemistry",
      "Discrete Mathematical Structures",
      "Probability and Statistics",
      "Principles of Programming Languages",
      "Python Programming",
      "Problem solving & Programming using C",
      "Computer Organization & Architecture",
      "Applied Physics",
      "Data Structures",
    ]);
    expect(data.hard[0]).toMatchObject({
      subject: "Calculus and Differential Equations",
      type: "REGULAR",
      students: 63,
      failedStudents: 9,
      failedAttempts: 13,
      repeatFailedStudents: 3,
      failedAttemptsAfterPass: 0,
      maxFailedAttempts: 3,
      neverCleared: 0,
    });
    expect(data.hard[0].failedShare).toBeCloseTo((9 / 63) * 100, 8);
    expect(data.hard[0].failureScore).toBeCloseTo(18 / 63, 10);
    expect(data.hard[0].avgCgpa).toBeCloseTo(6.7619047619, 8);
    expect(data.hard[0].medianCgpa).toBe(7);
    expect(data.hard[1]).toMatchObject({
      subject: "Applied Chemistry",
      students: 63,
      failedStudents: 5,
      failedAttempts: 7,
      failureScore: 10 / 63,
    });
    expect(data.hard[2]).toMatchObject({
      subject: "Discrete Mathematical Structures",
      students: 71,
      failedStudents: 1,
      failedAttempts: 4,
      repeatFailedStudents: 1,
      maxFailedAttempts: 4,
      failureScore: 10 / 71,
    });
    expect(data.hard[3].failureScore).toBeCloseTo(
      data.hard[4].failureScore,
      12,
    );
    expect(data.hard[3]).toMatchObject({
      subject: "Probability and Statistics",
      failedStudents: 6,
      failureScore: 6 / 71,
    });
    expect(data.hard[4]).toMatchObject({
      subject: "Principles of Programming Languages",
      failedStudents: 4,
      failureScore: 6 / 71,
    });
    expect(data.hard.every((row) => row.failedAttemptsAfterPass === 0)).toBe(
      true,
    );

    expect(data.easy[0]).toMatchObject({
      subject: "Web Designing",
      type: "REGULAR",
      students: 71,
      failedStudents: 0,
      failureScore: 0,
    });
    expect(data.easy[0].avgCgpa).toBeCloseTo(9.1971830986, 8);
    expect(data.easy[0].medianCgpa).toBe(9);
    expect(data.easy.slice(0, 10).map((row) => row.subject)).toEqual([
      "Web Designing",
      "Employability Skills",
      "Communicative English",
      "Linear Algebra and Numerical Methods",
      "Managerial Economics and Financial Analysis",
      "Design and Analysis of Algorithms",
      "Data Analytics",
      "Internet Technologies",
      "Operating Systems",
      "Management and Organization Behavior",
    ]);
    expect(
      sortEasySubjects(data.easy, "median")
        .slice(0, 10)
        .map((row) => row.subject),
    ).toEqual(data.easy.slice(0, 10).map((row) => row.subject));
  });

  it("matches cohorts, honors, and minors metrics", () => {
    const data = getCohortsData();
    expect(data.cohorts.map((row) => row.cohort)).toEqual([
      "LATERAL",
      "REGULAR",
    ]);
    expect(data.cohorts[0]).toMatchObject({ cohort: "LATERAL", count: 8 });
    expect(data.cohorts[1]).toMatchObject({ cohort: "REGULAR", count: 63 });
    expect(data.cohorts[1].meanCgpa).toBeCloseTo(7.9696825397, 8);
    expect(data.cohorts[1].medianCgpa).toBeCloseTo(7.99, 8);
    expect(data.cohorts[1].stdDev).toBeCloseTo(0.4711926127, 8);
    expect(data.cohorts[0].medianCgpa).toBeCloseTo(7.915, 10);
    expect(data.cohorts[1].cohort).toBe("REGULAR");
    expect(data.cohorts[1].meanCgpa).toBeCloseTo(7.9696825397, 8);
    expect(data.cohorts[1].medianCgpa).toBe(7.99);
    expect(data.honorsCount).toBe(20);
    expect(data.honorsAvgCgpa).toBeCloseTo(7.62, 8);
    expect(data.honorsMedianCgpa).toBe(7.6);
    expect(data.minorsCount).toBe(5);
    expect(data.minorsAvgCgpa).toBeCloseTo(6.5, 8);
    expect(data.minorsMedianCgpa).toBe(6.25);
    expect(data.honorsPoints).toHaveLength(20);
    expect(data.minorsPoints).toHaveLength(5);
    expect(data.honorsVsRegular[0].group).toBe("Honors Students");
    expect(data.honorsVsRegular[0].avgRegularCgpa).toBeCloseTo(8.4905, 10);
    expect(data.honorsVsRegular[0].medianRegularCgpa).toBe(8.48);
    expect(data.honorsVsRegular[1].group).toBe("Regular Only");
    expect(data.honorsVsRegular[1].avgRegularCgpa).toBeCloseTo(7.7701960784, 8);
    expect(data.honorsVsRegular[1].medianRegularCgpa).toBe(7.82);
  });

  it("excludes detained students from all active records", () => {
    const students = getActiveStudentsLite();
    expect(students).toHaveLength(71);
    expect(students.some((row) => row.hallTicket === "21VV1A1211")).toBe(false);
  });

  it("matches individual student pages including lateral gaps, backlogs, and photos", () => {
    const honorsStudent = getStudentPageData("21VV1A1201");
    expect(honorsStudent).not.toBeNull();
    expect(honorsStudent?.student).toMatchObject({
      fullName: "AARI ESWAR",
      phone: "+919346450937",
      hasPhoto: true,
    });
    expect(honorsStudent?.cgpa?.regularCgpa).toBe(8.32);
    expect(honorsStudent?.cgpa?.honorsCgpa).toBe(7);
    expect(honorsStudent?.semesters).toHaveLength(8);
    expect(honorsStudent?.semesters[0]).toMatchObject({
      semester: "I-I",
      sgpa: 8.46,
      credits: 19.5,
    });
    expect(honorsStudent?.semesters[0].honorsSgpa).toBe(0);
    expect(
      honorsStudent?.marksBySemester["II-I"].some(
        (mark) => mark.grade === "CMP",
      ),
    ).toBe(false);
    expect(honorsStudent?.backlogs.totalFailedAttempts).toBe(0);
    expect(honorsStudent?.rank).toBeGreaterThan(0);
    expect(honorsStudent?.totalRanked).toBe(71);
    expect(honorsStudent?.semesters.map((row) => row.sgpa)).toEqual([
      8.46, 8.77, 7.98, 8.4, 8.4, 7.84, 7.57, 10,
    ]);

    const backlogStudent = getStudentPageData("21VV1A1204");
    expect(backlogStudent?.backlogs.totalFailedAttempts).toBe(8);
    expect(backlogStudent?.backlogs.activeBacklogs).toBe(0);
    expect(
      backlogStudent?.backlogs.rows.every((row) => row.active === false),
    ).toBe(true);
    expect(
      backlogStudent?.backlogs.rows.every((row) => row.grade === "F"),
    ).toBe(true);
    expect(backlogStudent?.semesters.map((row) => row.sgpa)).toEqual([
      7.15, 6.15, 6.84, 7.81, 8.23, 7.84, 8.22, 10,
    ]);

    const lateralHonors = getStudentPageData("22VV5A1267");
    expect(lateralHonors?.student.studentType).toBe("LATERAL");
    expect(lateralHonors?.student.degreeType).toBe("HONORS");
    expect(
      lateralHonors?.semesters.slice(0, 2).map((row) => row.status),
    ).toEqual(["NA", "NA"]);
    expect(lateralHonors?.semesters[0].sgpa).toBe(0);
    expect(lateralHonors?.marksBySemester["I-I"]).toBeUndefined();
    expect(lateralHonors?.cgpa?.regularCgpa).toBe(9);
    expect(lateralHonors?.semesters.map((row) => row.sgpa)).toEqual([
      0, 0, 8.3, 9.51, 9.16, 8.74, 8.74, 10,
    ]);

    const missingPhoto = getStudentPageData("22VV5A1268");
    expect(missingPhoto?.student.hasPhoto).toBe(false);
    expect(lateralHonors?.student.hasPhoto).toBe(false);
    expect(getStudentPageData("21VV1A1211")).toBeNull();
    expect(getStudentPageData("DOES-NOT-EXIST")).toBeNull();
  });

  it("preserves the pre-change Average-mode snapshot figures", () => {
    const overview = getOverviewData();
    expect(overview.totalStudents).toBe(71);
    expect(overview.honorsCount).toBe(20);
    expect(overview.minorsCount).toBe(5);
    expect(overview.highestCgpa).toBe(9);
    expect(formatDecimal(overview.averageCgpa)).toBe("7.97");
    expect(overview.gradeDistribution).toEqual([
      { name: "A", value: 1103 },
      { name: "A+", value: 673 },
      { name: "B", value: 955 },
      { name: "C", value: 875 },
      { name: "D", value: 421 },
      { name: "E", value: 176 },
    ]);

    const toppers = getToppersData();
    expect(
      toppers.topperRows
        .slice(0, 10)
        .map((row) => [row.hallTicket, formatDecimal(row.regularCgpa)]),
    ).toEqual([
      ["22VV5A1267", "9.00"],
      ["21VV1A1253", "8.71"],
      ["21VV1A1255", "8.69"],
      ["21VV1A1220", "8.67"],
      ["21VV1A1205", "8.66"],
      ["21VV1A1223", "8.65"],
      ["21VV1A1244", "8.59"],
      ["21VV1A1225", "8.57"],
      ["21VV1A1251", "8.53"],
      ["21VV1A1232", "8.49"],
    ]);
    expect(
      toppers.semesterToppers.map((row) => [
        row.semester,
        row.hallTicket,
        formatDecimal(row.sgpa),
      ]),
    ).toEqual([
      ["I-I", "21VV1A1236", "8.62"],
      ["I-II", "21VV1A1244", "8.92"],
      ["II-I", "21VV1A1253", "8.81"],
      ["II-II", "22VV5A1267", "9.51"],
      ["III-I", "21VV1A1205", "9.23"],
      ["III-II", "21VV1A1220", "8.74"],
      ["IV-I", "22VV5A1267", "8.74"],
      ["IV-II", "21VV1A1201", "10.00"],
    ]);
    expect(
      toppers.consistentPerformers.map((row) => [
        row.hallTicket,
        formatDecimal(row.meanSgpa),
        formatDecimal(row.stdDev),
        row.batchRank,
      ]),
    ).toEqual([
      ["21VV1A1203", "7.87", "0.53", 47],
      ["21VV1A1223", "8.72", "0.57", 6],
      ["21VV1A1225", "8.64", "0.58", 8],
      ["21VV1A1244", "8.67", "0.59", 7],
      ["21VV1A1255", "8.76", "0.59", 3],
      ["21VV1A1214", "7.72", "0.59", 55],
      ["21VV1A1251", "8.60", "0.60", 9],
      ["21VV1A1253", "8.78", "0.60", 2],
      ["21VV1A1220", "8.74", "0.61", 4],
      ["21VV1A1232", "8.56", "0.67", 10],
    ]);

    const semesters = getSemestersData();
    expect(
      semesters.averages.map((row) => [
        row.semester,
        formatDecimal(row.mean),
        formatDecimal(row.median),
      ]),
    ).toEqual([
      ["I-I", "7.44", "7.46"],
      ["I-II", "7.76", "7.85"],
      ["II-I", "7.54", "7.47"],
      ["II-II", "8.08", "7.98"],
      ["III-I", "8.14", "8.23"],
      ["III-II", "7.71", "7.84"],
      ["IV-I", "7.93", "7.96"],
      ["IV-II", "9.87", "10.00"],
    ]);

    const subjects = getSubjectsData();
    expect(
      subjects.easy.slice(0, 10).map((row) => Number(row.avgCgpa.toFixed(4))),
    ).toEqual([
      9.1972, 9, 8.8889, 8.7937, 8.5211, 8.3521, 8.25, 8, 7.9718, 7.8592,
    ]);

    const cohorts = getCohortsData();
    expect(
      cohorts.cohorts.map((row) => [
        row.cohort,
        formatDecimal(row.meanCgpa),
        formatDecimal(row.medianCgpa),
        formatDecimal(row.stdDev),
        row.count,
      ]),
    ).toEqual([
      ["LATERAL", "8.00", "7.91", "0.54", 8],
      ["REGULAR", "7.97", "7.99", "0.47", 63],
    ]);
    expect(formatDecimal(cohorts.honorsAvgCgpa)).toBe("7.62");
    expect(formatDecimal(cohorts.minorsAvgCgpa)).toBe("6.50");
    expect(formatDecimal(cohorts.honorsVsRegular[0].avgRegularCgpa)).toBe(
      "8.49",
    );
    expect(formatDecimal(cohorts.honorsVsRegular[1].avgRegularCgpa)).toBe(
      "7.77",
    );

    const student = getStudentPageData("21VV1A1201");
    const validSgpa = (student?.semesters ?? [])
      .filter((row) => row.sgpa > 0)
      .map((row) => row.sgpa);
    expect(
      formatDecimal(
        validSgpa.reduce((sum, value) => sum + value, 0) / validSgpa.length,
      ),
    ).toBe("8.43");
    expect(formatDecimal(Math.max(...validSgpa))).toBe("10.00");
    expect(formatDecimal(Math.min(...validSgpa))).toBe("7.57");
  });
});
