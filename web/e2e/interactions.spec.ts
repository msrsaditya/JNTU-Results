import { expect, test, type Page } from "@playwright/test";

async function setMeasure(page: Page, measure: "average" | "median") {
  const select = page.locator(".measure-select:visible").first();
  await expect(select).toBeVisible();
  await select.selectOption(measure);
  await expect(select).toHaveValue(measure);
}

async function readChart(page: Page, labelPart: string) {
  return page.evaluate((part) => {
    const el = [...document.querySelectorAll<HTMLElement>('[role="img"]')].find(
      (node) => node.getAttribute("aria-label")?.includes(part),
    );
    if (!el) return null;
    const key = Object.keys(el).find((name) =>
      name.startsWith("__reactFiber$"),
    );
    type FiberNode = {
      memoizedProps?: { option?: Record<string, any>; label?: string };
      return?: FiberNode | null;
      alternate?: FiberNode | null;
    };
    const start = key
      ? ((el as unknown as Record<string, unknown>)[key] as FiberNode)
      : null;
    const findOption = (
      from: FiberNode | null | undefined,
      label: string | null,
      requireLabel: boolean,
    ) => {
      for (let i = 0; from && i < 40; i += 1) {
        const props = from.memoizedProps;
        if (
          props?.option &&
          (!requireLabel || label === null || props.label === label)
        ) {
          return props.option;
        }
        from = from.return ?? null;
      }
      return null;
    };
    const domLabel = el.getAttribute("aria-label");
    const option =
      findOption(start, domLabel, true) ??
      findOption(start?.alternate, domLabel, true) ??
      findOption(start, domLabel, false) ??
      findOption(start?.alternate, domLabel, false);
    if (!option) return null;
    const rawSeries = option.series;
    const seriesList: Array<Record<string, any>> = Array.isArray(rawSeries)
      ? rawSeries
      : rawSeries
        ? [rawSeries]
        : [];
    const first = seriesList[0];
    const formatter = option.tooltip?.formatter;
    let tooltip: string | null = null;
    if (typeof formatter === "function") {
      const result = formatter({
        dataIndex: 0,
        value: first?.data?.[0],
        seriesName: first?.name,
        name: option.yAxis?.data?.[0],
        axisValue: option.xAxis?.data?.[0],
        color: "#000",
      });
      tooltip = typeof result === "string" ? result : null;
    }
    return {
      label: el.getAttribute("aria-label"),
      height: el.style.height,
      xAxisName: option.xAxis?.name ?? null,
      yAxisName: option.yAxis?.name ?? null,
      series: seriesList.map((series) => ({
        type: series?.type,
        name: series?.name,
        data: series?.data,
      })),
      tooltip,
      markLine: first?.markLine?.data ?? null,
      markLineLabel:
        typeof first?.markLine?.label?.formatter === "string"
          ? first.markLine.label.formatter
          : null,
    };
  }, labelPart);
}

test.describe("desktop student picker", () => {
  test("opens on focus, searches, navigates with keyboard, and clears", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const input = page.locator(".topbar .picker-input");

    await input.focus();
    await expect(input).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".picker-list")).toBeVisible();
    await expect(page.locator(".picker-list-head")).toContainText(
      "Active students",
    );
    await expect(page.locator(".picker-list-head")).toContainText("71 results");
    await expect(page.locator(".picker-option")).toHaveCount(8);
    await expect(page.locator(".picker-more")).toContainText("Showing 8 of 71");

    await input.fill("eswaramma");
    await expect(page.locator(".picker-list-head")).toContainText("1 result");
    await expect(page.locator(".picker-option")).toHaveCount(1);
    await expect(page.locator(".picker-option")).toContainText(
      "GOPISETTY ESWARAMMA",
    );
    await expect(page.locator(".picker-option")).toContainText("22VV5A1267");
    await expect(page.locator(".picker-option")).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await input.press("ArrowDown");
    await input.press("ArrowUp");
    await input.press("Enter");
    await expect(page).toHaveURL(/\/students\/22VV5A1267$/);
    await expect(page.locator("h1")).toHaveText("GOPISETTY ESWARAMMA");
  });

  test("supports roll-number ranking, slash shortcut, empty state, escape, and clear", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const input = page.locator(".topbar .picker-input");

    await page.locator("main").click();
    await page.keyboard.press("/");
    await expect(input).toBeFocused();
    await expect(input).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.type("21vv1a1205");
    await expect(page.locator(".picker-option")).toHaveCount(1);
    await expect(page.locator(".picker-option")).toContainText(
      "BALIJIREDDI BHAVANI",
    );
    await expect(page.locator(".picker-option")).toContainText("21VV1A1205");

    await input.fill("zzzz");
    await expect(page.locator(".picker-empty")).toContainText(
      "No active student matches “zzzz”",
    );
    await expect(page.locator(".picker-option")).toHaveCount(0);

    await page.locator(".picker-clear").click();
    await expect(input).toHaveValue("");
    await expect(page.locator(".picker-list-head")).toContainText("71 results");

    await input.fill("AARI");
    await expect(page.locator(".picker-option").first()).toContainText(
      "21VV1A1201",
    );
    await page.locator(".picker-option").first().click();
    await expect(page).toHaveURL(/\/students\/21VV1A1201$/);
    await expect(page.locator(".topbar .picker-input")).toHaveValue("");
  });

  test("closes on Escape and outside click", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const input = page.locator(".topbar .picker-input");

    await input.focus();
    await expect(page.locator(".picker-list")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".picker-list")).toHaveCount(0);
    await expect(input).toHaveAttribute("aria-expanded", "false");
    await expect(input).toBeFocused();

    await input.click();
    await expect(page.locator(".picker-list")).toBeVisible();
    await page.locator("h1").click();
    await expect(page.locator(".picker-list")).toHaveCount(0);
  });
});

