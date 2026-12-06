const protectedChunks = new Set([
  "iCCP",
  "sRGB",
  "gAMA",
  "cHRM",
  "cICP",
  "mDCv",
  "cLLi",
  "eXIf",
  "acTL",
]);
function protection(bytes: ArrayBuffer) {
  const v = new DataView(bytes),
    b = new Uint8Array(bytes);
  const data: { tag: string; bytes: Uint8Array }[] = [];
  for (let p = 8; p + 12 <= b.length; ) {
    const n = v.getUint32(p),
      end = p + 12 + n;
    if (end > b.length) throw new Error("Invalid PNG chunk.");
    const tag = String.fromCharCode(...b.subarray(p + 4, p + 8));
    if (protectedChunks.has(tag))
      data.push({ tag, bytes: b.subarray(p + 8, end - 4) });
    if (tag === "IEND") return { depth: b[24], data };
    p = end;
  }
  throw new Error("Incomplete PNG container.");
}
export function supportsNativeOptimization(bytes: ArrayBuffer) {
  return !protection(bytes).data.some(({ tag }) => tag === "acTL");
}
export function preservesPngColor(input: ArrayBuffer, output: ArrayBuffer) {
  const a = protection(input),
    b = protection(output);
  return (
    a.depth === b.depth &&
    a.data.length === b.data.length &&
    a.data.every((left, index) => {
      const right = b.data[index];
      return (
        left.tag === right.tag &&
        left.bytes.length === right.bytes.length &&
        left.bytes.every((byte, i) => byte === right.bytes[i])
      );
    })
  );
}
