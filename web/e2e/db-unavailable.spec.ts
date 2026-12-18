import { expect, test } from "@playwright/test";

const DOWN_URL = "http://127.0.0.1:3211";

test.describe("results unavailable state", () => {
  test("data routes show a friendly unavailable state without implementation details", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    for (const route of [
      "/",
      "/toppers",
      "/semesters",
      "/subjects",
      "/cohorts",
      "/students",
      "/students/21VV1A1201",
    ]) {
      const response = await page.goto(`${DOWN_URL}${route}`, {
        waitUntil: "networkidle",
      });
      expect(response?.status(), route).toBe(200);
      await expect(page.locator("h1"), route).toHaveText("Results unavailable");
      await expect(page.locator(".state-card"), route).toContainText(
        "Try again in a moment.",
      );
      await expect(page.locator(".state-card"), route).not.toContainText(
        "e2e-missing-results.db",
      );
      await expect(page.locator(".state-card"), route).not.toContainText(
        "RESULTS_DB_PATH",
      );
      await expect(
        page.getByRole("button", { name: "Try again" }),
      ).toBeVisible();
      await expect(page.locator(".app-shell")).toHaveAttribute(
        "data-sidebar",
        "open",
      );
      const bodyText = await page.locator("body").innerText();
      expect(bodyText, route).not.toContain("Results.db");
      expect(bodyText, route).not.toContain("Database");
      expect(bodyText, route).not.toContain("git lfs");
    }

    expect(errors).toEqual([]);
  });

  test("picker explains that no active records are available", async ({
    page,
  }) => {
    await page.goto(`${DOWN_URL}/`, { waitUntil: "networkidle" });
    const input = page.locator(".topbar .picker-input");
    await input.focus();
    await expect(page.locator(".picker-list-head")).toContainText("0 results");
    await expect(page.locator(".picker-empty")).toContainText(
      "No active student records are available to search.",
    );
    await input.fill("aari");
    await expect(page.locator(".picker-empty")).toContainText(
      "No active student matches “aari”",
    );
  });

  test("retry re-runs the request and keeps the unavailable state when the data is still missing", async ({
    page,
  }) => {
    await page.goto(`${DOWN_URL}/toppers`, { waitUntil: "networkidle" });
    const retry = page.getByRole("button", { name: "Try again" });
    await retry.click();
    await expect(page.locator("h1")).toHaveText("Results unavailable");
    await expect(retry).toBeEnabled();
    await expect(page.locator(".state-card")).toContainText(
      "Try again in a moment.",
    );
  });

  test("photo endpoint answers 503", async ({ request }) => {
    const response = await request.get(
      `${DOWN_URL}/api/students/21VV1A1201/photo`,
    );
    expect(response.status()).toBe(503);
    expect(await response.text()).toContain("unavailable");
  });
});