test.describe("toppers controls", () => {
  test("shared row limit validates silently, clamps, persists per table, and drives charts", async ({
    page,
  }) => {
    await page.goto("/toppers", { waitUntil: "networkidle" });
    const topSection = page.locator("section[aria-labelledby='top-students']");
    const topInput = topSection.getByLabel("Show entries for Top Students");
    const topRows = topSection.locator("tbody tr");

    await expect(topRows).toHaveCount(10);
    await expect(topSection.locator(".table-caption")).toHaveText(
      "Showing 10 of 71",
    );
    await expect(topInput).toHaveValue("10");
    await expect(topRows.first()).toContainText("22VV5A1267");
    await expect(topRows.first()).toContainText("GOPISETTY ESWARAMMA");

    await topInput.fill("3");
    await topInput.press("Enter");
    await expect(topRows).toHaveCount(3);
    await expect(topSection.locator(".table-caption")).toHaveText(
      "Showing 3 of 71",
    );

    for (const invalid of ["0", "-1", "2.5", ""]) {
      await topInput.fill(invalid);
      await topInput.blur();
      await expect(topInput).toHaveValue("3");
      await expect(topRows).toHaveCount(3);
      await expect(topSection.locator(".table-empty")).toHaveCount(0);
      await expect(topInput).not.toHaveAttribute("aria-invalid", "true");
    }

    await topInput.fill("200");
    await topInput.blur();
    await expect(topRows).toHaveCount(71);
    await expect(topSection.locator(".table-caption")).toHaveText(
      "Showing 71 of 71",
    );
    await expect(topInput).toHaveValue("200");
    await topSection
      .getByRole("button", { name: "Show all rows in Top Students" })
      .click();
    await expect(topInput).toHaveValue("71");
    await expect(topSection.locator(".table-caption")).toHaveText(
      "Showing 71 of 71",
    );

    const semSection = page.locator(
      "section[aria-labelledby='semester-toppers']",
    );
    const semInput = semSection.getByLabel("Show entries for Semester Toppers");
    await expect(semInput).toHaveValue("10");
    await expect(semSection.locator(".table-caption")).toHaveText(
      "Showing 8 of 8",
    );
    const consistentSection = page.locator(
      "section[aria-labelledby='consistent-performers']",
    );
    const consistentInput = consistentSection.getByLabel(
      "Show entries for Most Consistent Performers",
    );
    await expect(consistentSection.locator("tbody tr")).toHaveCount(10);
    await expect(consistentSection.locator(".table-caption")).toHaveText(
      "Showing 10 of 54",
    );

    await topInput.fill("4");
    await topInput.press("Enter");
    await expect(topRows).toHaveCount(4);
    await consistentInput.fill("5");
    await consistentInput.blur();
    await expect(consistentSection.locator("tbody tr")).toHaveCount(5);
    await expect(topRows).toHaveCount(4);
    await expect(semSection.locator("tbody tr")).toHaveCount(8);

    await topSection.getByRole("button", { name: "Show CGPA chart" }).click();
    const topChart = topSection.locator('[role="img"]');
    await expect(topChart).toHaveAttribute(
      "aria-label",
      /top 4 students by regular CGPA/,
    );
    await expect(topChart).toHaveAttribute("style", /height: 300px/);

    await page.reload({ waitUntil: "networkidle" });
    await expect(topSection.locator("tbody tr")).toHaveCount(4);
    await expect(topInput).toHaveValue("4");
    await expect(consistentSection.locator("tbody tr")).toHaveCount(5);
    await expect(semSection.locator("tbody tr")).toHaveCount(8);

    const fresh = await page.context().newPage();
    await fresh.goto("/toppers", { waitUntil: "networkidle" });
    await expect(
      fresh.locator("section[aria-labelledby='top-students'] tbody tr"),
    ).toHaveCount(10);
    await expect(
      fresh.locator("section[aria-labelledby='top-students'] .table-caption"),
    ).toHaveText("Showing 10 of 71");
    await fresh.close();
  });

  test("semester toppers and consistent performers render with their shared limits", async ({
    page,
  }) => {
    await page.goto("/toppers", { waitUntil: "networkidle" });
    const semToppers = page.locator(
      "section[aria-labelledby='semester-toppers'] tbody tr",
    );
    await expect(semToppers).toHaveCount(8);
    await expect(semToppers.nth(5)).toContainText("DOKALA JAYA DEEPIKA (+1)");
    await expect(semToppers.nth(7)).toContainText("AARI ESWAR (+61)");
    await expect(semToppers.nth(7)).toContainText("10.00");

    const consistent = page.locator(
      "section[aria-labelledby='consistent-performers'] tbody tr",
    );
    await expect(consistent).toHaveCount(10);
    await expect(consistent.first()).toContainText("21VV1A1203");
    await expect(consistent.first()).toContainText(
      "ANDROTHU HARSHA VIVEK GANGADHAR",
    );
    await expect(consistent.first()).toContainText("7.87");
    await expect(consistent.first()).toContainText("0.53");
    await expect(consistent.first()).toContainText("47");
  });

  test("toppers charts are disclosed on demand and unmount when closed", async ({
    page,
  }) => {
    await page.goto("/toppers", { waitUntil: "networkidle" });
    await expect(page.locator("canvas")).toHaveCount(0);

    const topChart = page.getByRole("button", { name: "Show CGPA chart" });
    await topChart.click();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Hide CGPA chart" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Hide CGPA chart" }).click();
    await expect(page.locator("canvas")).toHaveCount(0);

    await page.getByRole("button", { name: "Show CGPA chart" }).click();
    await page.getByRole("button", { name: "Show SGPA chart" }).click();
    await expect(page.locator("canvas")).toHaveCount(2);
  });
});

