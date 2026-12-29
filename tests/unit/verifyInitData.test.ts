import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { verifyTelegramInitData } from "@/lib/verifyInitData";

const BOT_TOKEN = "test-token";
const HOUR = 60 * 60;

const signedInitData = (ageSeconds?: number) => {
  const params = new URLSearchParams();
  if (ageSeconds !== undefined) {
    params.set("auth_date", String(Math.floor(Date.now() / 1000) - ageSeconds));
  }
  params.set("user", JSON.stringify({ id: 1 }));
  const data = [...params.entries()].map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  params.set("hash", crypto.createHmac("sha256", secret).update(data).digest("hex"));
  return params.toString();
};

describe("verifyTelegramInitData() age limit", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("accepts data under 24 hours old", () => {
    expect(verifyTelegramInitData(signedInitData(23 * HOUR), BOT_TOKEN).id).toBe(1);
  });

  it.each([
    ["older than 24 hours", 25 * HOUR],
    ["without a date", undefined],
  ])("rejects data %s", (_, age) => {
    expect(() => verifyTelegramInitData(signedInitData(age), BOT_TOKEN)).toThrow(
      "Expired initData"
    );
  });
});
