// Per-space instructions (DESIGN.md Q6.3): a preset per space type, plus the
// user's optional free text. They shape HOW answers are written, not what is searched.
import type { Space } from "../db/schema.ts";

const PRESETS: Record<Space["type"], string> = {
  insurance: `The documents are insurance policies.
- Start with a direct verdict: "Yes", "No" or "It depends".
- Then explain briefly, quoting or paraphrasing the relevant clause.
- Always mention exclusions, limits, waiting periods or conditions that apply.`,
  manual: `The documents are product manuals.
- Give instructions as short numbered steps.
- Mention warnings or safety notes that apply.`,
  general: `Answer clearly and briefly.`,
};

export function spaceInstructions(space: Pick<Space, "type" | "instructions">): string {
  const preset = PRESETS[space.type];
  const custom = space.instructions?.trim();
  return custom ? `${preset}\n\nThe user's own instructions for this space:\n${custom}` : preset;
}
