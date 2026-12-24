import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RefundRequest } from "./service";

const h = vi.hoisted(() => ({
  live: true,
  rpc: vi.fn(async (_fn: string, _args?: unknown) => ({}) as unknown),
  create: vi.fn(),
  retrieve: vi.fn(),
  cancel: vi.fn(async () => ({})),
  update: vi.fn(async () => ({})),
}));
vi.mock("./db", () => ({ billingRpc: h.rpc, serviceRpc: h.rpc }));
vi.mock("./log", () => ({ blog: () => {}, errText: String }));
vi.mock("./stripe", () => ({
  livemode: () => h.live,
  modeEnv: () => "",
  stripe: () => ({
    refunds: { create: h.create, retrieve: h.retrieve },
    charges: { retrieve: async () => ({ amount_refunded: 1000 }) },
    subscriptions: { cancel: h.cancel, update: h.update, retrieve: async () => { throw new Error("sync not needed here"); } },
  }),
}));
const { sendRefund } = await import("./service");

const ID = "11111111-1111-4111-8111-111111111111";
const q: RefundRequest = { status: "started", refund: null, payment_intent: "pi_1", charge: null, livemode: true, reason: "requested", amount: 1000, user_id: "u", subscription: "sub_1", ends_plan: false, stop_autopay: false };
const re = { id: "re_1", charge: "ch_1", payment_intent: "pi_1", amount: 1000, currency: "cad", status: "succeeded", metadata: { refund_request: ID } };
const called = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);

beforeEach(() => {
  vi.clearAllMocks();
  h.live = true;
  h.rpc.mockImplementation(async () => ({}));
  h.create.mockResolvedValue(re);
});

describe("sendRefund", () => {
  it("asks Stripe for exactly this amount, once per request id, and records it", async () => {
    expect(await sendRefund(ID, q)).toEqual({ ok: true, status: "succeeded", refund: "re_1", plan: "unchanged", recorded: true });
    expect(h.create).toHaveBeenCalledWith({ payment_intent: "pi_1", amount: 1000, reason: "requested_by_customer", metadata: { refund_request: ID } }, { idempotencyKey: `parle7:refund:${ID}` });
    expect(called("billing_apply_refund")[0]?.[1]).toMatchObject({ p: { id: "re_1", request: ID, charge_amount_refunded: 1000 } });
    expect(h.cancel).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalled();
  });
  it("ends the plan with the whole latest payment, or only turns auto-pay off", async () => {
    expect(await sendRefund(ID, { ...q, ends_plan: true })).toMatchObject({ ok: true, plan: "ended" });
    expect(h.cancel).toHaveBeenCalledWith("sub_1", { invoice_now: false, prorate: false });
    expect(await sendRefund(ID, { ...q, stop_autopay: true })).toMatchObject({ ok: true, plan: "autopay_off" });
    expect(h.update).toHaveBeenCalledWith("sub_1", { cancel_at_period_end: true });
  });
  it("never creates a second refund for a request Stripe already has", async () => {
    h.retrieve.mockResolvedValue(re);
    expect(await sendRefund(ID, { ...q, status: "sent", refund: "re_1" })).toMatchObject({ ok: true, refund: "re_1" });
    expect(h.create).not.toHaveBeenCalled();
  });
  it("frees the amount when Stripe clearly refuses", async () => {
    for (const [e, want] of [
      [{ statusCode: 400, code: "charge_already_refunded" }, "already_refunded"],
      [{ statusCode: 400, code: "balance_insufficient" }, "balance_low"],
      [{ statusCode: 403 }, "stripe_not_allowed"],
      [{ statusCode: 400, code: "something_new" }, "stripe_refused"],
    ] as const) {
      h.create.mockRejectedValueOnce(e);
      expect(await sendRefund(ID, q)).toEqual({ ok: false, error: want });
      expect(called("billing_refund_refused").at(-1)?.[1]).toEqual({ p_id: ID, p_error: want });
    }
    expect(called("billing_apply_refund")).toHaveLength(0);
  });
  it("keeps the request open when there is no clear answer", async () => {
    for (const e of [{}, { statusCode: 500 }, { statusCode: 409 }, { statusCode: 429 }]) {
      h.create.mockRejectedValueOnce(e);
      expect(await sendRefund(ID, { ...q, ends_plan: true })).toEqual({ ok: false, error: "stripe_unsure", unsure: true });
    }
    expect(called("billing_refund_refused")).toHaveLength(0);
    expect(h.cancel).not.toHaveBeenCalled();
  });
  it("money that left is never reported as an error, even if saving or stopping the plan fails", async () => {
    h.rpc.mockImplementation(async (fn: string) => {
      if (fn === "billing_apply_refund") throw new Error("database away");
      return {};
    });
    h.cancel.mockRejectedValueOnce(new Error("no"));
    expect(await sendRefund(ID, { ...q, ends_plan: true })).toEqual({ ok: true, status: "succeeded", refund: "re_1", plan: "check_stripe", recorded: false });
  });
  it("a refund the bank refused at once doesn't end the plan", async () => {
    h.create.mockResolvedValueOnce({ ...re, status: "failed" });
    expect(await sendRefund(ID, { ...q, ends_plan: true })).toEqual({ ok: false, error: "refund_failed" });
    expect(h.cancel).not.toHaveBeenCalled();
  });
  it("won't touch a test payment with the live key", async () => {
    expect(await sendRefund(ID, { ...q, livemode: false })).toEqual({ ok: false, error: "wrong_mode" });
    expect(h.create).not.toHaveBeenCalled();
  });
});
