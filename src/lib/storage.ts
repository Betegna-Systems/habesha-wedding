import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Object storage behind one small interface.
 * - STORAGE_DRIVER=local (default in development): files under STORAGE_DIR (./storage).
 * - STORAGE_DRIVER=s3: any S3-compatible service (Cloudflare R2, AWS S3, or a self-hosted one).
 * Objects are private; the app serves them after an access check (src/app/media).
 */
export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  deleteMany(keys: string[]): Promise<void>;
}

const SAFE_KEY = /^[a-z0-9][a-z0-9/_.-]{0,250}$/;
function checkKey(key: string) {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new Error(`Unsafe storage key: ${key}`);
}

class LocalStorage implements Storage {
  constructor(private root: string) {}
  private file(key: string) {
    checkKey(key);
    return path.join(/* turbopackIgnore: true */ this.root, key);
  }
  async put(key: string, body: Buffer) {
    const f = this.file(key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, body);
  }
  async get(key: string) {
    try {
      return await readFile(this.file(key));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
  async deleteMany(keys: string[]) {
    await Promise.all(keys.map((k) => rm(this.file(k), { force: true })));
  }
}

class S3Storage implements Storage {
  constructor(
    private client: S3Client,
    private bucket: string,
  ) {}
  async put(key: string, body: Buffer, contentType: string) {
    checkKey(key);
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }
  async get(key: string) {
    checkKey(key);
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return Buffer.from(await res.Body!.transformToByteArray());
    } catch (e) {
      const name = (e as { name?: string }).name;
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw e;
    }
  }
  async deleteMany(keys: string[]) {
    if (keys.length === 0) return;
    keys.forEach(checkKey);
    await this.client.send(new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: keys.map((Key) => ({ Key })) } }));
  }
}

export function createStorage(env: Record<string, string | undefined> = process.env): Storage {
  if (env.STORAGE_DRIVER === "s3") {
    const required = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY", "S3_SECRET_KEY"] as const;
    for (const k of required) if (!env[k]) throw new Error(`${k} is required when STORAGE_DRIVER=s3`);
    const client = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION ?? "us-east-1",
      forcePathStyle: true, // most self-hosted S3 services need path-style URLs
      credentials: { accessKeyId: env.S3_ACCESS_KEY!, secretAccessKey: env.S3_SECRET_KEY! },
    });
    return new S3Storage(client, env.S3_BUCKET!);
  }
  // Serverless file systems are read-only or wiped between requests: photos would vanish.
  if (env.VERCEL) throw new Error("On Vercel, set STORAGE_DRIVER=s3 and the S3_* variables (e.g. Cloudflare R2). Local storage can't keep files there.");
  // Runtime path (env), not a build-time asset: keep the bundler from tracing the whole project.
  return new LocalStorage(path.resolve(/* turbopackIgnore: true */ env.STORAGE_DIR ?? "storage"));
}

let instance: Storage | undefined;
export const storage = () => (instance ??= createStorage());
