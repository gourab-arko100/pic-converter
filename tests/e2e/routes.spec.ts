import { expect, test } from "@playwright/test";
import { tools } from "../../lib/tools";

test("all requested routes return production HTML", async ({ request }) => {
  for (const route of [
    "/",
    "/robots.txt",
    "/sitemap.xml",
    ...tools.map(([id]) => "/" + id),
  ]) {
    const response = await request.get(route);
    expect(response.ok(), route).toBe(true);
    if (!route.includes("."))
      expect(await response.text()).toContain("Pic Converter");
  }
});
test("comparison inspects actual image pixels at full resolution", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/compare");
  await page
    .getByLabel("Choose image files")
    .setInputFiles([
      "tests/fixtures/metadata.jpg",
      "tests/fixtures/metadata.jpg",
    ]);
  await expect(page.getByText("Ready", { exact: false })).toHaveCount(2);
  await page.getByRole("button", { name: "Analyze images" }).click();
  await expect(
    page.getByText("Exact pixel match", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Actual pixels" }).click();
  await expect(page.getByAltText("Original preview")).toBeVisible();
  await page
    .getByAltText("Original preview")
    .click({ position: { x: 10, y: 10 }, force: true });
  await expect(page.getByText(/Source pixel 10, 10 · RGBA/)).toBeVisible();
  expect(errors).toEqual([]);
});
