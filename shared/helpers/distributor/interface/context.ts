import { CheckerAPI, VoteAPI } from "@/shared/types/schema";
import { DistributionStep } from "./step";
import { DistributionStatus } from "./status";

export interface DistributionContext {
  checker: CheckerAPI;

  pollId: string;

  pollText?: string | null;
  pollImageUrl?: string | null;

  vote: Omit<VoteAPI, "_id">;

  voteId?: string;
  telegramMsgId?: number;

  step: DistributionStep;
  status: DistributionStatus;

  error?: string;
  createdAt: Date;
  updatedAt?: Date;
}

/**
 * What distribute() reports per checker. Callers log this and return it over
 * HTTP, so it must not carry the checker's personal details.
 */
export interface DistributionSummary extends Pick<
  DistributionContext,
  "voteId" | "step" | "status" | "error"
> {
  checkerId: string;
}
