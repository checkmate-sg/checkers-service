import crypto from "crypto";
import { BotError, GrammyError, HttpError } from "grammy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PreviousDistributor } from "@/shared/helpers/distributor/prev";
import { describeError, summariseQuery } from "@/shared/utils/logging";
import { verifyTelegramInitData } from "@/lib/verifyInitData";
import { sendOTP } from "../../workers/checkers-webhook-service/src/otp";

const PHONE = "6591234567";
const TELEGRAM_ID = "123456789";
const NAME = "Jane Tan";
const BOT_TOKEN = "test-token";

let logged: string[];

beforeEach(() => {
  logged = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args) => {
      logged.push(JSON.stringify(args));
    });
  }
});

afterEach(() => vi.restoreAllMocks());

const signInitData = (hash?: string) => {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: Number(TELEGRAM_ID), first_name: NAME }),
  });
  const data = [...params.entries()].map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const signature = hash ?? crypto.createHmac("sha256", secret).update(data).digest("hex");
  params.set("hash", signature);
  return { initData: params.toString(), signature };
};

const expectNotLogged = (...values: string[]) => {
  const output = logged.join("\n");
  for (const value of values) expect(output).not.toContain(value);
};

describe("personal details stay out of logs", () => {
  it.each([
    ["delivered", vi.fn().mockResolvedValue({ message_id: 1 }), "COMPLETED"],
    ["rolled back", vi.fn().mockRejectedValue(new Error("blocked")), "ROLLED_BACK"],
  ])("distribute() reports only IDs and status when %s", async (_, sendMessage, status) => {
    const checker = { _id: "checker-1", name: NAME, whatsappId: PHONE, telegramId: TELEGRAM_ID };
    const db = {
      findCheckersWithBudget: vi.fn().mockResolvedValue({ success: true, data: [checker] }),
      insertVote: vi.fn().mockResolvedValue({ success: true, id: "vote-1" }),
      deleteOneVote: vi.fn().mockResolvedValue({ success: true }),
      updateOneVote: vi.fn().mockResolvedValue({ success: true }),
      updateOneChecker: vi.fn().mockResolvedValue({ success: true }),
    };
    const distributor = new PreviousDistributor(
      "https://example.com",
      { api: { sendMessage } } as any,
      db as any
    );

    const report = await distributor.distribute({ pollId: "poll-1", text: "hello" });

    expect(report.results).toHaveLength(1);
    expect(report.results[0]).toMatchObject({ checkerId: "checker-1", voteId: "vote-1", status });
    console.log(report);
    expectNotLogged(NAME, PHONE, TELEGRAM_ID);
  });

  it("sendOTP() does not log the passcode or phone number", async () => {
    const sendOtp = vi.fn().mockResolvedValue(undefined);
    const env = {
      OTP_KV: { get: vi.fn().mockResolvedValue(null), put: vi.fn(), delete: vi.fn() },
      WHATSAPP_MESSAGE_SERVICE: { sendOtp },
    };

    const result = await sendOTP(PHONE, "checker-1", env as any);

    expect(result.status).toBe("success");
    expectNotLogged(PHONE, sendOtp.mock.calls[0][1]);
  });

  it("verifyTelegramInitData() does not log user data or the signature", () => {
    const { initData, signature } = signInitData();

    expect(verifyTelegramInitData(initData, BOT_TOKEN).id).toBe(Number(TELEGRAM_ID));
    expectNotLogged(NAME, TELEGRAM_ID, signature);
  });

  it("verifyTelegramInitData() does not log rejected data", () => {
    const { initData, signature } = signInitData("bad-signature");

    expect(() => verifyTelegramInitData(initData, BOT_TOKEN)).toThrow("Invalid initData signature");
    expectNotLogged(NAME, TELEGRAM_ID, signature);
  });

  it("describeError() drops the payload and update attached to Telegram errors", () => {
    const telegramError = new GrammyError(
      "Call to 'sendMessage' failed!",
      { ok: false, error_code: 403, description: "Forbidden: bot was blocked by the user" },
      "sendMessage",
      { chat_id: TELEGRAM_ID, text: `Hello ${NAME}` }
    );
    const botError = new BotError(telegramError, { update: { message: { text: PHONE } } } as any);

    for (const error of [telegramError, botError]) {
      const described = describeError(error);
      expect(described).toMatchObject({ name: "GrammyError", errorCode: 403 });
      expect(described.message).toContain("bot was blocked");
      console.error(described);
    }
    expectNotLogged(NAME, TELEGRAM_ID, PHONE);
  });

  it("describeError() does not expose the bot token held by network errors", () => {
    const inner = new Error(`fetch failed: https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`);
    const described = describeError(
      new HttpError("Network request for 'sendMessage' failed!", inner)
    );

    expect(described.message).toBe("Network request for 'sendMessage' failed!");
    console.error(described);
    expectNotLogged(BOT_TOKEN);
  });

  it("describeError() handles thrown values that are not errors", () => {
    expect(describeError("boom")).toEqual({ message: "boom" });
  });

  it("summariseQuery() keeps field names and _id but not values", () => {
    expect(
      summariseQuery({ _id: "checker-1", whatsappId: PHONE }, { $set: { name: NAME } })
    ).toEqual({
      _id: "checker-1",
      filterFields: ["_id", "whatsappId"],
      updateFields: ["$set.name"],
    });
  });
});
