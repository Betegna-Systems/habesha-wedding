import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { InvalidImageError, processPhoto } from "./process";

/** A phone-like JPEG: 3000x2000 stored landscape, EXIF says "rotate 90°", with GPS metadata. */
async function phonePhoto() {
  return sharp({ create: { width: 3000, height: 2000, channels: 3, background: { r: 200, g: 120, b: 80 } } })
    .jpeg()
    .withMetadata({ orientation: 6, exif: { IFD0: { Make: "PhoneCo", Model: "X1" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "9/1 1/1 0/1" } } })
    .toBuffer();
}

describe("processPhoto", () => {
  it("applies EXIF rotation, crops, resizes to WebP variants and strips metadata", async () => {
    const input = await phonePhoto();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    // After rotation the image is 2000 wide x 3000 tall; take a 4:5 crop.
    const out = await processPhoto(input, { x: 100, y: 200, width: 1600, height: 2000 });
    expect(out.width).toBe(1200);
    expect(out.height).toBe(1500);
    for (const v of out.variants) {
      const m = await sharp(v.data).metadata();
      expect(m.format).toBe("webp");
      expect(m.exif).toBeUndefined();
      expect(m.width).toBe(v.width);
    }
  });

  it("clamps a crop that runs past the edge", async () => {
    const input = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#fff" } }).png().toBuffer();
    const out = await processPhoto(input, { x: 400, y: 500, width: 4000, height: 5000 });
    expect(out.width).toBe(400);
  });

  it("rejects things that are not images, and degenerate crops", async () => {
    await expect(processPhoto(Buffer.from("<svg onload=alert(1)>"))).rejects.toBeInstanceOf(InvalidImageError);
    await expect(processPhoto(Buffer.from("GIF89a fake"))).rejects.toBeInstanceOf(InvalidImageError);
    const png = await sharp({ create: { width: 300, height: 300, channels: 3, background: "#000" } }).png().toBuffer();
    await expect(processPhoto(png, { x: 0, y: 0, width: 10, height: 10 })).rejects.toBeInstanceOf(InvalidImageError);
  });

  it("refuses SVG even though the decoder can read it", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200"/></svg>');
    await expect(processPhoto(svg)).rejects.toBeInstanceOf(InvalidImageError);
  });
});
