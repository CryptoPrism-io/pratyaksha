// Life Blueprint: guided reflection, one question at a time.
import { useState, useEffect, useRef } from "react";
import {
  loadLifeBlueprint,
  saveLifeBlueprint,
  saveQuestionResponse,
  getQuestionResponse,
  markSectionCompleted,
  type LifeBlueprint,
} from "../../lib/lifeBlueprintStorage";
import { useLayout } from "../../lib/layoutMode";
import { cn } from "../../lib/utils";
import { SECTIONS, sectionId, sectionProgress, sectionQuestions } from "../lifeBlueprint/sections";
import { BlueprintContents } from "../lifeBlueprint/BlueprintContents";
import { BlueprintQuestion } from "../lifeBlueprint/BlueprintQuestion";
import { controls } from "../lifeBlueprint/ui";

interface LifeBlueprintGuidedProps {
  className?: string;
  onComplete?: () => void;
}

/** The unlock journey links here; arriving by that link opens the contents straight away. */
const LINK_HASH = "#life-blueprint";

export function LifeBlueprintGuided({ className }: LifeBlueprintGuidedProps) {
  const phone = useLayout() === "phone";
  const containerRef = useRef<HTMLElement>(null);
  const [blueprint, setBlueprint] = useState<LifeBlueprint>(() => loadLifeBlueprint());
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [isExpanded, setIsExpanded] = useState(
    () => typeof window !== "undefined" && window.location.hash === LINK_HASH,
  );
  // null = show the contents, number = answering that section
  const [activeSectionIndex, setActiveSectionIndex] = useState<number | null>(null);

  const currentSection = SECTIONS[currentSectionIndex];

  useEffect(() => {
    if (isExpanded && containerRef.current) {
      const t = setTimeout(() => {
        containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
      return () => clearTimeout(t);
    }
  }, [isExpanded, activeSectionIndex, currentSectionIndex, currentQuestionIndex]);

  useEffect(() => {
    saveLifeBlueprint(blueprint);
  }, [blueprint]);

  const questions = sectionQuestions(currentSection);
  const currentQuestion = questions[currentQuestionIndex];

  // Load the saved answer when the question changes
  useEffect(() => {
    if (currentQuestion) {
      setAnswer(getQuestionResponse(blueprint, currentQuestion.id) || "");
    }
  }, [currentQuestion?.id, blueprint]);

  const handleSaveAnswer = () => {
    if (!currentQuestion || !answer.trim()) return;
    setBlueprint(prev => saveQuestionResponse(prev, currentQuestion.id, answer.trim()));
  };

  const handleNext = () => {
    handleSaveAnswer();
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      setBlueprint(prev => markSectionCompleted(prev, sectionId(currentSection)));
      setActiveSectionIndex(null);
    }
  };

  const handlePrevious = () => {
    handleSaveAnswer();
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    } else {
      setActiveSectionIndex(null);
    }
  };

  const handleSkip = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      setActiveSectionIndex(null);
    }
  };

  const jumpToSection = (index: number) => {
    handleSaveAnswer();
    setCurrentSectionIndex(index);
    setCurrentQuestionIndex(0);
    setActiveSectionIndex(index);
  };

  const toContents = () => {
    handleSaveAnswer();
    setActiveSectionIndex(null);
  };

  const close = () => {
    handleSaveAnswer();
    setIsExpanded(false);
    setActiveSectionIndex(null);
  };

  const c = controls(phone);
  // A <section>, not a <div>: Profile's old wrapper restyles `> div` children from outside.
  const frame = cn("max-w-[720px] scroll-mt-20", className);

  if (!isExpanded) {
    const done = SECTIONS.filter(s => sectionProgress(blueprint, s).done).length;
    const answers = blueprint.responses.length;
    return (
      <section ref={containerRef} className={frame}>
        <p className="text-sm text-foreground">
          {answers === 0
            ? "Thirteen short parts: a few opening questions, six areas of your life, what you want to avoid, and where you want to be from 6 months to 10 years out. Answer at your own pace."
            : "Pick up where you left off, or go back and change an answer."}
        </p>
        <div className="mt-4 flex items-center justify-between gap-4 border-y border-border py-2">
          <p className="text-xs text-muted-foreground">
            <span className="font-mono tabular-nums text-foreground">{done}</span> of{" "}
            <span className="font-mono tabular-nums text-foreground">{SECTIONS.length}</span> parts done
            {answers > 0 && (
              <>
                {" · "}
                <span className="font-mono tabular-nums text-foreground">{answers}</span>{" "}
                {answers === 1 ? "answer" : "answers"}
              </>
            )}
          </p>
          <button type="button" onClick={() => setIsExpanded(true)} className={c.primary}>
            {answers === 0 ? "Start your blueprint" : "Open your blueprint"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section ref={containerRef} className={frame}>
      {activeSectionIndex !== null && currentQuestion ? (
        <BlueprintQuestion
          section={currentSection}
          question={currentQuestion}
          index={currentQuestionIndex}
          total={questions.length}
          answer={answer}
          phone={phone}
          onAnswerChange={setAnswer}
          onContents={toContents}
          onClose={close}
          onBack={handlePrevious}
          onSkip={handleSkip}
          onNext={handleNext}
        />
      ) : (
        <BlueprintContents blueprint={blueprint} phone={phone} onOpen={jumpToSection} onClose={close} />
      )}
    </section>
  );
}
