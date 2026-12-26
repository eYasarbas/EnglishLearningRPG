import { z } from "zod";

export const Expression = z.enum([
  "neutral", "happy", "angry", "sad", "concerned", "surprised", "suspicious",
]);
export type Expression = z.infer<typeof Expression>;

export const CefrLevel = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);
export type CefrLevel = z.infer<typeof CefrLevel>;

// ---------------------------------------------------------------- interpret

export const InterpretResponse = z.object({
  /** false when the player wrote in another language. */
  inEnglish: z.boolean(),
  /** "refuse" rejects what was offered. "leave" ends the talk or wants no deal at all. */
  intent: z.enum(["ask", "answer", "offer", "accept", "refuse", "threaten", "lie", "leave", "other"]),
  /** One of the ids in the request, or null. */
  topicId: z.string().nullable(),
  offerAmount: z.number().nullable(),
  /** "other" is a real reason that fits nowhere else. */
  argument: z.enum([
    "effort", "distance", "health", "risk", "fairness", "need", "skill", "friendship", "rival", "other", "none",
  ]),
  tone: z.enum(["polite", "neutral", "rude"]),
  /** "low" makes the character ask back instead of guessing. */
  confidence: z.enum(["high", "medium", "low"]),
  language: z.object({
    meaningClear: z.boolean(),
    /**
     * The whole text in correct English. null when it is already correct, or when
     * the reader is sure only about the parts in "issues". For a text in another
     * language: what the player could say in English.
     */
    corrected: z.string().nullable(),
    issues: z.array(z.object({
      quote: z.string(),
      fix: z.string(),
      topicId: z.string().nullable(),
      severity: z.enum(["blocks_meaning", "grammar", "naturalness"]),
      noteTr: z.string(),
    })),
  }),
});
export type InterpretResponse = z.infer<typeof InterpretResponse>;

const shortText = z.string().max(400);

export const InterpretRequest = z.object({
  requestId: z.string().min(8).max(80),
  worldId: z.string().max(60),
  /** What the player is trying to do in this scene. No secrets. */
  situation: shortText,
  lastLine: shortText,
  /** The price on the table, in a negotiation. */
  currentOffer: z.number().nullable(),
  playerText: z.string().trim().min(1).max(300),
  /** Things the characters can react to in this scene. No secrets. */
  topics: z.array(z.object({ id: z.string().max(60), hint: z.string().max(200) })).max(20),
  grammarTopicIds: z.array(z.string().max(60)).max(40),
});
export type InterpretRequest = z.infer<typeof InterpretRequest>;

// ------------------------------------------------------------------ narrate

export const Beat = z.object({
  kind: z.enum(["narration", "line", "sound"]),
  /** Set only when kind is "line". */
  characterId: z.string().nullable(),
  expression: Expression.nullable(),
  text: z.string(),
});
export type Beat = z.infer<typeof Beat>;

export const NarrateResponse = z.object({
  beats: z.array(Beat),
  /** Sentence openings that help the player answer. Never the answer itself. */
  hintStarters: z.array(z.string()),
});
export type NarrateResponse = z.infer<typeof NarrateResponse>;

export const NarrateRequest = z.object({
  requestId: z.string().min(8).max(80),
  worldId: z.string().max(60),
  level: CefrLevel,
  location: shortText,
  timeOfDay: z.enum(["morning", "noon", "evening"]),
  castIds: z.array(z.string().max(60)).max(4),
  /** What the rules already decided. The model performs it and changes nothing. */
  outcome: z.string().max(800),
  deflect: z.array(shortText).max(5),
  /** Facts the characters in this scene may talk about. */
  knownFacts: z.array(shortText).max(12),
  recentLines: z.array(shortText).max(8),
  playerText: z.string().max(300).nullable(),
  /** Why the previous attempt was rejected, on a retry. */
  previousProblem: shortText.nullable(),
});
export type NarrateRequest = z.infer<typeof NarrateRequest>;

// -------------------------------------------------------------- pair, errors

export const PairRequest = z.object({ code: z.string().min(1).max(200) });
export const PairResponse = z.object({ token: z.string() });

export const ProxyErrorCode = z.enum([
  "unauthorized", "invalid_request", "budget_exceeded", "model_failed", "not_configured",
]);
export type ProxyErrorCode = z.infer<typeof ProxyErrorCode>;
export const ProxyError = z.object({ error: ProxyErrorCode });

export const UsageResponse = z.object({
  todayUsd: z.number(),
  monthUsd: z.number(),
  dailyLimitUsd: z.number(),
  monthlyLimitUsd: z.number(),
});
export type UsageResponse = z.infer<typeof UsageResponse>;
