import { WRITING_BLUEPRINTS } from "@/lib/writing/content";
import { SPEAKING_BLUEPRINTS } from "@/lib/speaking/content";
import type { TaskBlueprint } from "@/lib/types";

/** Every task format across skills (writing M3, speaking M4; reading/listening arrive in M6). */
export const ALL_BLUEPRINTS: TaskBlueprint[] = [...WRITING_BLUEPRINTS, ...SPEAKING_BLUEPRINTS];
export const blueprintById = (id: string) => ALL_BLUEPRINTS.find((b) => b.id === id);
