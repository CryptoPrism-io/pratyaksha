import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { ReflectionQuestion } from "../../lib/lifeBlueprintQuestions";
import { TAB_BAR_HEIGHT_PX } from "../../lib/thumbLayout";
import { cn } from "../../lib/utils";
import {
  questionPart,
  sectionDescription,
  sectionTitle,
  type Section,
} from "./sections";
import { controls, label } from "./ui";

interface Props {
  section: Section;
  question: ReflectionQuestion;
  index: number;
  total: number;
  answer: string;
  phone: boolean;
  onAnswerChange: (value: string) => void;
  onContents: () => void;
  onClose: () => void;
  onBack: () => void;
  onSkip: () => void;
  onNext: () => void;
}

/** Follow-ups are written without a full stop; most need one, a few already end in "?". */
function withStop(text: string): string {
  return /[.?!]$/.test(text) ? text : `${text}.`;
}

/** One question at a time: the question in the serif, a hairline field, and the actions under it. */
export function BlueprintQuestion(props: Props) {
  const { section, question, index, total, answer, phone } = props;
  const c = controls(phone);
  const fieldId = useId();
  const hintId = useId();
  const part = questionPart(section, question.id);
  const last = index === total - 1;
  const rootRef = useRef<HTMLDivElement>(null);
  const pinned = usePinnedActions(rootRef, phone);

  return (
    <div ref={rootRef}>
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={props.onContents}
          className={cn(c.quiet, "-ml-2")}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          All parts
        </button>
        <button
          type="button"
          onClick={props.onClose}
          className={cn(c.quiet, "-mr-2")}
        >
          Close
        </button>
      </div>

      <div className="mt-3 border-t-2 border-foreground pt-4">
        <h3 className="font-serif text-xl font-medium tracking-tight">
          {sectionTitle(section)}
        </h3>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {sectionDescription(section)}
        </p>
        <p className={cn(label, "mt-3")}>
          {part && <>{part} · </>}
          Question <span className="font-mono tabular-nums">
            {index + 1}
          </span>{" "}
          of <span className="font-mono tabular-nums">{total}</span>
        </p>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <label
          htmlFor={fieldId}
          className="block font-serif text-2xl font-medium leading-snug tracking-tight"
        >
          {question.question}
        </label>
        {question.followUp && (
          <p id={hintId} className="mt-2 text-sm text-muted-foreground">
            {withStop(question.followUp)}
          </p>
        )}

        {question.examples && question.examples.length > 0 && (
          <div className="mt-5">
            <p className={label}>Start from an example</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {question.examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => props.onAnswerChange(example)}
                  className={cn(
                    c.hairline,
                    "whitespace-normal px-3 text-left font-normal",
                  )}
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

        <textarea
          id={fieldId}
          aria-describedby={question.followUp ? hintId : undefined}
          value={answer}
          onChange={(e) => props.onAnswerChange(e.target.value)}
          placeholder={question.placeholder || "Take your time."}
          className="mt-5 block min-h-[160px] w-full resize-y rounded border border-border bg-transparent p-3 text-base leading-relaxed text-foreground placeholder:text-muted-foreground"
          autoFocus
        />
        <p className={cn(label, "mt-1.5 text-right")}>
          <span className="font-mono tabular-nums">{answer.length}</span>{" "}
          characters
        </p>
      </div>

      {/* On a phone the actions sit above the tab bar while the question is on screen, in reach of a thumb. */}
      <div className={cn(phone && "min-h-[69px]")}>
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-t border-border bg-background py-3",
            pinned && "fixed inset-x-0 z-40 px-4",
          )}
          style={
            pinned
              ? {
                  bottom: `calc(${TAB_BAR_HEIGHT_PX}px + env(safe-area-inset-bottom))`,
                }
              : undefined
          }
        >
          <button type="button" onClick={props.onBack} className={c.hairline}>
            {index === 0 ? "All parts" : "Back"}
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={props.onSkip} className={c.quiet}>
              Skip
            </button>
            <button
              type="button"
              onClick={props.onNext}
              disabled={!answer.trim()}
              className={c.primary}
            >
              {last ? "Done" : "Continue"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** True while any of the question is on screen, on a phone. The page body scrolls, so `sticky` cannot work here. */
function usePinnedActions(
  ref: React.RefObject<HTMLElement>,
  phone: boolean,
): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!phone || !el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, phone]);
  return phone && visible;
}
