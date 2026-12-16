// What each space type means to the user. The server turns the type into answer rules
// (v1/server/src/rag/instructions.ts); this is the human-readable side of it.
import type { SpaceType } from "./types";

export const SPACE_TYPE_INFO: Record<
  SpaceType,
  { label: string; description: string; suggestions: string[] }
> = {
  insurance: {
    label: "Insurance",
    description: "Answers start with Yes, No or It depends, and point out exclusions and waiting periods.",
    suggestions: [
      "Am I covered for dental treatment?",
      "What isn't covered by this policy?",
      "Are there any waiting periods?",
      "How do I make a claim?",
    ],
  },
  manual: {
    label: "Manual",
    description: "Answers come as short numbered steps, with any safety warnings.",
    suggestions: [
      "How do I set it up for the first time?",
      "How do I reset it?",
      "What do the warning lights mean?",
    ],
  },
  general: {
    label: "General",
    description: "Clear, short answers for any kind of document.",
    suggestions: ["Summarise the key points.", "What are the important dates or deadlines?"],
  },
};
