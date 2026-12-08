import type { TKey } from "./translate";

export const subjectKey = (s: string) => `subject.${s}` as TKey;
export const levelKey = (l: string) => `level.${l}` as TKey;
export const roleKey = (r: string) => `profile.role.${r}` as TKey;
