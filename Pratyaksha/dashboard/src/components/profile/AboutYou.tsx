import { BADGES, MEMORY_TOPICS, type BadgeId, type UserOnboardingProfile } from "../../lib/onboardingStorage"
import { Row, Rows, hairlineButton } from "./ui"

interface Field {
  label: string
  value: string
  mono?: boolean
}

const outOfFive = (n: number | null) => (n ? `${n} of 5` : null)

function topicLabel(id: string): string {
  return MEMORY_TOPICS.find((t) => t.id === id)?.label ?? id.replace(/-/g, " ")
}

/** The onboarding answers as label/value pairs, leaving out the ones never answered. */
function fields(p: UserOnboardingProfile): Field[] {
  const all: (Field | null)[] = [
    p.displayName ? { label: "Name", value: p.displayName } : null,
    p.ageRange ? { label: "Age", value: p.ageRange, mono: true } : null,
    p.sex ? { label: "Gender", value: p.sex.replace(/-/g, " ") } : null,
    p.location ? { label: "Location", value: p.location } : null,
    p.profession ? { label: "Work", value: p.profession } : null,
    outOfFive(p.stressLevel) ? { label: "Stress level", value: outOfFive(p.stressLevel)!, mono: true } : null,
    outOfFive(p.emotionalOpenness) ? { label: "Emotional openness", value: outOfFive(p.emotionalOpenness)!, mono: true } : null,
    outOfFive(p.reflectionFrequency) ? { label: "How often you reflect", value: outOfFive(p.reflectionFrequency)!, mono: true } : null,
    outOfFive(p.lifeSatisfaction) ? { label: "Life satisfaction", value: outOfFive(p.lifeSatisfaction)!, mono: true } : null,
    p.personalGoal ? { label: "Personal goal", value: p.personalGoal } : null,
    p.selectedMemoryTopics.length ? { label: "Topics to explore", value: p.selectedMemoryTopics.map(topicLabel).join(", ") } : null,
    p.badges.length ? { label: "Badges", value: (p.badges as BadgeId[]).map((b) => BADGES[b]?.name ?? b).join(", ") } : null,
  ]
  return all.filter((f): f is Field => f !== null)
}

interface AboutYouProps {
  profile: UserOnboardingProfile
  onEdit: () => void
}

/** What the person told Becoming at onboarding, or one line and a way to start. */
export function AboutYou({ profile, onEdit }: AboutYouProps) {
  const rows = fields(profile)
  if (rows.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Tell Becoming about your goals, stress and the topics you want to explore, and its prompts fit you better.
        </p>
        <button type="button" onClick={onEdit} className={hairlineButton}>
          Build your profile
        </button>
      </div>
    )
  }
  return (
    <>
      <Rows label="About you">
        {rows.map((f) => (
          <Row key={f.label} label={f.label} mono={f.mono}>
            {f.value}
          </Row>
        ))}
      </Rows>
      <button type="button" onClick={onEdit} className={`${hairlineButton} mt-4`}>
        Edit your profile
      </button>
    </>
  )
}
