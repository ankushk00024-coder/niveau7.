import { describe, expect, it } from "vitest";
import { parseBlocks } from "./Markdown";

describe("Soya markdown", () => {
  it("parses the blocks Soya uses", () => {
    const b = parseBlocks(`## Passé composé\n\nUsed for **completed** actions.\n\n1. Subject\n2. avoir/être\n3. participle\n\n- **J’ai mangé** = I ate\n- **Je suis allé** = I went\n\n| Tense | Example |\n|---|---|\n| présent | je mange |\n\n> Astuce : DR MRS VANDERTRAMP\n\n\`\`\`\nj’ai\n\`\`\``);
    expect(b.map((x) => x.k)).toEqual(["h", "p", "ol", "ul", "table", "quote", "code"]);
    const t = b.find((x) => x.k === "table") as { head: string[]; rows: string[][] };
    expect(t.head).toEqual(["Tense", "Example"]);
    expect(t.rows).toEqual([["présent", "je mange"]]);
  });
  it("keeps raw HTML as plain text (never injected)", () => {
    const b = parseBlocks("<img src=x onerror=alert(1)>");
    expect(b).toEqual([{ k: "p", lines: ["<img src=x onerror=alert(1)>"] }]);
  });
});