test.describe("semesters view", () => {
  test("charts render for distributions and averages above the ranked table", async ({
    page,
  }) => {
    await page.goto("/semesters", { waitUntil: "networkidle" });
    await expect(page.locator("canvas")).toHaveCount(4);
    await expect(
      page.getByRole("heading", { name: "Semester CGPA Distribution" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Grade Counts" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Average vs Median" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Standard Deviation" }),
    ).toBeVisible();
    await expect(page.locator("#semester-select")).toBeVisible();
    await expect(page.locator("#ranked-students")).toBeVisible();
  });

  test("ranked students disclosure swaps the performance table and rows link to students", async ({
    page,
  }) => {
    await page.goto("/semesters", { waitUntil: "networkidle" });
    const select = page.locator("#semester-select");
    const section = page.locator(
      "section[aria-labelledby='ranked-students-title']",
    );
    const disclosure = page.getByRole("button", {
      name: "Show ranked students for I-I",
    });

    await expect(select).toHaveValue("I-I");
    await expect(section.locator("table")).toHaveCount(0);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 10 of 71",
    );
    await disclosure.click();
    const rows = section.locator("tbody tr");
    await expect(rows).toHaveCount(10);
    await expect(rows.first()).toContainText("21VV1A1236");
    await expect(rows.first()).toContainText("KOPPALLI NAGAKALA");
    await expect(rows.first()).toContainText("8.62");
    await expect(
      page.getByRole("region", { name: "Semester I-I performance table" }),
    ).toBeVisible();

    await select.selectOption("IV-II");
    await expect(rows).toHaveCount(10);
    await expect(rows.first()).toContainText("21VV1A1201");
    await expect(rows.first()).toContainText("AARI ESWAR");
    await expect(rows.first()).toContainText("10.00");
    await expect(rows.nth(1)).toContainText("21VV1A1202");
    await expect(rows.nth(1)).toContainText("AMARA LINGESWARA RAO BODDAPATI");
    await expect(rows.nth(1)).toContainText("10.00");
    await expect(
      page.getByRole("region", { name: "Semester IV-II performance table" }),
    ).toBeVisible();

    await select.selectOption("II-II");
    await expect(rows.first()).toContainText("22VV5A1267");
    await expect(rows.first()).toContainText("GOPISETTY ESWARAMMA");
    await expect(rows.first()).toContainText("9.51");

    await rows.first().locator("a").first().click();
    await expect(page).toHaveURL(/\/students\/22VV5A1267$/);
  });
});

test.describe("subjects and cohorts data", () => {
  test("subjects tables show the hardest and easiest qualifying subjects with scope note and charts on demand", async ({
    page,
  }) => {
    await page.goto("/subjects", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "About subject scope" }).click();
    const scope = page.locator(".info-tip-panel");
    await expect(scope).toContainText("43 subjects qualify.");
    await expect(scope).toContainText(
      "Only pure theory subjects with at least five active students are included.",
    );
    await expect(scope).toContainText("CMP marks are ignored.");
    await page.keyboard.press("Escape");

    const hardest = page.locator("section[aria-labelledby='hardest-subjects']");
    const hardRows = hardest.locator("tbody tr");
    await expect(hardRows).toHaveCount(10);
    await expect(hardest.locator(".table-caption")).toHaveText(
      "Showing 10 of 43",
    );
    await expect(hardest.locator("thead")).toContainText("Failed Students");
    await expect(hardest.locator("thead")).toContainText("Failure Score");
    await expect(hardest.locator("thead")).toContainText("Avg CGPA");
    await expect(hardRows.first()).toContainText(
      "Calculus and Differential Equations",
    );
    await expect(hardRows.first()).toContainText("9 (14.29%)");
    await expect(hardRows.first()).toContainText("0.29");
    await expect(hardRows.first()).toContainText("6.76");
    await expect(hardRows.nth(1)).toContainText("Applied Chemistry");
    await expect(hardRows.nth(1)).toContainText("0.16");
    await expect(hardRows.nth(2)).toContainText(
      "Discrete Mathematical Structures",
    );
    await expect(hardRows.nth(2)).toContainText("0.14");

    const easiest = page.locator("section[aria-labelledby='easiest-subjects']");
    const easyRows = easiest.locator("tbody tr");
    await expect(easyRows).toHaveCount(10);
    await expect(easiest.locator(".table-caption")).toHaveText(
      "Showing 10 of 43",
    );
    await expect(easyRows.first()).toContainText("Web Designing");
    await expect(easyRows.first()).toContainText("9.20");
    await expect(easyRows.nth(5)).toContainText(
      "Design and Analysis of Algorithms",
    );

    await expect(page.locator("canvas")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Show failure detail (F, R, M, U)" })
      .click();
    const detail = hardest.locator(".attempt-detail");
    await expect(detail.locator(".attempt-key")).toContainText(
      "Failed attempts before the first pass",
    );
    await expect(detail.locator(".attempt-list .attempt-item")).toHaveCount(10);
    await expect(detail.locator(".attempt-item").first()).toContainText("F 13");
    await expect(detail.locator(".attempt-item").first()).toContainText("R 3");
    await expect(detail.locator(".attempt-item").first()).toContainText("M 3");
    await expect(detail.locator(".attempt-item").first()).toContainText("U 0");
    await expect(page.locator("body")).not.toContainText("failure rate");

    await page
      .getByRole("button", { name: "Show failure score chart" })
      .click();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      /Horizontal bar chart of the ten hardest subjects by failure score: Calculus and Differential Equations \(REGULAR\) 0\.29/,
    );
    await page.getByRole("button", { name: "Show average CGPA chart" }).click();
    await expect(page.locator("canvas")).toHaveCount(2);
  });

  test("cohorts tables, honors/minors metrics, and charts render with entry cohort chart on demand", async ({
    page,
  }) => {
    await page.goto("/cohorts", { waitUntil: "networkidle" });
    const cohortRows = page.locator(
      "section[aria-labelledby='entry-cohorts'] tbody tr",
    );
    await expect(cohortRows).toHaveCount(2);
    await expect(cohortRows.nth(0)).toContainText("LATERAL");
    await expect(cohortRows.nth(0)).toContainText("8.00");
    await expect(cohortRows.nth(0)).toContainText("7.91");
    await expect(cohortRows.nth(0)).toContainText("0.54");
    await expect(cohortRows.nth(0)).toContainText("8");
    await expect(cohortRows.nth(1)).toContainText("REGULAR");
    await expect(cohortRows.nth(1)).toContainText("7.97");
    await expect(cohortRows.nth(1)).toContainText("7.99");
    await expect(cohortRows.nth(1)).toContainText("63");
    await expect(
      page.locator("section[aria-labelledby='entry-cohorts'] thead"),
    ).toContainText("Mean CGPA");
    await expect(
      page.locator("section[aria-labelledby='entry-cohorts'] thead"),
    ).toContainText("Median CGPA");
    await expect(
      page.locator("section[aria-labelledby='entry-cohorts'] .table-caption"),
    ).toHaveText("Showing 2 of 2");

    const honorsStats = page.locator(
      "section[aria-labelledby='honors-minors'] .stat-strip .stat-cell",
    );
    await expect(honorsStats).toHaveCount(4);
    for (const [index, [value, label]] of [
      ["20", "Honors Enrolled"],
      ["7.62", "Honors Avg CGPA"],
      ["5", "Minors Enrolled"],
      ["6.50", "Minors Avg CGPA"],
    ].entries()) {
      await expect(honorsStats.nth(index).locator(".stat-value")).toHaveText(
        value,
      );
      await expect(honorsStats.nth(index).locator(".stat-label")).toHaveText(
        label,
      );
    }

    await expect(
      page.getByRole("heading", { name: "Honors vs Regular" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "CGPA Correlation" }),
    ).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(2);
    await page.getByRole("button", { name: "Show mean CGPA chart" }).click();
    await expect(page.locator("canvas")).toHaveCount(3);
  });
});

