import { embedDocuments, embedQuery } from "./embed.ts";

const question = "Can I get my money back?";
const docs = [
  "Refunds are allowed within 30 days of purchase.",
  "Our office is in Pune, India.",
  "The Pro plan costs $8 per month.",
];

const dotProduct = (a: number[], b: number[]): number => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

const docVectors = await embedDocuments(docs);
const questionVector = await embedQuery(question);

console.log(questionVector.length);
for (let i = 0; i < docs.length; i++) {
  console.log(dotProduct(questionVector, docVectors[i]).toFixed(3), docs[i]);
}
