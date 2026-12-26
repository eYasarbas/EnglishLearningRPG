import type { World } from "@rpg/engine";
import { aNewLife } from "./aNewLife";

export { aNewLife };
export const worlds: Record<string, World> = { [aNewLife.id]: aNewLife };

/** The twelve topics prepared for chapter 1. */
export const GRAMMAR_TOPICS = [
  "to_be", "there_is", "present_simple", "present_continuous", "imperatives", "question_words",
  "past_simple", "going_to", "future_will", "must_have_to", "conditional_0_1", "present_perfect_continuous",
];