test.describe("student transcript pages", () => {
  test("honors student shows photo, identity, academic stats, trend, backlogs, and semester marks", async ({
    page,
  }) => {
    await page.goto("/students/21VV1A1201", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toHaveText("AARI ESWAR");
    const photo = page.locator(".photo-frame img");
    await expect(photo).toBeVisible();
    await expect
      .poll(() => photo.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);

    const identity = page.locator(".identity-summary");
    await expect(identity).toContainText("21VV1A1201");
    await expect(identity).toContainText("INFORMATION TECHNOLOGY");
    await expect(identity).toContainText("HONORS");
    await expect(identity).toContainText("Active");

    await expect(page.locator(".identity-personal")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Show personal & contact details" })
      .click();
    const personal = page.locator(".identity-personal");
    await expect(personal).toContainText("28-01-2003");
    await expect(personal).toContainText("O+");
    await expect(personal).toContainText("+919346450937");
    await expect(personal).toContainText(
      "4-77 SANTHOSHIMATHA STREET,TEKKALI,SRIKAKULAM",
    );

    const summary = page.locator("section[aria-labelledby='academic-summary']");
    const primaryStrip = summary.locator(".stat-strip").first();
    await expect(primaryStrip.locator(".stat-cell")).toHaveCount(6);
    for (const [index, [value, label]] of [
      ["8.32", "Regular CGPA"],
      ["7.00", "Honors CGPA"],
      ["160/160", "Regular Credits"],
      ["75.70%", "Percentage"],
      ["19/71", "Batch Rank"],
      ["DISTINCTION", "Regular Degree Class"],
    ].entries()) {
      await expect(
        primaryStrip.locator(".stat-cell").nth(index).locator(".stat-value"),
      ).toHaveText(value);
      await expect(
        primaryStrip.locator(".stat-cell").nth(index).locator(".stat-label"),
      ).toHaveText(label);
    }

    const more = page.getByRole("button", {
      name: "Show more academic details",
    });
    await expect(summary.locator(".stat-strip")).toHaveCount(1);
    await more.click();
    await expect(summary.locator(".stat-strip")).toHaveCount(2);
    const secondaryStrip = summary.locator(".stat-strip").nth(1);
    await expect(secondaryStrip.locator(".stat-cell")).toHaveCount(4);
    for (const [index, [value, label]] of [
      ["20/20", "Honors Credits"],
      ["74.65%", "Percentile"],
      ["Pass", "Regular Degree Status"],
      ["Pass", "Honors Degree Status"],
    ].entries()) {
      await expect(
        secondaryStrip.locator(".stat-cell").nth(index).locator(".stat-value"),
      ).toHaveText(value);
      await expect(
        secondaryStrip.locator(".stat-cell").nth(index).locator(".stat-label"),
      ).toHaveText(label);
    }
    for (const label of [
      "Regular CGPA",
      "Honors CGPA",
      "Regular Credits",
      "Honors Credits",
      "Percentage",
      "Percentile",
      "Batch Rank",
      "Regular Degree Class",
      "Regular Degree Status",
      "Honors Degree Status",
    ]) {
      await expect(
        summary.locator(".stat-label", { hasText: label }),
      ).toHaveCount(1);
    }

    const backlogSection = page.locator(
      "section[aria-labelledby='backlog-history']",
    );
    await expect(backlogSection).toContainText("No Backlogs");
    await expect(backlogSection.locator(".disclosure")).toHaveCount(0);
    await expect(backlogSection.locator(".table-caption")).toHaveText(
      "Showing 0 of 0",
    );
    await expect(backlogSection.locator(".table-empty")).toHaveText(
      "No entries to show.",
    );
    await expect(
      backlogSection.getByLabel("Show entries for Backlog History"),
    ).toBeDisabled();
    await expect(
      backlogSection.getByRole("button", {
        name: "Show all rows in Backlog History",
      }),
    ).toBeDisabled();

    const trendSection = page.locator(
      "section[aria-labelledby='performance-trend']",
    );
    await expect(trendSection.locator("canvas")).toHaveCount(1);
    await expect(trendSection.locator(".stat-cell")).toHaveCount(5);

    const semesters = page.locator(
      "section[aria-label='Semester-wise details']",
    );
    const select = page.locator("#student-semester-select");
    await expect(select).toHaveValue("I-I");
    const semesterStrip = semesters.locator(".stat-strip").first();
    await expect(semesterStrip).toContainText("8.46");
    await expect(semesterStrip).toContainText("19.5");
    await expect(semesters.locator(".subject-block")).toHaveCount(0);

    await page
      .getByRole("button", { name: "Show subjects and grade chart" })
      .click();
    await expect(
      page.getByText("Regular Subjects", { exact: true }),
    ).toBeVisible();
    await expect(
      page.locator("[aria-label='Regular subjects for I-I'] tbody tr"),
    ).toHaveCount(8);
    await expect(semesters.locator("canvas")).toHaveCount(1);

    await select.selectOption("IV-II");
    await expect(
      page.locator("[aria-label='Regular subjects for IV-II'] tbody tr"),
    ).toHaveCount(1);
    await expect(
      page.locator("[aria-label='Honors subjects for IV-II'] tbody tr"),
    ).toHaveCount(2);
    await expect(semesterStrip).toContainText("10.00");
    await expect(semesterStrip).toContainText("12");

    await select.selectOption("II-II");
    await expect(
      page.locator("[aria-label='Regular subjects for II-II'] tbody tr"),
    ).toHaveCount(9);
    await expect(
      page.locator("[aria-label='Honors subjects for II-II'] tbody tr"),
    ).toHaveCount(1);
  });

  test("lateral student shows gap semesters, missing photo placeholder, and honors data later", async ({
    page,
  }) => {
    await page.goto("/students/22VV5A1267", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toHaveText("GOPISETTY ESWARAMMA");
    await expect(page.locator(".photo-frame img")).toHaveCount(0);
    await expect(page.locator(".photo-placeholder")).toContainText("GE");
    await expect(page.locator(".photo-placeholder")).toContainText(
      "No photo on record",
    );

    const summary = page.locator("section[aria-labelledby='academic-summary']");
    const primaryStrip = summary.locator(".stat-strip").first();
    await expect(primaryStrip.locator(".stat-cell")).toHaveCount(6);
    await expect(primaryStrip).toContainText("9.00");
    await expect(primaryStrip).toContainText("8.30");
    await expect(primaryStrip).toContainText("121/121");
    await expect(primaryStrip).toContainText("82.50%");
    await expect(primaryStrip).toContainText("1/71");
    await page
      .getByRole("button", { name: "Show more academic details" })
      .click();
    await expect(summary.locator(".stat-strip")).toHaveCount(2);
    await expect(
      summary.locator(".stat-strip").nth(1).locator(".stat-cell"),
    ).toHaveCount(4);
    await expect(summary.locator(".stat-label")).toHaveCount(10);

    const semesters = page.locator(
      "section[aria-label='Semester-wise details']",
    );
    const select = page.locator("#student-semester-select");
    const semesterStrip = semesters.locator(".stat-strip").first();
    await expect(page.locator(".notice-info")).toContainText(
      "No subject marks recorded for I-I",
    );
    await expect(semesters.locator(".subject-block")).toHaveCount(0);
    await expect(semesterStrip).toContainText("0.00");
    await expect(
      page.getByRole("button", { name: "Show subjects and grade chart" }),
    ).toHaveCount(0);

    await select.selectOption("I-II");
    await expect(page.locator(".notice-info")).toContainText(
      "No subject marks recorded for I-II",
    );
    await expect(
      page.getByRole("button", { name: "Show subjects and grade chart" }),
    ).toHaveCount(0);

    await select.selectOption("II-I");
    await expect(page.locator(".notice-info")).toHaveCount(0);
    await expect(semesters.locator(".subject-block")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Show subjects and grade chart" })
      .click();
    await expect(
      page.locator("[aria-label='Regular subjects for II-I'] tbody tr"),
    ).toHaveCount(9);
    await expect(semesterStrip).toContainText("8.30");

    await select.selectOption("II-II");
    await expect(
      page.locator("[aria-label='Honors subjects for II-II'] tbody tr"),
    ).toHaveCount(1);
    await expect(semesterStrip).toContainText("9.51");
  });

  test("cleared backlog history is listed with all attempts marked cleared", async ({
    page,
  }) => {
    await page.goto("/students/21VV1A1204", { waitUntil: "networkidle" });
    const section = page.locator("section[aria-labelledby='backlog-history']");
    await expect(section.locator(".backlog-summary")).toContainText(
      "Total Failed Attempts: 8",
    );
    await expect(section.locator(".backlog-summary")).toContainText(
      "Active Backlogs: 0",
    );
    await expect(section.locator("tbody tr")).toHaveCount(0);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 8 of 8",
    );
    await expect(
      section.getByLabel("Show entries for Backlog History"),
    ).toHaveValue("10");

    await page
      .getByRole("button", { name: "Show failed attempts (8)" })
      .click();
    const rows = section.locator("tbody tr");
    await expect(rows).toHaveCount(8);
    await expect(section.locator(".row-active")).toHaveCount(0);
    await expect(rows.first()).toContainText("CLEARED");
    await expect(section.locator(".badge-pass")).toHaveCount(8);
  });
});

test.describe("measure switcher and median views", () => {
  test("appears beside search on every page, is keyboard accessible, shows exact info text, and persists only for the session", async ({
    page,
  }) => {
    const routes = [
      "/",
      "/toppers",
      "/semesters",
      "/subjects",
      "/cohorts",
      "/students/21VV1A1201",
    ];
    for (const route of routes) {
      await page.goto(route, { waitUntil: "networkidle" });
      const switcher = page.locator(".topbar .measure-switch");
      await expect(switcher, route).toBeVisible();
      await expect(switcher.locator(".measure-label"), route).toHaveText(
        "Measure",
      );
      const select = switcher.locator("select.measure-select");
      await expect(select, route).toHaveValue("average");
      await expect(select.locator("option"), route).toHaveText([
        "Average",
        "Median",
      ]);
      await expect(
        switcher.getByRole("button", { name: "About the Measure setting" }),
        route,
      ).toBeVisible();
      const picker = page.locator(".topbar .picker-input");
      const pickerBox = await picker.boundingBox();
      const measureBox = await switcher.boundingBox();
      expect(pickerBox, route).not.toBeNull();
      expect(measureBox, route).not.toBeNull();
      expect(measureBox!.x, route).toBeGreaterThanOrEqual(
        pickerBox!.x + pickerBox!.width - 1,
      );
    }

    await page.goto("/", { waitUntil: "networkidle" });
    const switcher = page.locator(".topbar .measure-switch");
    const select = switcher.locator("select.measure-select");
    const infoButton = switcher.getByRole("button", {
      name: "About the Measure setting",
    });
    await infoButton.click();
    await expect(page.locator(".info-tip-panel")).toHaveText(
      "The median is the middle result when all results are sorted from lowest to highest.",
    );
    await page.keyboard.press("Escape");
    await expect(page.locator(".info-tip-panel")).toHaveCount(0);
    await expect(infoButton).toBeFocused();

    await select.focus();
    await page.keyboard.press("ArrowDown");
    await expect(select).toHaveValue("median");
    expect(
      await page.evaluate(() => sessionStorage.getItem("jntu-measure")),
    ).toBe("median");
    expect(
      await page.evaluate(() => localStorage.getItem("jntu-measure")),
    ).toBeNull();
    const overviewStats = page.locator(".stat-strip .stat-cell");
    await expect(overviewStats.nth(4).locator(".stat-label")).toHaveText(
      "Median CGPA",
    );
    await expect(overviewStats.nth(4).locator(".stat-value")).toHaveText(
      "7.99",
    );

    await page.goto("/subjects", { waitUntil: "networkidle" });
    await expect(page.locator(".topbar .measure-select")).toHaveValue("median");
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator(".topbar .measure-select")).toHaveValue("median");
    await page.locator(".topbar .measure-select").focus();
    await page.keyboard.press("ArrowUp");
    await expect(page.locator(".topbar .measure-select")).toHaveValue(
      "average",
    );
    await expect(
      page.locator("section[aria-labelledby='easiest-subjects'] thead"),
    ).toContainText("Avg CGPA");

    const fresh = await page.context().newPage();
    await fresh.goto("/", { waitUntil: "networkidle" });
    await expect(fresh.locator(".topbar .measure-select")).toHaveValue(
      "average",
    );
    await fresh.close();
  });

  test("median updates overview stats and histogram while semesters keeps both lines", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await setMeasure(page, "median");
    const overviewStats = page.locator(".stat-strip .stat-cell");
    await expect(overviewStats).toHaveCount(5);
    await expect(overviewStats.nth(0).locator(".stat-label")).toHaveText(
      "Total Students",
    );
    await expect(overviewStats.nth(0).locator(".stat-value")).toHaveText("71");
    await expect(overviewStats.nth(3).locator(".stat-label")).toHaveText(
      "Highest CGPA",
    );
    await expect(overviewStats.nth(3).locator(".stat-value")).toHaveText(
      "9.00",
    );
    await expect(overviewStats.nth(4).locator(".stat-label")).toHaveText(
      "Median CGPA",
    );
    await expect(overviewStats.nth(4).locator(".stat-value")).toHaveText(
      "7.99",
    );
    await expect(page.locator(".chart-card-desc").last()).toHaveText(
      "Regular CGPA across 30 equal bins. The dashed line marks the cohort median.",
    );
    const histogram = page.locator('[role="img"]').nth(2);
    await expect(histogram).toHaveAttribute(
      "aria-label",
      /Histogram of regular CGPA among 71 active students, with a dashed median line at 7\.99\./,
    );
    const histogramChart = await readChart(page, "Histogram of regular CGPA");
    expect(histogramChart?.xAxisName).toBe("CGPA");
    expect(histogramChart?.yAxisName).toBe("Number of Students");
    expect(histogramChart?.markLineLabel).toBe("Median: 7.99");

    await page.goto("/semesters", { waitUntil: "networkidle" });
    await expect(page.locator(".topbar .measure-select")).toHaveValue("median");
    const lineChart = await readChart(
      page,
      "Line chart comparing average and median SGPA",
    );
    expect(lineChart?.series.map((series) => series.name)).toEqual([
      "Average",
      "Median",
    ]);
    await expect(page.locator('[role="img"]').nth(2)).toHaveAttribute(
      "aria-label",
      /Line chart comparing average and median SGPA per semester/,
    );
  });

  test("median updates the student trend stat and dotted reference line", async ({
    page,
  }) => {
    await page.goto("/students/21VV1A1201", { waitUntil: "networkidle" });
    await setMeasure(page, "median");
    const trend = page.locator("section[aria-labelledby='performance-trend']");
    const cells = trend.locator(".stat-cell");
    await expect(cells).toHaveCount(5);
    await expect(cells.nth(0).locator(".stat-label")).toHaveText("High");
    await expect(cells.nth(0).locator(".stat-value")).toHaveText("10.00");
    await expect(cells.nth(2).locator(".stat-label")).toHaveText("Median");
    await expect(cells.nth(2).locator(".stat-value")).toHaveText("8.40");
    await expect(cells.nth(4).locator(".stat-label")).toHaveText("Trend");
    await expect(cells.nth(4).locator(".stat-value")).toHaveText("+1.54");
    await expect(trend.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      /Dotted median line at 8\.40/,
    );
    const chart = await readChart(page, "Performance trend line chart");
    expect(chart?.series[0]?.name).toBe("Regular");
    expect(chart?.markLine?.[0]?.yAxis).toBeCloseTo(8.4, 6);
    expect(chart?.markLineLabel).toBe("Median: 8.40");
    await trend
      .getByRole("button", { name: "About the performance trend" })
      .click();
    await expect(page.locator(".info-tip-panel")).toContainText(
      "The dotted line marks the student's median.",
    );
    await page.keyboard.press("Escape");

    await setMeasure(page, "average");
    await expect(cells.nth(2).locator(".stat-label")).toHaveText("Average");
    await expect(cells.nth(2).locator(".stat-value")).toHaveText("8.43");
    await expect(trend.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      /Dotted average line at 8\.43/,
    );
  });

  test("median ranks Top Students and Consistent Performers, mirrors the top chart, and updates labels", async ({
    page,
  }) => {
    await page.goto("/toppers", { waitUntil: "networkidle" });
    await setMeasure(page, "median");
    const topSection = page.locator("section[aria-labelledby='top-students']");
    await expect(topSection.locator("thead")).toContainText("Median SGPA");
    await expect(topSection.locator(".table-caption")).toHaveText(
      "Showing 10 of 71",
    );
    const topRows = topSection.locator("tbody tr");
    await expect(topRows.first()).toContainText("21VV1A1253");
    await expect(topRows.first()).toContainText("RAPAKA JYOTHSNA SREE");
    await expect(topRows.first()).toContainText("8.71");
    await expect(topRows.first()).toContainText("8.75");
    await expect(topRows.nth(1)).toContainText("22VV5A1267");
    await expect(topRows.nth(1)).toContainText("8.74");
    await expect(topRows.nth(2)).toContainText("21VV1A1220");
    await expect(topRows.nth(2)).toContainText("8.68");
    await expect(topSection.locator(".section-desc")).toContainText(
      "Students are ranked by median SGPA, highest first; missing SGPA values appear last.",
    );

    await topSection
      .getByRole("button", { name: "Show median SGPA chart" })
      .click();
    await expect(topSection.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      /Horizontal bar chart of the top 10 students by median SGPA: RAPAKA JYOTHSNA SREE 8\.75, GOPISETTY ESWARAMMA 8\.74/,
    );
    const topChart = await readChart(page, "top 10 students by median SGPA");
    expect(topChart?.xAxisName).toBe("Median SGPA");
    expect(topChart?.series[0]?.name).toBe("Median SGPA");
    expect((topChart?.series[0]?.data as number[]).slice(0, 3)).toEqual([
      8.75, 8.74, 8.68,
    ]);
    expect(topChart?.tooltip).toContain("Median SGPA");
    expect(topChart?.tooltip).toContain("8.75");

    const topInput = topSection.getByLabel("Show entries for Top Students");
    await topInput.fill("2");
    await topInput.press("Enter");
    await expect(topRows).toHaveCount(2);
    await expect(topSection.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      /Horizontal bar chart of the top 2 students by median SGPA: RAPAKA JYOTHSNA SREE 8\.75, GOPISETTY ESWARAMMA 8\.74/,
    );
    const limitedTopChart = await readChart(
      page,
      "top 2 students by median SGPA",
    );
    expect(limitedTopChart?.series[0]?.data).toEqual([8.75, 8.74]);

    const consistent = page.locator(
      "section[aria-labelledby='consistent-performers']",
    );
    await expect(consistent.locator("thead")).toContainText("Median Sem. CGPA");
    await expect(consistent.locator("thead")).not.toContainText(
      "Avg Sem. CGPA",
    );
    await expect(consistent.locator(".section-desc")).toHaveText(
      "Students with a median of at least 7.50 SGPA across all recorded semesters are ordered by lowest standard deviation.",
    );
    await expect(consistent.locator(".table-caption")).toHaveText(
      "Showing 10 of 53",
    );
    await expect(consistent.locator("tbody tr").first()).toContainText(
      "21VV1A1203",
    );
    await expect(consistent.locator("tbody tr").first()).toContainText("7.79");
    await consistent
      .getByRole("button", { name: "About consistent performer calculations" })
      .click();
    await expect(page.locator(".info-tip-panel")).toContainText(
      "Gap semesters count as 0 in the median and standard deviation.",
    );
    await page.keyboard.press("Escape");
    await expect(
      page.locator("section[aria-labelledby='semester-toppers'] tbody tr"),
    ).toHaveCount(8);
  });

  test("median updates Subject columns, ranking copy, charts, and tooltips without changing the failure score", async ({
    page,
  }) => {
    await page.goto("/subjects", { waitUntil: "networkidle" });
    await setMeasure(page, "median");
    const hardest = page.locator("section[aria-labelledby='hardest-subjects']");
    await expect(hardest.locator("thead")).toContainText("Median CGPA");
    await expect(hardest.locator("thead")).not.toContainText("Avg CGPA");
    const hardRows = hardest.locator("tbody tr");
    await expect(hardRows.first()).toContainText(
      "Calculus and Differential Equations",
    );
    await expect(hardRows.first()).toContainText("0.29");
    await expect(hardRows.first()).toContainText("7.00");
    await expect(hardRows.nth(1)).toContainText("Applied Chemistry");
    await expect(hardRows.nth(1)).toContainText("0.16");
    await expect(hardRows.nth(1)).toContainText("6.00");
    await expect(hardest.locator(".section-desc")).toHaveText(
      "Subjects are ordered by Failure Score, where repeated failures before a first pass carry more weight than a single failure.",
    );
    await hardest
      .getByRole("button", { name: "Show failure detail (F, R, M, U)" })
      .click();
    const detailItem = hardest.locator(".attempt-item").first();
    await expect(detailItem).toContainText("F 13");
    await expect(detailItem).toContainText("R 3");
    await expect(detailItem).toContainText("M 3");
    await expect(detailItem).toContainText("U 0");
    await hardest
      .getByRole("button", { name: "Show failure score chart" })
      .click();
    const hardChart = await readChart(
      page,
      "ten hardest subjects by failure score",
    );
    expect(hardChart?.xAxisName).toBe("Failure Score");
    expect(hardChart?.series[0]?.name).toBe("Failure Score");
    expect(hardChart?.tooltip).toContain("Failure Score");
    expect(hardChart?.tooltip).toContain("Median CGPA: 7.00");
    expect(hardChart?.tooltip).toContain("Failed Attempts: 13");

    const easiest = page.locator("section[aria-labelledby='easiest-subjects']");
    await expect(easiest.locator("thead")).toContainText("Median CGPA");
    await expect(easiest.locator(".section-desc")).toHaveText(
      "Subjects are ordered by median grade points across each student's best recorded attempt.",
    );
    const easyRows = easiest.locator("tbody tr");
    await expect(easyRows).toHaveCount(10);
    await expect(easyRows.first()).toContainText("Web Designing");
    await expect(easyRows.first()).toContainText("9.00");
    await expect(
      easiest.getByRole("button", { name: "Show average CGPA chart" }),
    ).toHaveCount(0);
    await easiest
      .getByRole("button", { name: "Show median CGPA chart" })
      .click();
    await expect(easiest.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      /Horizontal bar chart of the ten easiest subjects by median CGPA: Web Designing \(REGULAR\) 9\.00/,
    );
    const easyChart = await readChart(
      page,
      "ten easiest subjects by median CGPA",
    );
    expect(easyChart?.xAxisName).toBe("Median CGPA");
    expect(easyChart?.series[0]?.name).toBe("Median CGPA");
    expect(easyChart?.series[0]?.data?.[0]).toBe(9);
    expect(easyChart?.tooltip).toContain("Median CGPA: <b>9.00</b>");
  });

  test("median updates cohort cards and charts while keeping both cohort columns", async ({
    page,
  }) => {
    await page.goto("/cohorts", { waitUntil: "networkidle" });
    await setMeasure(page, "median");
    const cohortSection = page.locator(
      "section[aria-labelledby='entry-cohorts']",
    );
    await expect(cohortSection.locator("thead")).toContainText("Mean CGPA");
    await expect(cohortSection.locator("thead")).toContainText("Median CGPA");
    const cohortRows = cohortSection.locator("tbody tr");
    await expect(cohortRows).toHaveCount(2);
    await expect(cohortRows.nth(0)).toContainText("LATERAL");
    await expect(cohortRows.nth(0)).toContainText("8.00");
    await expect(cohortRows.nth(0)).toContainText("7.91");
    await expect(cohortRows.nth(1)).toContainText("REGULAR");
    await expect(cohortRows.nth(1)).toContainText("7.97");
    await expect(cohortRows.nth(1)).toContainText("7.99");

    const honorsStats = page.locator(
      "section[aria-labelledby='honors-minors'] .stat-strip .stat-cell",
    );
    for (const [index, [value, label]] of [
      ["20", "Honors Enrolled"],
      ["7.60", "Honors Median CGPA"],
      ["5", "Minors Enrolled"],
      ["6.25", "Minors Median CGPA"],
    ].entries()) {
      await expect(honorsStats.nth(index).locator(".stat-value")).toHaveText(
        value,
      );
      await expect(honorsStats.nth(index).locator(".stat-label")).toHaveText(
        label,
      );
    }
    await expect(
      page.getByText(
        "Median regular CGPA is compared between Honors students and students not enrolled in Honors.",
      ),
    ).toBeVisible();
    await expect(
      page.locator(
        '[role="img"][aria-label^="Bar chart comparing median regular CGPA:"]',
      ),
    ).toHaveAttribute(
      "aria-label",
      "Bar chart comparing median regular CGPA: Honors Students 8.48 vs Regular Only 7.82.",
    );
    const honorsChart = await readChart(
      page,
      "Bar chart comparing median regular CGPA:",
    );
    expect(honorsChart?.yAxisName).toBe("Median Regular CGPA");
    expect(honorsChart?.series[0]?.name).toBe("Median Regular CGPA");
    expect(honorsChart?.tooltip).toContain("Median Regular CGPA: <b>8.48</b>");

    await cohortSection
      .getByRole("button", { name: "Show median CGPA chart" })
      .click();
    const cohortChart = page.locator(
      '[role="img"][aria-label^="Bar chart comparing median regular CGPA by entry cohort:"]',
    );
    await expect(cohortChart).toHaveAttribute(
      "aria-label",
      "Bar chart comparing median regular CGPA by entry cohort: LATERAL median 7.91 across 8 students, REGULAR median 7.99 across 63 students.",
    );
    const chart = await readChart(page, "median regular CGPA by entry cohort");
    expect(chart?.yAxisName).toBe("Median CGPA");
    expect(chart?.series[0]?.name).toBe("Median CGPA");
    expect(chart?.tooltip).toContain("Median CGPA: <b>7.91</b>");

    await setMeasure(page, "average");
    await expect(honorsStats.nth(1).locator(".stat-label")).toHaveText(
      "Honors Avg CGPA",
    );
    await expect(honorsStats.nth(1).locator(".stat-value")).toHaveText("7.62");
    await expect(honorsStats.nth(3).locator(".stat-label")).toHaveText(
      "Minors Avg CGPA",
    );
    await expect(honorsStats.nth(3).locator(".stat-value")).toHaveText("6.50");
    await expect(
      cohortSection.getByRole("button", { name: "Hide mean CGPA chart" }),
    ).toBeVisible();
  });
});

test.describe("row limits across pages", () => {
  test("semesters ranked table uses its own persisted limit while switching semesters and shows all rows", async ({
    page,
  }) => {
    await page.goto("/semesters", { waitUntil: "networkidle" });
    const section = page.locator(
      "section[aria-labelledby='ranked-students-title']",
    );
    await section
      .getByRole("button", { name: "Show ranked students for I-I" })
      .click();
    const rows = section.locator("tbody tr");
    const input = section.locator(".section-tools .table-limit-input");
    await expect(input).toHaveValue("10");
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 10 of 71",
    );
    await expect(rows).toHaveCount(10);

    await input.fill("5");
    await input.blur();
    await expect(rows).toHaveCount(5);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 5 of 71",
    );
    await expect(rows.last().locator(".idx")).toHaveText("5");

    await section.locator("#semester-select").selectOption("IV-II");
    await expect(rows).toHaveCount(5);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 5 of 71",
    );
    await expect(input).toHaveValue("5");
    await expect(rows.first()).toContainText("21VV1A1201");
    await expect(rows.first().locator(".idx")).toHaveText("1");
    await expect(rows.nth(4).locator(".idx")).toHaveText("5");

    await page.reload({ waitUntil: "networkidle" });
    await section
      .getByRole("button", { name: "Show ranked students for I-I" })
      .click();
    await expect(section.locator("tbody tr")).toHaveCount(5);
    await expect(
      section.locator(".section-tools .table-limit-input"),
    ).toHaveValue("5");

    await section.locator(".section-tools .table-limit-input").fill("999");
    await section.locator(".section-tools .table-limit-input").press("Enter");
    await expect(section.locator("tbody tr")).toHaveCount(71);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 71 of 71",
    );
    await section
      .getByRole("button", { name: "Show all rows in Ranked Students (I-I)" })
      .click();
    await expect(
      section.locator(".section-tools .table-limit-input"),
    ).toHaveValue("71");
  });

  test("cohort table limit mirrors the cohort bar chart but not cards, comparison chart, or correlation", async ({
    page,
  }) => {
    await page.goto("/cohorts", { waitUntil: "networkidle" });
    const section = page.locator("section[aria-labelledby='entry-cohorts']");
    const input = section.getByLabel("Show entries for Entry Cohorts");
    const rows = section.locator("tbody tr");
    await expect(rows).toHaveCount(2);
    await expect(input).toHaveValue("10");
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 2 of 2",
    );
    await section.getByRole("button", { name: "Show mean CGPA chart" }).click();
    const chart = section.locator('[role="img"]');
    await expect(chart).toHaveAttribute(
      "aria-label",
      "Bar chart comparing average regular CGPA by entry cohort: LATERAL mean 8.00 across 8 students, REGULAR mean 7.97 across 63 students.",
    );

    await input.fill("1");
    await input.press("Enter");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("LATERAL");
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 1 of 2",
    );
    await expect(chart).toHaveAttribute(
      "aria-label",
      "Bar chart comparing average regular CGPA by entry cohort: LATERAL mean 8.00 across 8 students.",
    );
    const honorsStats = page.locator(
      "section[aria-labelledby='honors-minors'] .stat-strip .stat-cell",
    );
    await expect(honorsStats.nth(0).locator(".stat-value")).toHaveText("20");
    await expect(honorsStats.nth(1).locator(".stat-value")).toHaveText("7.62");
    await expect(honorsStats.nth(2).locator(".stat-value")).toHaveText("5");
    await expect(honorsStats.nth(3).locator(".stat-value")).toHaveText("6.50");
    await expect(
      page.locator(
        '[role="img"][aria-label^="Bar chart comparing average regular CGPA:"]',
      ),
    ).toHaveAttribute(
      "aria-label",
      "Bar chart comparing average regular CGPA: Honors Students 8.49 vs Regular Only 7.77.",
    );
    await expect(
      page.locator(
        '[role="img"][aria-label^="Scatter plot comparing regular CGPA with track CGPA"]',
      ),
    ).toBeVisible();

    await section
      .getByRole("button", { name: "Show all rows in Entry Cohorts" })
      .click();
    await expect(rows).toHaveCount(2);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 2 of 2",
    );
    await expect(chart).toHaveAttribute("aria-label", /REGULAR mean 7\.97/);
  });

  test("student subject table limit persists across semesters while its grade chart uses all marks", async ({
    page,
  }) => {
    await page.goto("/students/21VV1A1201", { waitUntil: "networkidle" });
    await page
      .getByRole("button", { name: "Show subjects and grade chart" })
      .click();
    const semesters = page.locator(
      'section[aria-label="Semester-wise details"]',
    );
    const regularTable = page.locator(
      '[aria-label="Regular subjects for I-I"]',
    );
    await expect(regularTable.locator("tbody tr")).toHaveCount(8);
    const block = semesters.locator(".subject-block").first();
    const input = block.getByLabel("Show entries for Regular Subjects (I-I)");
    await expect(input).toHaveValue("10");
    await expect(block.locator(".table-caption")).toHaveText("Showing 8 of 8");
    const chartLabel = await block
      .locator('[role="img"]')
      .getAttribute("aria-label");
    expect(chartLabel).toMatch(/Grade counts for regular subjects in I-I/);

    await input.fill("3");
    await input.press("Enter");
    await expect(regularTable.locator("tbody tr")).toHaveCount(3);
    await expect(block.locator(".table-caption")).toHaveText("Showing 3 of 8");
    await expect(block.locator('[role="img"]')).toHaveAttribute(
      "aria-label",
      chartLabel!,
    );

    await page.locator("#student-semester-select").selectOption("II-II");
    const secondTable = page.locator(
      '[aria-label="Regular subjects for II-II"]',
    );
    await expect(secondTable.locator("tbody tr")).toHaveCount(3);
    const secondBlock = semesters.locator(".subject-block").first();
    await expect(secondBlock.locator(".table-caption")).toHaveText(
      "Showing 3 of 9",
    );
    await expect(
      secondBlock.getByLabel("Show entries for Regular Subjects (II-II)"),
    ).toHaveValue("3");
    await expect(
      secondTable.locator("tbody tr").last().locator(".idx"),
    ).toHaveText("3");

    await secondBlock
      .getByRole("button", {
        name: "Show all rows in Regular Subjects (II-II)",
      })
      .click();
    await expect(secondTable.locator("tbody tr")).toHaveCount(9);
    await expect(secondBlock.locator(".table-caption")).toHaveText(
      "Showing 9 of 9",
    );
  });

  test("cleared backlog table limit validates, shows all, and reports zero rows with disabled controls", async ({
    page,
  }) => {
    await page.goto("/students/21VV1A1204", { waitUntil: "networkidle" });
    const section = page.locator("section[aria-labelledby='backlog-history']");
    await section
      .getByRole("button", { name: "Show failed attempts (8)" })
      .click();
    const rows = section.locator("tbody tr");
    const input = section.getByLabel("Show entries for Backlog History");
    await expect(rows).toHaveCount(8);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 8 of 8",
    );
    await input.fill("3");
    await input.press("Enter");
    await expect(rows).toHaveCount(3);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 3 of 8",
    );
    await expect(rows.last().locator(".idx")).toHaveText("3");
    await input.fill("0");
    await input.blur();
    await expect(input).toHaveValue("3");
    await expect(rows).toHaveCount(3);
    await expect(section.locator(".table-caption")).toHaveText(
      "Showing 3 of 8",
    );
    await section
      .getByRole("button", { name: "Show all rows in Backlog History" })
      .click();
    await expect(rows).toHaveCount(8);
    await expect(input).toHaveValue("8");

    await page.goto("/students/21VV1A1201", { waitUntil: "networkidle" });
    const emptySection = page.locator(
      "section[aria-labelledby='backlog-history']",
    );
    await expect(emptySection.locator(".table-caption")).toHaveText(
      "Showing 0 of 0",
    );
    await expect(emptySection.locator(".table-empty")).toHaveText(
      "No entries to show.",
    );
    await expect(
      emptySection.getByLabel("Show entries for Backlog History"),
    ).toBeDisabled();
    await expect(
      emptySection.getByRole("button", {
        name: "Show all rows in Backlog History",
      }),
    ).toBeDisabled();
  });
});

