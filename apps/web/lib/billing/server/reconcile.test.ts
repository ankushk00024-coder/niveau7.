import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ list: vi.fn(), rpc: vi.fn(), seen: [] as string[] }));
vi.mock("@/lib/billing/server/db", () => ({ billingRpc: h.rpc, serviceRpc: h.rpc, DbError: class extends Error {} }));
vi.mock("@/lib/billing/server/log", () => ({ blog: () => {}, errText: String }));
vi.mock("@/lib/billing/server/stripe", () => ({ livemode: () => true, modeEnv: () => "", stripe: () => ({ events: { list: h.list } }) }));
const { reconcile } = await import("./service");
const { HANDLED_EVENTS } = await import("../normalize");

it("asks Stripe for every event we handle, never more than the 20 types it accepts in one request", async () => {
  h.rpc.mockResolvedValue({ events: [], subscriptions: [] });
  h.list.mockImplementation(({ types }: { types: string[] }) => {
    if (types.length > 20) throw new Error("You may only specify up to '20' values in the 'types' parameter.");
    h.seen.push(...types);
    return (async function* () {})();
  });
  await expect(reconcile()).resolves.toMatchObject({ errors: 0 });
  expect(h.seen.sort()).toEqual([...HANDLED_EVENTS].sort());
});
