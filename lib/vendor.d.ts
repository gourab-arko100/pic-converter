declare module "utif" {
  interface Page {
    t256: number[];
    t257: number[];
  }
  const tiff: {
    decode: (buffer: ArrayBuffer) => Page[];
    decodeImage: (buffer: ArrayBuffer, page: Page) => void;
    toRGBA8: (page: Page) => Uint8Array;
  };
  export default tiff;
}
