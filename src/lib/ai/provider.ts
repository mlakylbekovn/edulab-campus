import "server-only";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * Huawei Cloud ModelArts Studio (MaaS) through its OpenAI-compatible endpoint.
 * Base URL, model name and key come from the MaaS console of the chosen region; nothing is hard-coded.
 */
export function isAiConfigured() {
  return !!(process.env.MAAS_BASE_URL && process.env.MAAS_API_KEY && process.env.MAAS_MODEL);
}

export function getModel() {
  if (!isAiConfigured()) return null;
  const provider = createOpenAICompatible({
    name: "huawei-maas",
    baseURL: process.env.MAAS_BASE_URL!,
    apiKey: process.env.MAAS_API_KEY!,
    includeUsage: true,
  });
  return provider.chatModel(process.env.MAAS_MODEL!);
}

export const AI_LIMITS = {
  perHour: Number(process.env.AI_RATE_LIMIT_PER_HOUR ?? 40),
  maxMessageChars: 2000,
  maxHistoryMessages: 12,
  maxLessonChars: 12000,
  tutorTimeoutMs: 60_000,
  quizTimeoutMs: 60_000,
};
