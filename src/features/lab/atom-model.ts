import type { Locale } from "@/lib/i18n/config";

/**
 * Shared learning model of the "Structure of the atom" lab (carbon-12, a simplified teaching model).
 * Used identically by the 2D, 3D and VR views. Answer keys live in ./atom-keys.ts (server only).
 */
export type ParticleKind = "proton" | "neutron" | "electron";
export const PARTICLE_KINDS: ParticleKind[] = ["proton", "neutron", "electron"];

type L = Record<Locale, string>;

export const particleInfo: Record<ParticleKind, { name: L; charge: string; location: L; mass: L; description: L; count: number }> = {
  proton: {
    name: { kk: "Протон", ru: "Протон", en: "Proton" },
    charge: "+1",
    location: { kk: "Ядрода", ru: "В ядре", en: "In the nucleus" },
    mass: { kk: "≈ 1 (нейтронмен шамалас)", ru: "≈ 1 (почти как у нейтрона)", en: "≈ 1 (about the same as a neutron)" },
    description: {
      kk: "Оң зарядты бөлшек. Протондар саны — атомдық нөмір, ол элементті анықтайды.",
      ru: "Частица с положительным зарядом. Число протонов — атомный номер, он определяет элемент.",
      en: "A positively charged particle. The number of protons is the atomic number, which defines the element.",
    },
    count: 6,
  },
  neutron: {
    name: { kk: "Нейтрон", ru: "Нейтрон", en: "Neutron" },
    charge: "0",
    location: { kk: "Ядрода", ru: "В ядре", en: "In the nucleus" },
    mass: { kk: "≈ 1 (протонмен шамалас)", ru: "≈ 1 (почти как у протона)", en: "≈ 1 (about the same as a proton)" },
    description: {
      kk: "Заряды жоқ, бейтарап бөлшек. Протондармен бірге ядроны құрайды.",
      ru: "Частица без заряда, нейтральная. Вместе с протонами образует ядро.",
      en: "A particle with no charge. Together with protons it makes up the nucleus.",
    },
    count: 6,
  },
  electron: {
    name: { kk: "Электрон", ru: "Электрон", en: "Electron" },
    charge: "−1",
    location: { kk: "Ядроның айналасында, электрон қабаттарында", ru: "Вокруг ядра, на электронных слоях", en: "Around the nucleus, in electron shells" },
    mass: { kk: "Өте аз: протоннан ≈ 1836 есе жеңіл", ru: "Очень мала: в ≈ 1836 раз легче протона", en: "Tiny: ≈ 1836 times lighter than a proton" },
    description: {
      kk: "Теріс зарядты бөлшек. Бейтарап атомда электрондар саны протондар санына тең.",
      ru: "Частица с отрицательным зарядом. В нейтральном атоме электронов столько же, сколько протонов.",
      en: "A negatively charged particle. A neutral atom has as many electrons as protons.",
    },
    count: 6,
  },
};

/** Electron shells of carbon: 2 + 4. */
export const SHELLS = [2, 4];

export type LabTask = { id: string; prompt: L };

/** Tasks: identify the particle from a description. Same tasks in every view. */
export const labTasks: LabTask[] = [
  {
    id: "t1",
    prompt: {
      kk: "Ядрода орналасқан, заряды оң. Бұл қай бөлшек?",
      ru: "Находится в ядре, заряд положительный. Что это за частица?",
      en: "It is in the nucleus and has a positive charge. Which particle is it?",
    },
  },
  {
    id: "t2",
    prompt: {
      kk: "Ядроның айналасында қозғалады, заряды теріс. Бұл қай бөлшек?",
      ru: "Находится вокруг ядра, заряд отрицательный. Что это за частица?",
      en: "It is found around the nucleus and has a negative charge. Which particle is it?",
    },
  },
  {
    id: "t3",
    prompt: {
      kk: "Ядрода орналасқан, заряды жоқ. Бұл қай бөлшек?",
      ru: "Находится в ядре, заряда нет. Что это за частица?",
      en: "It is in the nucleus and has no charge. Which particle is it?",
    },
  },
  {
    id: "t4",
    prompt: {
      kk: "Осы бөлшектердің саны элементті анықтайды (атомдық нөмір). Бұл қай бөлшек?",
      ru: "Число этих частиц определяет элемент (атомный номер). Что это за частица?",
      en: "The number of these particles defines the element (atomic number). Which particle is it?",
    },
  },
  {
    id: "t5",
    prompt: {
      kk: "Үш бөлшектің ішіндегі ең жеңілі. Бұл қай бөлшек?",
      ru: "Самая лёгкая из трёх частиц. Что это за частица?",
      en: "The lightest of the three particles. Which particle is it?",
    },
  },
];
