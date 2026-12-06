import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { detect } from "../../lib/image";
async function fixture(
  page: Page,
  kind = "png",
  width = 64,
  height = 48,
  transparent = true,
) {
  return Buffer.from(
    await page.evaluate(
      ({ kind, width, height, transparent }) => {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        const x = c.getContext("2d")!,
          g = x.createLinearGradient(0, 0, width, height);
        g.addColorStop(0, "#087a64");
        g.addColorStop(1, "#f8ad23");
        x.fillStyle = g;
        x.fillRect(0, 0, width, height);
        x.font = "9px sans-serif";
        x.fillStyle = "#fff";
        x.fillText("Pic Converter", 2, 12);
        for (let i = 0; i < 24; i += 2) x.fillRect(i, height / 2, 1, 8);
        if (transparent) x.clearRect(0, height - 8, 12, 8);
        return Array.from(
          atob(c.toDataURL("image/" + kind).split(",")[1]),
          (b) => b.charCodeAt(0),
        );
      },
      { kind, width, height, transparent },
    ),
  );
}
async function load(
  page: Page,
  kind = "png",
  width = 64,
  height = 48,
  transparent = true,
) {
  const buffer = await fixture(page, kind, width, height, transparent);
  await page
    .getByLabel("Choose image files")
    .setInputFiles({
      name: "fixture." + kind,
      mimeType: "image/" + kind,
      buffer,
    });
  await expect(page.getByText("Ready", { exact: false }).first()).toBeVisible();
}
for (const [input, output, mode] of [
  ["png", "jpg", "Maximum Quality"],
  ["jpeg", "png", "Verified Lossless"],
  ["png", "webp", "Verified Lossless"],
  ["webp", "png", "Verified Lossless"],
  ["png", "avif", "Maximum Quality"],
  ["png", "bmp", "Maximum Quality"],
  ["png", "ico", "Maximum Quality"],
] as const) {
  test(
    input + " to " + output + " has the selected file signature",
    async ({ page }) => {
      await page.goto("/");
      await load(page, input);
      await page.getByRole("button", { name: mode }).click();
      await page.getByLabel("Output format").selectOption(output);
      if (output === "jpg") await page.getByLabel("Background").fill("#00ff00");
      await page
        .getByRole("button", { name: "Convert image", exact: true })
        .click();
      if (mode === "Verified Lossless")
        await expect(
          page.getByText("Lossless verified", { exact: true }),
        ).toBeVisible();
      await expect(page.getByText("64 × 48 → 64 × 48")).toBeVisible();
      const pending = page.waitForEvent("download");
      await page
        .getByRole("button", { name: "Download fixture." + input, exact: true })
        .click();
      const download = await pending;
      const bytes = await readFile((await download.path())!);
      expect(detect(Uint8Array.from(bytes).buffer)).toBe(output);
    },
  );
}
test("crop and resize export requested dimensions", async ({ page }) => {
  await page.goto("/crop");
  await load(page);
  await page.getByLabel("width (%)").fill("50");
  await page.getByRole("button", { name: "Crop image", exact: true }).click();
  await expect(page.getByText("64 × 48 → 32 × 48")).toBeVisible();
  await page.goto("/resize");
  await load(page, "png", 2200, 1300);
  await page.getByLabel("Scale percentage").fill("50");
  await page.getByRole("button", { name: "Resize image", exact: true }).click();
  await expect(page.getByText("2200 × 1300 → 1100 × 650")).toBeVisible();
});
test("batch handles malformed input and downloads successful images as ZIP", async ({
  page,
}) => {
  await page.goto("/batch");
  const png = await fixture(page);
  await page.getByLabel("Choose image files").setInputFiles([
    { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("bad") },
    { name: "a.png", mimeType: "image/png", buffer: png },
    { name: "b.png", mimeType: "image/png", buffer: png },
  ]);
  await expect(
    page.getByText("Unrecognized or invalid image signature."),
  ).toBeVisible();
  await expect(page.getByText("Ready", { exact: false })).toHaveCount(2);
  await page.getByRole("button", { name: "Convert 2 images" }).click();
  await expect(
    page
      .getByText("Complete", { exact: false })
      .filter({ hasText: "Complete" })
      .first(),
  ).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP" }).click();
  const d = await pending;
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await readFile((await d.path())!));
  expect(Object.keys(zip.files)).toEqual(["a.png", "b.png"]);
});
test("mobile navigation and theme persistence", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Theme", { exact: true }).selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Theme", { exact: true }).selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("offline conversion works after the worker and codec have been cached", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await load(page);
  await page.getByLabel("Output format").selectOption("webp");
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Lossless verified", { exact: true }),
  ).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Offline", { exact: true })).toBeVisible();
  await load(page);
  await page.getByLabel("Output format").selectOption("webp");
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Lossless verified", { exact: true }),
  ).toBeVisible();
});
