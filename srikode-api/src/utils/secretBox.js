import crypto from "crypto";
import { JWT_SECRET } from "../config/envConfig.js";

// Encrypts platform tokens before they are stored in MongoDB (AES-256-GCM).
// Key: SOCIAL_SECRET_KEY if set, else derived from JWT_SECRET. Changing it means re-entering the tokens.
const key = () => {
  const source = process.env.SOCIAL_SECRET_KEY || JWT_SECRET;
  if (!source) throw new Error("Set SOCIAL_SECRET_KEY (or JWT_SECRET) to store social media tokens.");
  return crypto.createHash("sha256").update(`srikode-social:${source}`).digest();
};

export const sealSecret = (value) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
};

export const openSecret = (sealed) => {
  if (!sealed) return null;
  const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8"));
};
