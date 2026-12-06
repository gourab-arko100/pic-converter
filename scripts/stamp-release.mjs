import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
await mkdir("public", { recursive: true });
await writeFile(
  "public/sw-release.js",
  "self.PIC_RELEASE = " + JSON.stringify(randomUUID()) + ";\n",
);
