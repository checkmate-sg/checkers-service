// src/lib/verifyInitData.ts
import crypto from "crypto";

const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;

type VerifiedTelegramData = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  [key: string]: any;
};

export function verifyTelegramInitData(initData: string, botToken: string): VerifiedTelegramData {
  console.log("[VerifyTelegram] Starting verification process");

  // For Telegram Web Apps, use "WebAppData" as the constant string
  const secret = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();

  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get("hash");
  if (!hash) {
    console.error("[VerifyTelegram] Missing hash in initData");
    throw new Error("Missing hash in initData");
  }

  urlParams.delete("hash");

  // Sort parameters alphabetically by key
  const sorted = [...urlParams.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const hmac = crypto.createHmac("sha256", secret).update(sorted).digest("hex");

  if (hmac !== hash) {
    // Never log initData or its hash: together they can be replayed to sign in.
    console.error("[VerifyTelegram] Hash mismatch");
    throw new Error("Invalid initData signature");
  }

  console.log("[VerifyTelegram] Signature verification successful");

  // auth_date is always present in genuine initData and is covered by the signature
  const authDate = Number(urlParams.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > MAX_AUTH_AGE_SECONDS) {
    console.error("[VerifyTelegram] initData is missing auth_date or has expired");
    throw new Error("Expired initData");
  }

  // Parse the user data from the 'user' parameter
  const userParam = urlParams.get("user");
  if (!userParam) {
    console.error("[VerifyTelegram] Missing user data in initData");
    throw new Error("Missing user data in initData");
  }

  let userData;
  try {
    userData = JSON.parse(userParam);
  } catch {
    console.error("[VerifyTelegram] Error parsing user data");
    throw new Error("Invalid user data format in initData");
  }

  if (!userData.id) {
    console.error("[VerifyTelegram] Missing user ID in parsed data");
    throw new Error("Missing user ID in Telegram data");
  }

  console.log("[VerifyTelegram] Verification complete");

  return {
    ...userData,
    id: Number(userData.id), // Ensure ID is a number
  };
}
