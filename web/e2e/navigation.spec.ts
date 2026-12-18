import { expect, test } from "@playwright/test";

const ACTIVE_ROUTES = [
  { path: "/", heading: "Overview", title: "Overview · JNTU Dashboard" },
  { path: "/toppers", heading: "Toppers", title: "Toppers · JNTU Dashboard" },
  {
    path: "/semesters",
    heading: "Semesters",
    title: "Semesters · JNTU Dashboard",
  },
  {
    path: "/subjects",
    heading: "Subjects",
    title: "Subjects · JNTU Dashboard",
  },
  { path: "/cohorts", heading: "Cohorts", title: "Cohorts · JNTU Dashboard" },
];

const NAV_LABELS = [
  "Overview",
  "Toppers",
  "Semesters",
  "Subjects",
  "Cohorts",
  "Student Record",
];

test("all dashboard routes render with their title, merged navigation, open sidebar, and no client errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  for (const route of ACTIVE_ROUTES) {
    const response = await page.goto(route.path, { waitUntil: "networkidle" });
    expect(response?.status(), route.path).toBe(200);
    await expect(page).toHaveTitle(route.title);
    await expect(page.locator("h1")).toHaveText(route.heading);
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-sidebar",
      "open",
    );
    await expect(page.locator(".rail .nav-link")).toHaveText(NAV_LABELS);
    await expect(
      page.locator(".rail .nav-link[aria-current='page']"),
    ).toHaveText(route.heading);
    await expect(page.locator(".rail-group-label")).toHaveCount(0);
    await expect(page.locator(".topbar .picker-input")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(page.locator(".topbar .theme-toggle")).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test("overview shows the cohort key statistics, chart legends, and scope note", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const stats = page.locator(".stat-strip .stat-cell");
  await expect(stats).toHaveCount(5);
  const expectedStats = [
    ["71", "Total Students"],
    ["20", "Honors"],
    ["5", "Minors"],
    ["9.00", "Highest CGPA"],
    ["7.97", "Average CGPA"],
  ];
  for (const [index, [value, label]] of expectedStats.entries()) {
    await expect(stats.nth(index).locator(".stat-value")).toHaveText(value);
    await expect(stats.nth(index).locator(".stat-label")).toHaveText(label);
  }

  await page.getByRole("button", { name: "About these figures" }).click();
  await expect(page.locator(".info-tip-panel")).toContainText(
    "Active students only.",
  );
  await expect(page.locator(".info-tip-panel")).toContainText(
    "Detained students are excluded from every figure on this page.",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".info-tip-panel")).toHaveCount(0);

  const legends = page.locator(".chart-legend");
  const degreeLegend = legends.nth(0).locator("li");
  await expect(degreeLegend).toHaveCount(3);
  await expect(degreeLegend.nth(0).locator(".legend-label")).toHaveText(
    "FIRST CLASS WITH DISTINCTION",
  );
  await expect(degreeLegend.nth(0).locator(".legend-value")).toHaveText(
    "46 · 65%",
  );
  await expect(degreeLegend.nth(1).locator(".legend-label")).toHaveText(
    "FIRST CLASS",
  );
  await expect(degreeLegend.nth(1).locator(".legend-value")).toHaveText(
    "24 · 34%",
  );
  await expect(degreeLegend.nth(2).locator(".legend-label")).toHaveText(
    "SECOND CLASS",
  );
  await expect(degreeLegend.nth(2).locator(".legend-value")).toHaveText(
    "1 · 1.4%",
  );

  const gradeLegend = legends.nth(1).locator("li");
  await expect(gradeLegend).toHaveCount(6);
  await expect(gradeLegend.nth(0).locator(".legend-label")).toHaveText("A+");
  await expect(gradeLegend.nth(0).locator(".legend-value")).toHaveText(
    "673 · 16%",
  );
  await expect(gradeLegend.nth(1).locator(".legend-label")).toHaveText("A");
  await expect(gradeLegend.nth(1).locator(".legend-value")).toHaveText(
    "1103 · 26%",
  );
  await expect(gradeLegend.nth(5).locator(".legend-label")).toHaveText("E");
  await expect(gradeLegend.nth(5).locator(".legend-value")).toHaveText(
    "176 · 4.2%",
  );
  await expect(page.locator("canvas")).toHaveCount(3);
});

test("pages avoid implementation copy, breadcrumbs, and database details", async ({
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
    expect(
      await page.locator("nav[aria-label='Breadcrumb'], .breadcrumbs").count(),
      route,
    ).toBe(0);
    const text = await page.locator("body").innerText();
    expect(text, route).not.toContain("Results.db");
    expect(text, route).not.toContain("Database connected");
    expect(text, route).not.toContain("Read-only snapshot");
    expect(text, route).not.toContain("RESULTS_DB_PATH");
    expect(text, route).not.toContain("Database unavailable");
    expect(text, route).not.toContain("git lfs");
    expect(text, route).not.toContain("Individual");
  }
});

