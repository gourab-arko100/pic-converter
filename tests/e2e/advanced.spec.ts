import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
const fixture = (name: string) => resolve("tests/fixtures", name);

for (const [format, dims] of [
  ["pattern.heic", "48 × 32"],
  ["pattern.tiff", "48 × 32"],
  ["oriented.jpg", "32 × 48"],
] as const) {
  test(format + " imports at the expected dimensions", async ({ page }) => {
    await page.goto("/convert");
    await page.getByLabel("Choose image files").setInputFiles(fixture(format));
    await expect(
      page.getByText(dims + " · Ready", { exact: false }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Convert image", exact: true })
      .click();
    await expect(
      page.getByText(dims + " → " + dims, { exact: true }),
    ).toBeVisible();
  });
}
test("OxiPNG optimization retains exact rendered pixels", async ({ page }) => {
  await page.goto("/compress");
  await page
    .getByLabel("Choose image files")
    .setInputFiles(fixture("metadata.jpg"));
  await expect(page.getByText("Ready", { exact: false })).toBeVisible();
  await page
    .getByRole("button", { name: "Compress image", exact: true })
    .click();
  await expect(
    page.getByText("Lossless verified", { exact: true }),
  ).toBeVisible();
});
test("metadata manager removes actual camera tags without re-encoding", async ({
  page,
}) => {
  await page.goto("/metadata");
  await page
    .getByLabel("Choose image files")
    .setInputFiles(fixture("metadata.jpg"));
  await expect(
    page.getByText("Pic Converter Test", { exact: true }),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download sanitized copy" }).click();
  const result = await readFile((await (await pending).path())!);
  const input = await readFile(fixture("metadata.jpg"));
  expect(result.includes(Buffer.from("Pic Converter Test"))).toBe(false);
  const sos = Buffer.from([255, 218]);
  expect(result.subarray(result.indexOf(sos))).toEqual(
    input.subarray(input.indexOf(sos)),
  );
});
test("SVG removes external references and rasterizes local content", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (r) => requested.push(r.url()));
  await page.goto("/convert");
  await page
    .getByLabel("Choose image files")
    .setInputFiles({
      name: "art.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><image href="https://invalid.example/test.png"/><script>alert(1)</script><rect width="48" height="32" fill="#087a64"/></svg>',
      ),
    });
  await expect(
    page.getByText("48 × 32 · Ready", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Lossless verified", { exact: true }),
  ).toBeVisible();
  expect(requested.some((url) => url.includes("invalid.example"))).toBe(false);
});
test("cancel terminates a conversion waiting for WASM", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  let hit!: () => void;
  const request = new Promise<void>((resolve) => {
    hit = resolve;
  });
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/*mozjpeg*wasm", async (route) => {
    hit();
    await blocked;
    await route.abort().catch(() => {});
  });
  try {
    await page.goto("/convert");
    await page
      .getByLabel("Choose image files")
      .setInputFiles(fixture("metadata.jpg"));
    await expect(page.getByText("Ready", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Maximum Quality" }).click();
    await page.getByLabel("Output format").selectOption("jpg");
    await page
      .getByRole("button", { name: "Convert image", exact: true })
      .click();
    await request;
    await page.getByRole("button", { name: "Cancel processing" }).click();
    await expect(page.getByText("Cancelled", { exact: false })).toBeVisible();
  } finally {
    release();
    await context.close();
  }
});
