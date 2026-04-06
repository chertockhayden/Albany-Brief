import { createHash } from "node:crypto";

export function hashAddress(address: string) {
  return createHash("sha256").update(address.trim().toLowerCase()).digest("hex");
}
