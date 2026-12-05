import {
  LIFE_CATEGORIES,
  TIME_HORIZONS,
  OPENING_QUESTIONS,
  FEAR_QUESTIONS,
  type ReflectionQuestion,
} from "../../lib/lifeBlueprintQuestions";
import {
  getQuestionResponse,
  isSectionCompleted,
  type LifeBlueprint,
} from "../../lib/lifeBlueprintStorage";

/** One part of the Blueprint: a run of questions answered one at a time. */
export type Section =
  | { type: "opening" }
  | { type: "category"; categoryId: string }
  | { type: "fears" }
  | { type: "timeHorizon"; horizonId: string };

export const SECTIONS: Section[] = [
  { type: "opening" },
  ...LIFE_CATEGORIES.map((c) => ({
    type: "category" as const,
    categoryId: c.id,
  })),
  { type: "fears" },
  ...TIME_HORIZONS.map((h) => ({
    type: "timeHorizon" as const,
    horizonId: h.id,
  })),
];

/** The contents list, in reading order; indices point into SECTIONS. */
export const GROUPS: { label: string; indices: number[] }[] = [
  { label: "Start here", indices: [0, 7] },
  { label: "Six life areas", indices: [1, 2, 3, 4, 5, 6] },
  { label: "Horizons", indices: [8, 9, 10, 11, 12] },
];

/** "Career & Purpose" → "Career and purpose"; "6 Months" → "6 months". */
function sentenceCase(name: string): string {
  const plain = name.replace(/\s*&\s*/g, " and ");
  return plain.charAt(0) + plain.slice(1).toLowerCase();
}

/** Stored in `completedSections`; the shape must not change. */
export function sectionId(section: Section): string {
  switch (section.type) {
    case "opening":
      return "opening";
    case "fears":
      return "fears";
    case "category":
      return `category-${section.categoryId}`;
    case "timeHorizon":
      return `horizon-${section.horizonId}`;
  }
}

export function sectionTitle(section: Section): string {
  switch (section.type) {
    case "opening":
      return "Opening questions";
    case "fears":
      return "Fears and what to avoid";
    case "category": {
      const cat = LIFE_CATEGORIES.find((c) => c.id === section.categoryId);
      return cat ? sentenceCase(cat.name) : "Life area";
    }
    case "timeHorizon": {
      const horizon = TIME_HORIZONS.find((h) => h.id === section.horizonId);
      return horizon ? sentenceCase(horizon.label) : "Horizon";
    }
  }
}

export function sectionDescription(section: Section): string {
  switch (section.type) {
    case "opening":
      return "The big picture, before the details";
    case "fears":
      return "The life you do not want, said plainly";
    case "category":
      return (
        LIFE_CATEGORIES.find((c) => c.id === section.categoryId)?.description ??
        ""
      );
    case "timeHorizon":
      return (
        TIME_HORIZONS.find((h) => h.id === section.horizonId)?.description ?? ""
      );
  }
}

export function sectionQuestions(section: Section): ReflectionQuestion[] {
  switch (section.type) {
    case "opening":
      return OPENING_QUESTIONS;
    case "fears":
      return FEAR_QUESTIONS;
    case "category": {
      const cat = LIFE_CATEGORIES.find((c) => c.id === section.categoryId);
      return cat
        ? [
            ...cat.visionQuestions,
            ...cat.antiVisionQuestions,
            ...cat.leverQuestions,
          ]
        : [];
    }
    case "timeHorizon":
      return (
        TIME_HORIZONS.find((h) => h.id === section.horizonId)?.questions ?? []
      );
  }
}

/** Inside a life area, which of its three parts a question belongs to. */
export function questionPart(
  section: Section,
  questionId: string,
): string | null {
  if (section.type !== "category") return null;
  const cat = LIFE_CATEGORIES.find((c) => c.id === section.categoryId);
  if (!cat) return null;
  if (cat.visionQuestions.some((q) => q.id === questionId))
    return "Your vision";
  if (cat.antiVisionQuestions.some((q) => q.id === questionId))
    return "What to avoid";
  if (cat.leverQuestions.some((q) => q.id === questionId))
    return "What moves it";
  return null;
}

export interface SectionProgress {
  answered: number;
  total: number;
  done: boolean;
}

export function sectionProgress(
  blueprint: LifeBlueprint,
  section: Section,
): SectionProgress {
  const questions = sectionQuestions(section);
  return {
    answered: questions.filter((q) => getQuestionResponse(blueprint, q.id))
      .length,
    total: questions.length,
    done: isSectionCompleted(blueprint, sectionId(section)),
  };
}
