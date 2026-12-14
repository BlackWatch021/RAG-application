// Creates samples/sample-health-policy.pdf: a short, FAKE health policy for testing
// extraction, chunking and search. Run: npm run sample:pdf
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";

const OUT = path.join(import.meta.dirname, "..", "samples", "sample-health-policy.pdf");

// Each entry is one page. "# " lines are headings. ASCII only (the built-in PDF font has no "—" or "’").
const PAGES: string[][] = [
  [
    "# Brightleaf Family Health Plan - Policy Wording",
    "This is a fictional policy created for testing. Brightleaf Insurance is not a real company.",
    "# Section 1: About this policy",
    "This policy wording, together with your Schedule, forms the contract between you and Brightleaf Insurance. Please read it carefully and keep it in a safe place. The Schedule lists the insured persons, the plan level you chose, your premium and your policy period.",
    "# Section 2: Definitions",
    "In this policy, the following words have the meanings shown below.",
    "Insured person means the policyholder and any spouse, partner or dependent child named in the Schedule. A person who is not named in the Schedule is not covered, even if they live with you.",
    "Dependent child means an unmarried child of the policyholder who is under 21 years old, or under 25 years old if in full-time education.",
    "Policy year means each period of 12 months starting on the policy start date shown in the Schedule.",
    "Waiting period means the time from the start date of an insured person's cover during which certain benefits cannot be claimed.",
    "Excess means the amount you pay towards each claim before we pay anything. Your excess is shown in the Schedule.",
    "Pre-existing condition means any illness, injury or symptom that an insured person had, or received advice or treatment for, in the 24 months before their cover started.",
  ],
  [
    "# Section 3: Hospital cover",
    "We pay for treatment as an in-patient in a recognised hospital when it is medically necessary and recommended by a specialist. This includes accommodation in a shared room, nursing care, surgeon and anaesthetist fees, operating theatre charges, and medicines given during the stay.",
    "Hospital cover has a limit of $250,000 per insured person per policy year. An excess of $500 applies to each hospital admission.",
    "Day-patient treatment, where you are admitted and discharged on the same day, is covered on the same terms as in-patient treatment.",
    "# Section 4: Dental cover",
    "Dental cover applies to every insured person named in the Schedule, including a spouse or partner, if the Dental Extra option is shown in the Schedule.",
    "We pay up to $500 per insured person per policy year for dental treatment. Routine check-ups and cleaning are covered up to two times per policy year. Fillings and extractions are covered after a waiting period of 6 months. Root canal treatment and crowns are covered after a waiting period of 12 months, and we pay 50% of the cost.",
    "Orthodontic treatment (for example braces or aligners), cosmetic dentistry and teeth whitening are not covered.",
    "Emergency dental treatment needed because of an accident is covered from the first day of cover, with no waiting period, up to the same $500 yearly limit.",
  ],
  [
    "# Section 5: General exclusions",
    "We do not pay for any of the following, under any section of this policy:",
    "1. Treatment of a pre-existing condition during the first 24 months of an insured person's cover.",
    "2. Cosmetic surgery or treatment, unless needed to restore function after an accident.",
    "3. Treatment received outside the country of residence, except emergency treatment during a trip of up to 30 days.",
    "4. Injuries caused while taking part in professional sports or dangerous activities such as motor racing or skydiving.",
    "5. Fertility treatment, pregnancy and childbirth, unless the Maternity option is shown in the Schedule.",
    "# Section 6: How to make a claim",
    "Send us your claim within 90 days of the treatment, using the online claim form or the Brightleaf app. Include itemised invoices and, for hospital treatment, the specialist's referral. We aim to decide every claim within 10 working days of receiving all the documents we need.",
    "# Section 7: Cancelling your policy",
    "You can cancel within 14 days of the start date and receive a full refund of the premium, as long as no claim has been made. After 14 days you can cancel at any time; we refund the premium for the remaining full months, minus a $25 administration fee.",
  ],
];

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);
const [width, height, margin] = [595, 842, 50]; // A4 in points

for (const [i, lines] of PAGES.entries()) {
  const page = doc.addPage([width, height]);
  let y = height - margin;

  for (const line of lines) {
    const isHeading = line.startsWith("# ");
    const [text, f, size] = isHeading ? [line.slice(2), bold, 13] : [line, font, 10.5];
    y -= isHeading ? 10 : 4;

    // Simple word wrap to the page width
    let current = "";
    const flush = () => {
      page.drawText(current, { x: margin, y, size, font: f });
      y -= size * 1.45;
      current = "";
    };
    for (const word of text.split(" ")) {
      const next = current ? `${current} ${word}` : word;
      if (f.widthOfTextAtSize(next, size) > width - 2 * margin) flush();
      current = current ? `${current} ${word}` : word;
    }
    if (current) flush();
  }

  page.drawText(`Brightleaf Family Health Plan - page ${i + 1} of ${PAGES.length}`, {
    x: margin, y: 30, size: 8, font,
  });
}

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, await doc.save());
console.log(`Created ${path.relative(process.cwd(), OUT)} (${PAGES.length} pages)`);
