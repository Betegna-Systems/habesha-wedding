import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import S3rver from "s3rver";
import { createStorage, type Storage } from "@/lib/storage";

const tmp = () => mkdtempSync(path.join(tmpdir(), "st-"));

async function contract(s: Storage) {
  await s.put("weddings/abc/photo-600.webp", Buffer.from("hello"), "image/webp");
  expect((await s.get("weddings/abc/photo-600.webp"))?.toString()).toBe("hello");
  expect(await s.get("weddings/abc/missing.webp")).toBeNull();
  await s.deleteMany(["weddings/abc/photo-600.webp"]);
  expect(await s.get("weddings/abc/photo-600.webp")).toBeNull();
  await expect(s.put("../escape.txt", Buffer.from("x"), "text/plain")).rejects.toThrow(/Unsafe/);
  await expect(s.get("weddings/../../etc/passwd")).rejects.toThrow(/Unsafe/);
}

describe("local storage driver", () => {
  it("meets the storage contract", async () => contract(createStorage({ STORAGE_DRIVER: "local", STORAGE_DIR: tmp() })));
});

describe("S3 storage driver (against s3rver, an S3-compatible test server)", () => {
  let server: S3rver;
  beforeAll(async () => {
    server = new S3rver({ port: 4569, address: "127.0.0.1", silent: true, directory: tmp(), configureBuckets: [{ name: "media", configs: [] }] });
    await server.run();
  });
  afterAll(async () => server.close());

  it("meets the storage contract", async () =>
    contract(
      createStorage({
        STORAGE_DRIVER: "s3",
        S3_ENDPOINT: "http://127.0.0.1:4569",
        S3_BUCKET: "media",
        S3_ACCESS_KEY: "S3RVER",
        S3_SECRET_KEY: "S3RVER",
      }),
    ));

  it("fails fast when configuration is missing", () => {
    expect(() => createStorage({ STORAGE_DRIVER: "s3" })).toThrow(/S3_ENDPOINT/);
  });
});
