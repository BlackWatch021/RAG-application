// Tiny helpers for the try:* scripts: print ✅/❌ checks and a summary.
let failed = 0;

export function check(label: string, ok: boolean, detail = ""): void {
  if (!ok) failed++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? `  (${detail})` : ""}`);
}

export function summary(): void {
  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  if (failed > 0) process.exitCode = 1;
}

export function heading(text: string): void {
  console.log(`\n── ${text} ${"─".repeat(Math.max(0, 60 - text.length))}`);
}

export const DEFAULT_SAMPLE = "samples/sample-health-policy.pdf";