test.describe("mobile layout and drawer", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("mobile layout starts with the drawer closed and shows brand, theme, and search controls", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const rail = page.locator(".rail");
    await expect(rail).toHaveAttribute("data-open", "false");
    await expect(page.locator(".mobile-bar .brand-toggle")).toBeVisible();
    await expect(page.locator(".mobile-actions .theme-toggle")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Search student records" }),
    ).toBeVisible();
    const mobileMeasure = page.locator(".mobile-actions .measure-select");
    await expect(mobileMeasure).toBeVisible();
    await expect(mobileMeasure).toHaveValue("average");
    await expect(page.locator(".drawer-backdrop")).toHaveAttribute(
      "data-open",
      "false",
    );

    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".mobile-actions .theme-toggle")).toHaveAttribute(
      "aria-label",
      "Switch to light mode",
    );

    await page.locator(".mobile-actions .theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(rail).toHaveAttribute("data-open", "false");
    await expect(page.locator(".mobile-actions .theme-toggle")).toHaveAttribute(
      "aria-label",
      "Switch to dark mode",
    );
  });

  test("mobile search opens the drawer, focuses the drawer picker, and navigates", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".topbar .picker-input")).toBeHidden();

    await page.getByRole("button", { name: "Search student records" }).click();
    const rail = page.locator(".rail");
    await expect(rail).toHaveAttribute("data-open", "true");
    const drawerInput = page.locator(".drawer-picker .picker-input");
    await expect(drawerInput).toBeFocused();
    await expect(drawerInput).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".picker-list:visible")).toHaveCount(1);
    await expect(page.locator(".topbar .picker-list")).toHaveCount(0);

    await drawerInput.fill("21VV1A1204");
    await expect(page.locator(".picker-option:visible")).toHaveCount(1);
    await expect(page.locator(".picker-option:visible")).toContainText(
      "BALAGA YASASWI VENKATA SUSHMA",
    );
    await page.locator(".picker-option:visible").click();
    await expect(page).toHaveURL(/\/students\/21VV1A1204$/);
    await expect(rail).toHaveAttribute("data-open", "false");
  });

  test("drawer navigation, Escape, backdrop, and focus management work", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const rail = page.locator(".rail");
    const openButton = page.locator(".mobile-bar .brand-toggle");

    await expect(openButton).toHaveAttribute("aria-label", "Open navigation");
    await openButton.click();
    await expect(rail).toHaveAttribute("data-open", "true");
    await expect(openButton).toHaveAttribute("aria-expanded", "true");
    await expect(rail.locator(".brand-toggle")).toBeFocused();
    await expect(rail.locator(".brand-toggle")).toHaveAttribute(
      "aria-label",
      "Close navigation",
    );

    await page.keyboard.press("Escape");
    await expect(rail).toHaveAttribute("data-open", "false");
    await expect(openButton).toBeFocused();

    await openButton.click();
    await page.getByRole("link", { name: "Cohorts" }).click();
    await expect(page).toHaveURL(/\/cohorts$/);
    await expect(rail).toHaveAttribute("data-open", "false");
    await expect(page.locator("h1")).toHaveText("Cohorts");

    await openButton.click();
    await expect(rail).toHaveAttribute("data-open", "true");
    await page
      .getByRole("button", { name: "Dismiss navigation overlay" })
      .click({ position: { x: 360, y: 400 } });
    await expect(rail).toHaveAttribute("data-open", "false");
  });

  test("drawer keeps keyboard focus inside while open", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.locator(".mobile-bar .brand-toggle").click();
    const rail = page.locator(".rail");
    await expect(rail).toHaveAttribute("data-open", "true");
    await expect(rail.locator(".brand-toggle")).toBeFocused();

    const count = await rail
      .locator("a[href], button:not([disabled]), input:not([disabled])")
      .evaluateAll(
        (elements) =>
          elements.filter(
            (element) => (element as HTMLElement).getClientRects().length > 0,
          ).length,
      );
    for (let index = 0; index < count; index += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() =>
        Boolean(
          document.querySelector(".rail")?.contains(document.activeElement),
        ),
      );
      expect(inside).toBe(true);
    }
  });

  test("tables convert to cards on narrow screens and student page remains usable", async ({
    page,
  }) => {
    await page.goto("/subjects", { waitUntil: "networkidle" });
    const thead = page.locator(
      "section[aria-labelledby='hardest-subjects'] thead",
    );
    await expect(thead).toBeHidden();
    const firstRow = page
      .locator("section[aria-labelledby='hardest-subjects'] tbody tr")
      .first();
    await expect(firstRow).toBeVisible();
    await expect(firstRow.locator("td").first()).toBeHidden();

    await page.goto("/students/21VV1A1201", { waitUntil: "networkidle" });
    await expect(page.locator(".photo-frame img")).toBeVisible();
    const summary = page.locator("section[aria-labelledby='academic-summary']");
    await expect(
      summary.locator(".stat-strip").first().locator(".stat-cell"),
    ).toHaveCount(6);
    await page
      .getByRole("button", { name: "Show more academic details" })
      .click();
    await expect(
      summary.locator(".stat-strip").nth(1).locator(".stat-cell"),
    ).toHaveCount(4);

    await page.locator("#student-semester-select").selectOption("IV-II");
    await page
      .getByRole("button", { name: "Show subjects and grade chart" })
      .click();
    await expect(
      page.locator("[aria-label='Honors subjects for IV-II'] tbody tr"),
    ).toHaveCount(2);
  });

  test("mobile Measure switcher fits beside the actions, updates content, and keeps its info tip in view", async ({
    page,
  }) => {
    await page.goto("/subjects", { waitUntil: "networkidle" });
    await expect(page.locator(".topbar")).toBeHidden();
    const select = page.locator(".mobile-actions .measure-select");
    await expect(select).toBeVisible();
    const selectBox = await select.boundingBox();
    expect(selectBox).not.toBeNull();
    expect(selectBox!.x).toBeGreaterThanOrEqual(0);
    expect(selectBox!.x + selectBox!.width).toBeLessThanOrEqual(390);
    await select.selectOption("median");
    await expect(
      page.locator("section[aria-labelledby='hardest-subjects'] thead"),
    ).toContainText("Median CGPA");
    const infoButton = page
      .locator(".mobile-actions .measure-switch")
      .getByRole("button", { name: "About the Measure setting" });
    await infoButton.click();
    const panel = page.locator(".info-tip-panel");
    await expect(panel).toHaveText(
      "The median is the middle result when all results are sorted from lowest to highest.",
    );
    const panelBox = await panel.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox!.x).toBeGreaterThanOrEqual(0);
    expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(390);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator(".mobile-actions .measure-select")).toHaveValue(
      "median",
    );
  });
});
