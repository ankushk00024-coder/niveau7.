import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import { applyIso, calibrate, evaluateCalibrator, fitCalibrator, isotonic, promotionBlockers, simulatePilot, V0, type CalibPair } from "@/lib/ml/calibrator";
import { mulberry32 } from "@/lib/ml/irt";
import { linkPredictions, predictionAccuracy, wallStory } from "./results";
import { parseCertificate, pdfText, textFromContent } from "./ocr";
import type { LevelPoint } from "@/lib/types";

describe("isotonic regression (PAVA)", () => {
  it("is non-decreasing and pools violators", () => {
    const m = isotonic([
      { x: 1, y: 1 },
      { x: 2, y: 3 },
      { x: 3, y: 2 },
      { x: 4, y: 4 },
    ]);
    for (let i = 1; i < m.ys.length; i++) expect(m.ys[i]).toBeGreaterThanOrEqual(m.ys[i - 1]);
    expect(m.ys).toContain(2.5);
  });
  it("merges ties and interpolates, flat beyond the ends", () => {
    const m = isotonic([
      { x: 5, y: 5 },
      { x: 5, y: 6 },
      { x: 7, y: 8 },
    ]);
    expect(applyIso(m, 5)).toBeCloseTo(5.5);
    expect(applyIso(m, 6)).toBeCloseTo(6.75);
    expect(applyIso(m, 2)).toBeCloseTo(5.5);
    expect(applyIso(m, 11)).toBe(8);
    expect(applyIso(null, 6.3)).toBe(6.3);
  });
});

describe("Calibrator v0 / v1 / v2", () => {
  const pilot = simulatePilot("writing", 400, mulberry32(7));
  it("v0 is the identity with CI ±(0.5 + disagreement/2)", () => {
    expect(calibrate(V0, 6.4, null, 1)).toEqual({ overall: 6.4, ci_low: 5.4, ci_high: 7.4 });
  });
  it("v1 learns the scorer’s skew and beats the identity out-of-fold", () => {
    const m = evaluateCalibrator("v1", pilot);
    expect(m.validation).toBe("5-fold");
    expect(m.n_cert).toBe(0); // v1 ignores certificate pairs
    expect(m.mae).toBeLessThan(m.baseline.mae);
    const p = fitCalibrator("v1", pilot);
    for (let i = 1; i < p.iso!.ys.length; i++) expect(p.iso!.ys[i]).toBeGreaterThanOrEqual(p.iso!.ys[i - 1]);
    expect(p.ci.every((b) => b.sd > 0)).toBe(true);
  });
  it("v2 adds certificate pairs and a per-L1 offset for the biased group only", () => {
    const p = fitCalibrator("v2", pilot);
    expect(Object.keys(p.l1_offsets)).toEqual(["zh"]);
    expect(p.l1_offsets.zh).toBeLessThan(-0.3);
    const m2 = evaluateCalibrator("v2", pilot);
    expect(m2.n_cert).toBeGreaterThan(0);
    const zh = m2.bias_by_l1.find((b) => b.l1 === "zh")!;
    const zh1 = evaluateCalibrator("v1", pilot).bias_by_l1.find((b) => b.l1 === "zh")!;
    expect(Math.abs(zh.bias)).toBeLessThan(Math.abs(zh1.bias));
    expect(m2.gates.find((g) => g.name.startsWith("Readiness ECE"))!.pass).not.toBeNull();
  });
  it("the interval is an honest 80%-ish interval", () => {
    const p = fitCalibrator("v2", pilot);
    const test = simulatePilot("writing", 400, mulberry32(99));
    const cover = test.filter((t) => {
      const c = calibrate(p, t.x, t.l1);
      return t.y >= c.ci_low - 0.5 && t.y <= c.ci_high + 0.5;
    }).length / test.length;
    expect(cover).toBeGreaterThan(0.75);
  });
  it("blocks promotion on small n, failed gates or simulated data", () => {
    const tiny: CalibPair[] = [
      { x: 5, y: 5, l1: "hi", source: "gold" },
      { x: 6, y: 7, l1: "pa", source: "gold" },
      { x: 7, y: 7, l1: "tl", source: "gold" },
      { x: 8, y: 8, l1: "es", source: "gold" },
    ];
    const m = evaluateCalibrator("v1", tiny);
    expect(m.validation).toBe("leave-one-out");
    expect(promotionBlockers(m, false).some((b) => b.includes("Enough pairs"))).toBe(true);
    const big = evaluateCalibrator("v2", pilot);
    expect(promotionBlockers(big, true)[0]).toMatch(/simulated/);
    expect(promotionBlockers(null, false)).toEqual(["No metrics yet."]);
    expect(evaluateCalibrator("v1", []).gates.find((g) => g.name === "Within ±1 NCLC")!.pass).toBeNull();
  });
});

