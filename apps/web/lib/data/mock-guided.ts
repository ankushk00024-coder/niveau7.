/** Guided Speaking on this device: which lessons are complete. The pronunciation check needs the server, so the preview has none. */
import type { DataSource } from "./source";
import { logEffort } from "./mock-plan";
import { read, write } from "./store";

const KEY = "n7.mock.guided";
export const deviceGuided = () => read<string[]>(KEY) ?? [];
export const saveDeviceGuided = (ids: string[]) => write(KEY, [...new Set(ids)]);

export const guidedMock: Pick<DataSource, "getGuidedDone" | "completeGuided" | "checkPronunciation"> = {
  async getGuidedDone() {
    return deviceGuided();
  },
  async completeGuided(id, seconds) {
    saveDeviceGuided([...deviceGuided(), id]);
    logEffort("speaking", Math.max(1, Math.round(seconds / 60)));
  },
  async checkPronunciation() {
    return { ok: false, reason: "failed" };
  },
};