test("desktop sidebar starts open, collapses to an icon rail, and resets on reload", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const shell = page.locator(".app-shell");
  const rail = page.locator(".rail");

  await expect(shell).toHaveAttribute("data-sidebar", "open");
  const openWidth = await rail.evaluate(
    (element) => element.getBoundingClientRect().width,
  );
  expect(openWidth).toBeGreaterThan(200);

  const collapseButton = rail.locator(".brand-toggle");
  await expect(collapseButton).toHaveAttribute(
    "aria-label",
    "Collapse sidebar",
  );
  await collapseButton.click();

  await expect(shell).toHaveAttribute("data-sidebar", "collapsed");
  await expect(rail).toBeVisible();
  await expect(rail.locator(".brand-toggle")).toBeVisible();
  await expect(rail.locator(".brand-toggle")).toHaveAttribute(
    "aria-label",
    "Open sidebar",
  );
  await expect(rail.locator(".brand-copy")).toBeHidden();
  const collapsedWidth = await rail.evaluate(
    (element) => element.getBoundingClientRect().width,
  );
  expect(collapsedWidth).toBeLessThan(80);
  await expect(page.getByRole("link", { name: "Toppers" })).toBeVisible();

  await rail.locator(".brand-toggle").click();
  await expect(shell).toHaveAttribute("data-sidebar", "open");
  await expect(rail.locator(".brand-copy")).toBeVisible();

  await rail.locator(".brand-toggle").click();
  await expect(shell).toHaveAttribute("data-sidebar", "collapsed");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-sidebar",
    "open",
  );
});

test("dark mode is the default, theme toggle switches to light, persists across reloads, and returns to dark", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const html = page.locator("html");
  const toggle = page.locator(".topbar .theme-toggle");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light mode");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(() => localStorage.getItem("jntu-theme")),
  ).toBeNull();
  const darkBackground = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  const darkRail = await page
    .locator(".rail")
    .evaluate((element) => getComputedStyle(element).backgroundColor);

  await toggle.click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => localStorage.getItem("jntu-theme"))).toBe(
    "light",
  );
  const lightBackground = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  const lightRail = await page
    .locator(".rail")
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(lightBackground).not.toBe(darkBackground);
  expect(lightRail).not.toBe(darkRail);

  await page.goto("/semesters", { waitUntil: "networkidle" });
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.locator("h1")).toHaveText("Semesters");
  await expect(page.locator("canvas")).toHaveCount(4);
  await page.reload({ waitUntil: "networkidle" });
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-sidebar",
    "open",
  );
  await expect(page.locator(".topbar .theme-toggle")).toHaveAttribute(
    "aria-label",
    "Switch to dark mode",
  );

  await page.locator(".topbar .theme-toggle").click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("jntu-theme"))).toBe(
    "dark",
  );
  await expect(page.locator(".topbar .theme-toggle")).toHaveAttribute(
    "aria-label",
    "Switch to light mode",
  );
});

test("/students redirects to the first active student and marks Student Record as current", async ({
  page,
}) => {
  await page.goto("/students", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/students\/21VV1A1201$/);
  await expect(page.locator("h1")).toHaveText("AARI ESWAR");
  await expect(page).toHaveTitle("AARI ESWAR · JNTU Dashboard");
  await expect(page.locator(".rail .nav-link[aria-current='page']")).toHaveText(
    "Student Record",
  );
});

test("unknown and detained students return 404 with a plain explanation", async ({
  page,
}) => {
  for (const ticket of ["21VV1A1211", "DOES-NOT-EXIST"]) {
    const response = await page.goto(`/students/${ticket}`, {
      waitUntil: "networkidle",
    });
    expect(response?.status(), ticket).toBe(404);
    await expect(page).toHaveTitle("Record not found · JNTU Dashboard");
    await expect(page.locator("h1")).toHaveText("Record not found");
    await expect(page.locator(".state-card")).toContainText(
      "This roll number is not an active student record.",
    );
    await expect(
      page.getByRole("link", { name: "Back to Overview" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Open a student record" }),
    ).toBeVisible();
  }

  const unknownRoute = await page.goto("/does-not-exist", {
    waitUntil: "networkidle",
  });
  expect(unknownRoute?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("Record not found");
});

test("security headers and photo API behave as expected", async ({
  request,
}) => {
  const pageResponse = await request.get("/");
  expect(pageResponse.status()).toBe(200);
  expect(pageResponse.headers()["x-content-type-options"]).toBe("nosniff");
  expect(pageResponse.headers()["x-frame-options"]).toBe("DENY");
  expect(pageResponse.headers()["referrer-policy"]).toBe(
    "strict-origin-when-cross-origin",
  );
  expect(pageResponse.headers()["permissions-policy"]).toBe(
    "camera=(), microphone=(), geolocation=()",
  );
  expect(pageResponse.headers()["x-powered-by"]).toBeUndefined();

  const photo = await request.get("/api/students/21VV1A1201/photo");
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toBe("image/jpeg");
  expect((await photo.body()).subarray(0, 2)).toEqual(
    Buffer.from([0xff, 0xd8]),
  );

  const missing = await request.get("/api/students/DOES-NOT-EXIST/photo");
  expect(missing.status()).toBe(404);
});

test("pages do not overflow horizontally across desktop and mobile widths", async ({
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
  for (const width of [1440, 1100, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("h1");
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth - doc.clientWidth;
      });
      expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});
