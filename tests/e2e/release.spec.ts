import { test, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { detect } from "../../lib/image";

const pick = (
  page: import("@playwright/test").Page,
  files: string | string[],
) => page.getByLabel("Choose image files").setInputFiles(files);
const fixture = "tests/fixtures/metadata.jpg";

test("heatmap is generated from actual pixels and exports a PNG", async ({
  page,
}) => {
  await page.goto("/compare");
  await pick(page, [fixture, fixture]);
  await expect(page.getByText("Ready", { exact: false })).toHaveCount(2);
  await page
    .getByRole("combobox", { name: "Comparison view" })
    .selectOption("heatmap");
  const map = page.getByAltText("Pixel difference heatmap");
  await expect(map).toBeVisible();
  const rgba = await map.evaluate(async (img) => {
    await (img as HTMLImageElement).decode();
    const c = document.createElement("canvas");
    c.width = 1;
    c.height = 1;
    const context = c.getContext("2d")!;
    context.drawImage(img as HTMLImageElement, 0, 0);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  });
  expect(rgba).toEqual([20, 28, 38, 255]);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download heatmap PNG" }).click(),
  ]);
  expect(
    detect(Uint8Array.from(await readFile((await download.path())!)).buffer),
  ).toBe("png");
});
test("maximum JPEG uses equal sampling factors and byte-preserving mode keeps the input", async ({
  page,
}) => {
  await page.goto("/convert");
  await pick(page, fixture);
  await expect(page.getByText("Ready", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Maximum Quality" }).click();
  await page.getByLabel("Output format").selectOption("jpg");
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Complete", { exact: false }).first(),
  ).toBeVisible();
  const [first] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download metadata.jpg" }).click(),
  ]);
  const jpeg = await readFile((await first.path())!);
  const sof = jpeg.findIndex(
    (x, i) => x === 255 && [192, 193, 194].includes(jpeg[i + 1]),
  );
  expect(sof).toBeGreaterThan(0);
  expect([jpeg[sof + 11], jpeg[sof + 14], jpeg[sof + 17]]).toEqual([
    17, 17, 17,
  ]);
  await page.getByLabel("Keep original bytes when the format matches").check();
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Original bytes preserved", { exact: true }),
  ).toBeVisible();
  const [second] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download metadata.jpg" }).click(),
  ]);
  expect(await readFile((await second.path())!)).toEqual(
    await readFile(fixture),
  );
});
test("basic Canvas fallback can convert without OffscreenCanvas", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "OffscreenCanvas", { value: undefined });
  });
  await page.goto("/convert");
  await pick(page, fixture);
  await expect(page.getByText("Ready", { exact: false })).toBeVisible();
  await page
    .getByRole("button", { name: "Convert image", exact: true })
    .click();
  await expect(
    page.getByText("Lossless verified", { exact: true }),
  ).toBeVisible();
});
test("ZIP disambiguates duplicate filenames", async ({ page }) => {
  await page.goto("/batch");
  await pick(page, [fixture, fixture]);
  await expect(page.getByText("Ready", { exact: false })).toHaveCount(2);
  await page.getByRole("button", { name: "Convert 2 images" }).click();
  await expect(page.getByText(/· Complete$/)).toHaveCount(2);
  const [archive] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download ZIP" }).click(),
  ]);
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await readFile((await archive.path())!));
  expect(Object.keys(zip.files)).toEqual(["metadata.png", "metadata-2.png"]);
  for (const name of Object.keys(zip.files))
    expect(detect(await zip.files[name].async("arraybuffer"))).toBe("png");
});

test("GPS can be removed while camera tags and display orientation survive", async ({
  page,
}) => {
  await page.goto("/metadata");
  await pick(page, "tests/fixtures/gps-oriented.jpg");
  await expect(
    page.getByText("Synthetic camera", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Latitude", { exact: true })).toBeVisible();
  await page.getByLabel("Removal options").selectOption("gps");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download sanitized copy" }).click(),
  ]);
  await expect(page.getByText("EXIF GPS", { exact: true })).toBeVisible();
  const bytes = await readFile((await file.path())!);
  await page.reload();
  await page
    .getByLabel("Choose image files")
    .setInputFiles({
      name: "clean.jpg",
      mimeType: "image/jpeg",
      buffer: bytes,
    });
  await expect(
    page.getByText("Synthetic camera", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("32 × 48 · Ready", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("Latitude", { exact: true })).toHaveCount(0);
});
test("PNG compression retains the source ICC chunk and 16-bit samples", async ({
  page,
}) => {
  await page.goto("/compress");
  await pick(page, "tests/fixtures/color-16.png");
  await expect(
    page.getByText("sRGB synthetic · 16 bits", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Compress image", exact: true })
    .click();
  await expect(page.getByText(/· Complete$/)).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download color-16.png" }).click(),
  ]);
  const result = await readFile((await file.path())!);
  const source = await readFile("tests/fixtures/color-16.png");
  const icc = (data: Buffer) => {
    const at = data.indexOf("iCCP");
    expect(at).toBeGreaterThan(0);
    return data.subarray(at, at + 4 + data.readUInt32BE(at - 4));
  };
  expect(result[24]).toBe(16);
  expect(icc(result)).toEqual(icc(source));
});
test("8K input is inspected at its original dimensions with a memory notice", async ({
  page,
}) => {
  await page.goto("/convert");
  await pick(page, "tests/fixtures/solid-8k.png");
  await expect(
    page.getByText("7680 × 4320 · Ready", { exact: false }),
  ).toBeVisible({ timeout: 25000 });
  await expect(
    page.getByText("This large image may take longer", { exact: false }),
  ).toBeVisible();
});
test("service-worker update waits for user confirmation", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  const stamp = "public/sw-release.js",
    previous = await readFile(stamp, "utf8");
  try {
    await writeFile(stamp, 'self.PIC_RELEASE = "playwright-update";\n');
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await expect(
      page.getByRole("button", { name: "Update and reload" }),
    ).toBeVisible({ timeout: 12000 });
    const old = previous.match(/"([^"]+)"/)?.[1];
    expect(await page.evaluate(() => caches.keys())).toContain(
      "pic-converter-" + old,
    );
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", { name: "Update and reload" }).click(),
    ]);
    await expect
      .poll(() => page.evaluate(() => caches.keys()))
      .toEqual(["pic-converter-playwright-update"]);
  } finally {
    await writeFile(stamp, previous);
  }
});
