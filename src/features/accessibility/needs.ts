/** Delivery needs a learner may choose to share with the teachers of their groups. No diagnoses. */
export const SHAREABLE_NEEDS = ["captions", "extraTime", "stepByStep", "keyboard", "audio", "textCommunication"] as const;
export type ShareableNeed = (typeof SHAREABLE_NEEDS)[number];
