import { describe, expect, it } from "vitest";
import { cleanExaminerLine, examinerLineOk } from "./examiner-guard";

describe("examiner line guard", () => {
  it("keeps a normal line", () => {
    const l = cleanExaminerLine("Un pique-nique, d’accord… Pourquoi tu veux y aller ?");
    expect(l).toBe("Un pique-nique, d’accord… Pourquoi tu veux y aller ?");
    expect(examinerLineOk(l).ok).toBe(true);
  });
  it("removes labels, quotes and stage directions", () => {
    expect(cleanExaminerLine("Examinateur : « Bonjour (sourit) et bienvenue. »")).toBe("Bonjour et bienvenue.");
    expect(cleanExaminerLine("**Jean-Philippe**: *rit* Ah bon ?", "Jean-Philippe")).toBe("Ah bon ?");
  });
  it("rejects instructions read back", () => {
    expect(examinerLineOk("Le moteur d’examen a déjà choisi ton prochain coup : poser une question.").reason).toBe("prompt_leak");
    expect(examinerLineOk("Règles : commence toujours par une courte réaction.").ok).toBe(false);
    expect(examinerLineOk("Read the following aloud in Canadian French").ok).toBe(false);
  });
  it("rejects English and runaway lines", () => {
    expect(examinerLineOk("Okay so you want to go with your friends?").reason).toBe("english");
    expect(examinerLineOk(Array(80).fill("mot").join(" ")).reason).toBe("too_long");
  });
});
