import { it, expect } from "vitest";
import { cosine } from "@/lib/data/mock-writing";
import * as M from "@/lib/data/mock-writing";
it("theme variants are distinct", async () => {
  // generate through the public API is async + storage-bound; check variant texts via draft-like output
  const src = (M as unknown as { __variantTexts?: () => string[][] }).__variantTexts;
  expect(src).toBeTypeOf("function");
  for (const group of src!()) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) expect(cosine(group[i], group[j])).toBeLessThan(0.9);
});
