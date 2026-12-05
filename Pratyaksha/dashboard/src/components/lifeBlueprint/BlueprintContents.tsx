import type { LifeBlueprint } from "../../lib/lifeBlueprintStorage";
import { cn } from "../../lib/utils";
import {
  GROUPS,
  SECTIONS,
  sectionDescription,
  sectionProgress,
  sectionTitle,
} from "./sections";
import { controls, label } from "./ui";

interface Props {
  blueprint: LifeBlueprint;
  phone: boolean;
  onOpen: (index: number) => void;
  onClose: () => void;
}

/** Every part of the Blueprint as ruled rows, with how far each one has got. */
export function BlueprintContents({
  blueprint,
  phone,
  onOpen,
  onClose,
}: Props) {
  const c = controls(phone);
  const done = SECTIONS.filter(
    (s) => sectionProgress(blueprint, s).done,
  ).length;
  const answers = blueprint.responses.length;

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-foreground">
          <span className="font-mono tabular-nums">{done}</span> of{" "}
          <span className="font-mono tabular-nums">{SECTIONS.length}</span>{" "}
          parts done, <span className="font-mono tabular-nums">{answers}</span>{" "}
          {answers === 1 ? "answer" : "answers"} written. Open any part; answers
          save as you go.
        </p>
        <button
          type="button"
          onClick={onClose}
          className={cn(c.quiet, "-mt-2 shrink-0")}
        >
          Close
        </button>
      </div>

      {GROUPS.map((group) => (
        <div key={group.label} className="mt-6">
          <p className={label}>{group.label}</p>
          <ul aria-label={group.label} className="mt-2 border-b border-border">
            {group.indices.map((index) => {
              const section = SECTIONS[index];
              const progress = sectionProgress(blueprint, section);
              return (
                <li key={index} className="border-t border-border">
                  <button
                    type="button"
                    onClick={() => onOpen(index)}
                    className={cn(
                      "group flex w-full items-center justify-between gap-4 py-2.5 text-left",
                      phone ? "min-h-14" : "min-h-12",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                        {sectionTitle(section)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {sectionDescription(section)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-xs">
                      {progress.done && (
                        <span className="mr-2 text-primary">Done</span>
                      )}
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {progress.answered} of {progress.total}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