describe("Results Loop", () => {
  const H: LevelPoint[] = [
    { skill: "speaking", at: "2026-08-01T10:00:00Z", mean: 5.8, sd: 0.9 },
    { skill: "speaking", at: "2026-09-25T10:00:00Z", mean: 6.6, sd: 0.5 },
    { skill: "speaking", at: "2026-09-29T10:00:00Z", mean: 6.9, sd: 0.4 },
    { skill: "speaking", at: "2026-10-05T10:00:00Z", mean: 7.4, sd: 0.4 }, // after the exam → ignored
    { skill: "writing", at: "2026-09-01T10:00:00Z", mean: 6.1, sd: 0.6 }, // outside the 14-day window
  ];
  it("links the latest prediction in the 14 days before the test", () => {
    const l = linkPredictions("2026-10-01", { speaking: 7, writing: 7 }, H, { speaking: 7, writing: 7 });
    const sp = l.find((x) => x.skill === "speaking")!;
    expect(sp.predicted).toBe(6.9);
    expect(sp.abs_err).toBe(0.1);
    expect(sp.hit).toBe(1);
    expect(sp.p_at_target).toBeGreaterThan(0.3);
    const wr = l.find((x) => x.skill === "writing")!;
    expect(wr.predicted).toBeNull();
    expect(wr.abs_err).toBeNull();
  });
  it("a prediction on the test day itself counts; 15 days before does not", () => {
    expect(linkPredictions("2026-10-01", { reading: 8 }, [{ skill: "reading", at: "2026-10-01T20:00:00Z", mean: 8, sd: 0.5 }])[0].predicted).toBe(8);
    expect(linkPredictions("2026-10-01", { reading: 8 }, [{ skill: "reading", at: "2026-09-16T08:00:00Z", mean: 8, sd: 0.5 }])[0].predicted).toBeNull();
  });
  it("builds a Results Wall story from the first estimate", () => {
    const s = wallStory("2026-10-01", { speaking: 7, writing: 7 }, H)!;
    expect(s).toMatchObject({ skill: "speaking", from: 5.8, to: 7, weeks: 9 });
    expect(s.others).toEqual([{ skill: "writing", nclc: 7 }]);
    expect(wallStory("2026-10-01", { reading: 7 }, H)).toBeNull();
  });
  it("prediction accuracy per skill", () => {
    const a = predictionAccuracy([
      { skill: "speaking", predicted: 6.9, actual: 7 },
      { skill: "speaking", predicted: 5, actual: 7 },
      { skill: "speaking", predicted: null, actual: 7 },
    ]);
    expect(a.find((x) => x.skill === "speaking")).toMatchObject({ n: 2, within1: 0.5 });
  });
});

describe("Certificate prefill", () => {
  const SAMPLE = `ATTESTATION DE RÉSULTATS — TEF Canada
Date de l'examen : 12/11/2026
Compréhension de l'oral   452 / 699   ancien score 349 / 360
Compréhension écrite      210
Expression écrite niveau B2 : 420
Expression orale          415`;
  it("reads exam, date and the four scores (accent-insensitive)", () => {
    const p = parseCertificate(SAMPLE);
    expect(p.exam).toBe("TEF_CANADA");
    expect(p.test_date).toBe("2026-11-12");
    expect(p.scores).toEqual({ listening: 349, reading: 210, writing: 420, speaking: 415 });
    expect(p.found).toBe(6);
  });
  it("French month names and TCF", () => {
    const p = parseCertificate("TCF Canada — session du 3 mars 2026\nExpression orale 12\nCompréhension orale 512");
    expect(p).toMatchObject({ exam: "TCF_CANADA", test_date: "2026-03-03", scores: { speaking: 12, listening: 512 } });
  });
  it("nothing readable → nothing guessed", () => {
    expect(parseCertificate("")).toEqual({ exam: null, test_date: null, scores: {}, found: 0, had_text: false });
  });
  it("extracts text from PDF content streams (plain and Flate)", async () => {
    expect(textFromContent("BT /F1 12 Tf 72 700 Td (Expression orale \\(EO\\)) Tj T* [(4) -20 (15)] TJ ET")).toBe("Expression orale (EO)\n415");
    const content = "BT /F1 11 Tf 50 750 Td (TCF Canada) Tj 0 -14 Td (Compr\\351hension orale 498) Tj ET";
    const z = deflateSync(Buffer.from(content, "latin1"));
    const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n4 0 obj << /Length ${z.length} /Filter /FlateDecode >> stream\n`, "latin1"), z, Buffer.from("\nendstream endobj\n%%EOF", "latin1")]);
    const text = await pdfText(new Uint8Array(pdf));
    expect(text).toContain("Compréhension orale 498");
    expect(parseCertificate(text).scores.listening).toBe(498);
  });
});
