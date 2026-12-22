/** Real, decodable test images without an image library: a 1x1 BMP that `Bun.Image` stretches to the wanted size. */

/** A PNG of one colour (`0xRRGGBB`). */
export async function solidPng(width: number, height: number, colour = 0xc0553a): Promise<Uint8Array> {
  const bmp = new DataView(new ArrayBuffer(58));
  bmp.setUint16(0, 0x424d); // "BM"
  bmp.setUint32(2, 58, true); // file size
  bmp.setUint32(10, 54, true); // offset of the pixel
  bmp.setUint32(14, 40, true); // BITMAPINFOHEADER
  bmp.setInt32(18, 1, true); // width
  bmp.setInt32(22, 1, true); // height
  bmp.setUint16(26, 1, true); // planes
  bmp.setUint16(28, 24, true); // bits per pixel
  bmp.setUint32(34, 4, true); // size of the (padded) row
  bmp.setUint8(54, colour & 0xff); // B, G, R
  bmp.setUint8(55, (colour >> 8) & 0xff);
  bmp.setUint8(56, (colour >> 16) & 0xff);
  return await new Bun.Image(new Uint8Array(bmp.buffer)).resize(width, height, { fit: "fill" }).png().bytes();
}
