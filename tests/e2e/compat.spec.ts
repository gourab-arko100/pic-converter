import { test, expect } from "@playwright/test";
test("browser smoke converts PNG locally at its current viewport", async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  const remote: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      new URL(r.url()).origin !== new URL(baseURL!).origin
    )
      remote.push(r.url());
  });
  await page.goto("/convert");
  await page
    .getByLabel("Choose image files")
    .setInputFiles("tests/fixtures/metadata.jpg");
  await expect(
    page.getByRole("list", { name: "Image queue" }).getByText(/· Ready$/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Lossless verified", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  expect(remote).toEqual([]);
});
