import { describe, expect, it } from "vitest";
import { atomKeys } from "@/features/lab/atom-keys";
import { labTasks, PARTICLE_KINDS, particleInfo, SHELLS } from "@/features/lab/atom-model";

describe("atom lab model", () => {
  it("has a server key for every task and only valid particle kinds", () => {
    expect(Object.keys(atomKeys).sort()).toEqual(labTasks.map((t) => t.id).sort());
    for (const k of Object.values(atomKeys)) expect(PARTICLE_KINDS).toContain(k);
  });
  it("is a neutral carbon atom: electrons in shells equal protons", () => {
    expect(SHELLS.reduce((a, b) => a + b, 0)).toBe(particleInfo.electron.count);
    expect(particleInfo.proton.count).toBe(particleInfo.electron.count);
  });
  it("is fully translated", () => {
    for (const t of labTasks) for (const l of ["kk", "ru", "en"] as const) expect(t.prompt[l].length).toBeGreaterThan(10);
    for (const k of PARTICLE_KINDS) for (const l of ["kk", "ru", "en"] as const) expect(particleInfo[k].description[l].length).toBeGreaterThan(10);
  });
  it("does not ship answer keys in the shared (client) model", () => {
    expect(JSON.stringify(labTasks)).not.toMatch(/"(proton|neutron|electron)"/);
  });
});
