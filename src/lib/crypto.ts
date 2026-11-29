import { createHash, randomBytes } from "node:crypto";
import { uuidv7 } from "uuidv7";

/** Time-ordered UUID for primary keys: index-friendly, reveals nothing sequential. */
export const newId = (): string => uuidv7();

/** 256-bit URL-safe random token for sessions and capability links. */
export const newToken = (): string => randomBytes(32).toString("base64url");

/** Tokens are stored only as SHA-256 hashes, so a database leak does not leak usable tokens. */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
