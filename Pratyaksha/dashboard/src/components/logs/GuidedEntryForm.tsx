import { useState, useRef, useEffect } from "react"
import { Mic, MicOff, Send, Loader2, Brain, Sparkles, Sun, Moon, Heart, CloudRain, Target, Pencil, WifiOff, X, ChevronDown } from "lucide-react"
import { Button } from "../ui/button"
import { useSpeechToText } from "../../hooks/useSpeechToText"
import { useStreak, STREAK_MILESTONES } from "../../hooks/useStreak"
import { useEntries } from "../../hooks/useEntries"
import { useOffline } from "../../contexts/OfflineContext"
import { useKarma } from "../../contexts/KarmaContext"
import { toast } from "sonner"
import { cn } from "../../lib/utils"
import { ERROR_MESSAGES } from "../../lib/errorMessages"
import { UNLOCK_THRESHOLDS } from "../../lib/gamificationStorage"
import { TOPICS } from "../gamification/SoulMappingProgress"
import confetti from "canvas-confetti"

// Entry modes with their prompts/nudges
interface EntryMode {
  id: string
  name: string
  icon: React.ReactNode
  color: string
  bgColor: string
  borderColor: string
  nudges: string[]
  description: string
}

/** A quick mode, or a Soul Mapping topic (which has no icon). */
type ActiveMode = Pick<EntryMode, "id" | "name" | "nudges"> & Partial<Pick<EntryMode, "icon" | "color">>

// Quick daily logging modes
const ENTRY_MODES: EntryMode[] = [
  {
    id: "morning",
    name: "Morning Check-in",
    icon: <Sun className="h-6 w-6" />,
    color: "text-amber-500",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/30 hover:border-amber-500/60",
    description: "Start your day with intention",
    nudges: [
      "How am I feeling this morning?",
      "What's my energy level right now?",
      "What am I looking forward to today?",
      "One thing I want to accomplish...",
    ],
  },
  {
    id: "evening",
    name: "End of Day",
    icon: <Moon className="h-6 w-6" />,
    color: "text-indigo-400",
    bgColor: "bg-indigo-500/10",
    borderColor: "border-indigo-500/30 hover:border-indigo-500/60",
    description: "Reflect on your day",
    nudges: [
      "How did today go overall?",
      "What went well today?",
      "What was challenging?",
      "How am I feeling now?",
    ],
  },
  {
    id: "gratitude",
    name: "Gratitude",
    icon: <Heart className="h-6 w-6" />,
    color: "text-rose-400",
    bgColor: "bg-rose-500/10",
    borderColor: "border-rose-500/30 hover:border-rose-500/60",
    description: "Appreciate the good",
    nudges: [
      "Something I'm grateful for today...",
      "A person who made a difference...",
      "A moment that made me smile...",
      "Something I often take for granted...",
    ],
  },
  {
    id: "stress",
    name: "Stress Release",
    icon: <CloudRain className="h-6 w-6" />,
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/10",
    borderColor: "border-cyan-500/30 hover:border-cyan-500/60",
    description: "Let it all out",
    nudges: [
      "What's weighing on my mind?",
      "How is this affecting me?",
      "What's within my control?",
      "One small step I can take...",
    ],
  },
  {
    id: "goals",
    name: "Goal Check",
    icon: <Target className="h-6 w-6" />,
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
    borderColor: "border-emerald-500/30 hover:border-emerald-500/60",
    description: "Track your progress",
    nudges: [
      "What goal am I working on?",
      "Progress I've made so far...",
      "Obstacles I'm facing...",
      "My next step will be...",
    ],
  },
  {
    id: "free",
    name: "Free Write",
    icon: <Pencil className="h-6 w-6" />,
    color: "text-purple-400",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/30 hover:border-purple-500/60",
    description: "Express yourself freely",
    nudges: [
      "What's on your mind right now?",
      "No structure needed - just flow...",
      "Let your thoughts guide you...",
    ],
  },
]

// Profile category with depth levels
interface ProfileCategory {
  id: string
  name: string
  description: string
  tier: "surface" | "deep" | "core" // Progressive unlock levels
  nudges: string[]
}

// Deep self-discovery profile categories organized by depth
const PROFILE_CATEGORIES: ProfileCategory[] = [
  // === SURFACE LEVEL (Easy to start) ===
  {
    id: "childhood",
    name: "Childhood Memories",
    description: "Early life experiences",
    tier: "surface",
    nudges: [
      "What's your earliest happy memory?",
      "Describe your childhood home...",
      "What games did you love playing?",
      "A smell or sound that takes you back...",
      "What did you dream of becoming?",
    ],
  },
  {
    id: "joys",
    name: "Peak Joys",
    description: "Your happiest moments",
    tier: "surface",
    nudges: [
      "The happiest day of your life...",
      "An achievement you're most proud of...",
      "A moment of pure bliss...",
      "When did you feel most alive?",
      "A time you laughed until you cried...",
    ],
  },
  {
    id: "friendships",
    name: "Friendships",
    description: "Friends through the years",
    tier: "surface",
    nudges: [
      "Who was your first best friend?",
      "A friendship that changed you...",
      "Friends you've lost touch with...",
      "What makes you a good friend?",
      "Your deepest friendship today...",
    ],
  },
  {
    id: "interests",
    name: "Passions & Hobbies",
    description: "What lights you up",
    tier: "surface",
    nudges: [
      "What activity makes you lose track of time?",
      "A hobby you've always wanted to try...",
      "What did you love doing as a kid that you stopped?",
      "What would you do if money wasn't a concern?",
      "A skill you're proud of developing...",
    ],
  },

  // === DEEP LEVEL (Requires more trust) ===
  {
    id: "parents",
    name: "Parental Bond",
    description: "Your relationship with parents",
    tier: "deep",
    nudges: [
      "How would you describe your mother?",
      "How would you describe your father?",
      "What did they teach you about life?",
      "A moment you felt truly loved by them...",
      "Something you wish they understood...",
      "How has your relationship evolved?",
    ],
  },
  {
    id: "siblings",
    name: "Siblings & Family",
    description: "Brothers, sisters, extended family",
    tier: "deep",
    nudges: [
      "Describe your sibling relationships...",
      "A favorite memory with your siblings...",
      "How did birth order affect you?",
      "Family traditions that shaped you...",
      "Extended family that influenced you...",
    ],
  },
  {
    id: "love",
    name: "Love & Romance",
    description: "Romantic relationships",
    tier: "deep",
    nudges: [
      "Your first love - what was it like?",
      "What do you need most in a partner?",
      "A relationship that taught you the most...",
      "What patterns do you notice in your relationships?",
      "Your definition of love has changed how?",
      "What's your attachment style?",
    ],
  },
  {
    id: "career",
    name: "Work & Purpose",
    description: "Career and calling",
    tier: "deep",
    nudges: [
      "What work makes you feel meaningful?",
      "A career moment you're proud of...",
      "What would your ideal workday look like?",
      "How do you define success?",
      "What's holding you back professionally?",
      "If you could start over, what would you do?",
    ],
  },
  {
    id: "turning-points",
    name: "Turning Points",
    description: "Moments that changed everything",
    tier: "deep",
    nudges: [
      "A decision that altered your life path...",
      "When did you become an adult?",
      "A moment that shattered your worldview...",
      "The hardest choice you ever made...",
      "A door that closed but opened another...",
    ],
  },
  {
    id: "body",
    name: "Body & Health",
    description: "Physical self relationship",
    tier: "deep",
    nudges: [
      "How do you feel about your body?",
      "What does your body need that you ignore?",
      "A health scare that changed your perspective...",
      "How has your relationship with your body evolved?",
      "What would you tell your younger self about health?",
    ],
  },

  // === CORE LEVEL (Deep vulnerability) ===
  {
    id: "wounds",
    name: "Emotional Wounds",
    description: "Traumas and healing",
    tier: "core",
    nudges: [
      "A pain you've carried for years...",
      "When did you first feel truly hurt?",
      "Something you've never told anyone...",
      "A betrayal that changed you...",
      "How have you grown from pain?",
      "What still needs healing?",
    ],
  },
  {
    id: "fears",
    name: "Deepest Fears",
    description: "What haunts you",
    tier: "core",
    nudges: [
      "What fear controls your decisions?",
      "Your recurring nightmare or anxiety...",
      "What are you afraid people will find out?",
      "A fear you've overcome and how...",
      "What would you do if you weren't afraid?",
      "The fear beneath all other fears...",
    ],
  },
  {
    id: "regrets",
    name: "Regrets & What-Ifs",
    description: "Roads not taken",
    tier: "core",
    nudges: [
      "Your biggest regret in life...",
      "A relationship you wish you'd handled differently...",
      "Something you wish you'd said to someone...",
      "A version of your life you wonder about...",
      "How do you make peace with regret?",
    ],
  },
  {
    id: "shadow",
    name: "Shadow Self",
    description: "The parts you hide",
    tier: "core",
    nudges: [
      "A part of yourself you're ashamed of...",
      "When do you act against your values?",
      "What triggers your worst behavior?",
      "A secret desire you judge yourself for...",
      "The person you are when no one's watching...",
      "What would your enemies say about you?",
    ],
  },
  {
    id: "identity",
    name: "Core Identity",
    description: "Who you really are",
    tier: "core",
    nudges: [
      "What values define you at your core?",
      "What brings you true meaning?",
      "How do you want to be remembered?",
      "What's your biggest contradiction?",
      "What makes you uniquely you?",
      "Who are you when you strip away all roles?",
    ],
  },
  {
    id: "beliefs",
    name: "Beliefs & Spirituality",
    description: "What you believe in",
    tier: "core",
    nudges: [
      "What do you believe happens after death?",
      "How has your spirituality evolved?",
      "A belief you hold that others might judge...",
      "What gives your life ultimate meaning?",
      "When do you feel connected to something greater?",
      "What questions keep you up at night?",
    ],
  },
  {
    id: "mortality",
    name: "Death & Legacy",
    description: "Facing the end",
    tier: "core",
    nudges: [
      "How do you feel about your mortality?",
      "What do you want your legacy to be?",
      "If you had one year left, what would you do?",
      "A death that profoundly affected you...",
      "What would you want said at your funeral?",
      "What are you leaving unfinished?",
    ],
  },
]

// The three levels, in the order they open
const TIERS = [
  { tier: "surface", label: "Surface", description: "easy starting points", threshold: UNLOCK_THRESHOLDS.SURFACE },
  { tier: "deep", label: "Deep", description: "requires reflection", threshold: UNLOCK_THRESHOLDS.DEEP },
  { tier: "core", label: "Core", description: "deepest vulnerability", threshold: UNLOCK_THRESHOLDS.CORE },
] as const

function triggerConfetti() {
  confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } })
  setTimeout(() => confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0 } }), 150)
  setTimeout(() => confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1 } }), 300)
}

const PROCESSING_STEPS = [
  { label: "Classifying intent...", icon: "brain" },
  { label: "Analyzing emotions...", icon: "sparkles" },
  { label: "Extracting themes...", icon: "brain" },
  { label: "Generating insights...", icon: "sparkles" },
  { label: "Saving to database...", icon: "brain" },
]

interface GuidedEntryFormProps {
  onSuccess?: () => void
  initialPrompt?: string // Pre-filled prompt from SmartPromptCard or DailyReflectionCard
  initialSoulMappingTopicId?: string // Soul mapping topic to activate alongside the prompt
}

export function GuidedEntryForm({ onSuccess, initialPrompt, initialSoulMappingTopicId }: GuidedEntryFormProps) {
  const [activeMode, setActiveMode] = useState<ActiveMode | null>(null)
  const [text, setText] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStep, setProcessingStep] = useState(0)
  const [, setCurrentNudgeIndex] = useState(0)
  const [showProfileSection, setShowProfileSection] = useState(false)
  const [activeSoulMappingTopicId, setActiveSoulMappingTopicId] = useState<string | null>(null)

  // Ref for scrolling to top of form
  const formRef = useRef<HTMLDivElement>(null)

  // Handle initial prompt and optional soul mapping topic
  const prevInitialPrompt = useRef<string | undefined>(undefined)
  const prevSoulMappingTopic = useRef<string | undefined>(undefined)
  useEffect(() => {
    const soulTopicChanged = initialSoulMappingTopicId && initialSoulMappingTopicId !== prevSoulMappingTopic.current
    const promptChanged = initialPrompt && initialPrompt !== prevInitialPrompt.current

    if (soulTopicChanged) {
      prevSoulMappingTopic.current = initialSoulMappingTopicId
      prevInitialPrompt.current = initialPrompt
      const topic = PROFILE_CATEGORIES.find(c => c.id === initialSoulMappingTopicId)
      if (topic) {
        setActiveMode({ id: topic.id, name: topic.name, nudges: topic.nudges })
        setCurrentNudgeIndex(0)
        setText(initialPrompt ?? topic.nudges[0])
        setActiveSoulMappingTopicId(initialSoulMappingTopicId)
        setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
      }
    } else if (promptChanged) {
      prevInitialPrompt.current = initialPrompt
      const freeWriteMode = ENTRY_MODES.find(m => m.id === "free")
      if (freeWriteMode) {
        setActiveMode(freeWriteMode)
        setText(initialPrompt + "\n\n")
      }
    }
  }, [initialPrompt, initialSoulMappingTopicId])

  const { isOnline, submitEntry } = useOffline()
  const { data: entries = [] } = useEntries()
  const { streak } = useStreak(entries)
  const { earnKarma, recordSoulMappingCompletion, isTierUnlocked, isTopicCompleted, soulMappingProgress } = useKarma()
  const entryCountBeforeSubmit = useRef(entries.length)

  const {
    isRecording,
    isProcessing: isSpeechProcessing,
    duration: recordingDuration,
    startRecording,
    stopRecording,
  } = useSpeechToText({
    processIntent: true,
    onTranscript: (result) => {
      setText((prev) => {
        const newText = result.cleanedText || result.rawText
        if (prev && !prev.endsWith(" ") && !prev.endsWith("\n")) {
          return prev + " " + newText
        }
        return prev + newText
      })
      toast.success("Voice transcribed!", { duration: 2000 })
    },
    onError: (error) => {
      toast.error("Voice Recording Issue", { description: error || ERROR_MESSAGES.VOICE_ERROR })
    },
  })

  const isVoiceSupported = typeof MediaRecorder !== "undefined"

  // Select a soul mapping topic — fills textarea with first nudge
  const handleSelectMode = (mode: ActiveMode, isSoulMapping = false) => {
    setActiveMode(mode)
    setCurrentNudgeIndex(0)
    setText(mode.nudges[0])
    setActiveSoulMappingTopicId(isSoulMapping ? mode.id : null)

    // Scroll to top of form after selection
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  // Select a quick mode nudge pill — asks if text exists
  const handleSelectNudge = (mode: EntryMode) => {
    // Toggle off if already selected
    if (activeMode?.id === mode.id) {
      setActiveMode(null)
      setActiveSoulMappingTopicId(null)
      return
    }

    if (text.trim()) {
      toast.warning(`Replace text with "${mode.name}" prompt?`, {
        action: {
          label: "Replace",
          onClick: () => {
            setActiveMode(mode)
            setCurrentNudgeIndex(0)
            setText(mode.nudges[0])
            setActiveSoulMappingTopicId(null)
          },
        },
        duration: 5000,
      })
    } else {
      setActiveMode(mode)
      setCurrentNudgeIndex(0)
      setText(mode.nudges[0])
      setActiveSoulMappingTopicId(null)
    }
  }

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const handleSubmit = async () => {
    if (!text.trim()) {
      toast.error("Empty Entry", { description: ERROR_MESSAGES.EMPTY_ENTRY })
      return
    }

    setIsProcessing(true)
    setProcessingStep(0)

    const stepInterval = isOnline
      ? setInterval(() => {
          setProcessingStep((prev) => (prev < PROCESSING_STEPS.length - 1 ? prev + 1 : prev))
        }, 1500)
      : null

    try {
      const { success, offline } = await submitEntry(text.trim())

      if (success) {
        // Award Karma for journal entry
        earnKarma("JOURNAL_ENTRY")

        // If this was a Soul Mapping entry, record completion
        if (activeSoulMappingTopicId) {
          recordSoulMappingCompletion(activeSoulMappingTopicId)
        }

        if (offline) {
          toast.success("Entry saved offline!", {
            description: "Your entry will sync when you're back online.",
            icon: <WifiOff className="h-4 w-4" />,
          })
        } else {
          const isFirstEntry = entryCountBeforeSubmit.current === 0
          const newStreak = streak + 1
          const hitMilestone = STREAK_MILESTONES.includes(newStreak as typeof STREAK_MILESTONES[number]) ? newStreak : null

          if (isFirstEntry) {
            triggerConfetti()
            toast.success("Welcome to Becoming!", {
              description: "Your first entry has been logged. Your journey begins now!",
              duration: 5000,
            })
          } else if (hitMilestone) {
            triggerConfetti()
            toast.success(`${hitMilestone} Day Milestone!`, { duration: 6000 })
          } else {
            toast.success("Entry saved!", {
              description: newStreak > 1 ? `Day ${newStreak} streak!` : "Your entry has been logged and analyzed.",
            })
          }
        }

        // Reset
        setText("")
        setActiveMode(null)
        setCurrentNudgeIndex(0)
        setActiveSoulMappingTopicId(null)
        onSuccess?.()
      }
    } catch (error) {
      console.error("Failed to process entry:", error)
      toast.error("Entry Not Saved", { description: ERROR_MESSAGES.PROCESS_ENTRY })
    } finally {
      if (stepInterval) clearInterval(stepInterval)
      setIsProcessing(false)
      setProcessingStep(0)
    }
  }

  const wordCount = text.trim().split(/\s+/).filter(Boolean).length

  // ==================== RENDER ====================

  return (
    <div ref={formRef} className="space-y-4">
      {/* Main Entry Card */}
      <div className="rounded-xl glass-card p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {activeMode ? (
              <>
                {activeSoulMappingTopicId ? (
                  <span className="text-xs text-muted-foreground">Soul Mapping · {TOPICS[activeMode.id]?.name ?? activeMode.name}</span>
                ) : (
                  <>
                    <span className={cn("flex [&_svg]:h-5 [&_svg]:w-5", activeMode.color)}>
                      {activeMode.icon}
                    </span>
                    <span className="font-medium text-sm">{activeMode.name}</span>
                  </>
                )}
                <button
                  onClick={() => { setActiveMode(null); setActiveSoulMappingTopicId(null) }}
                  className="rounded p-0.5 hover:bg-muted transition-colors"
                  aria-label="Clear selected mode"
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </>
            ) : (
              <h2 className="text-base font-medium text-muted-foreground">What's on your mind?</h2>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-500/10 text-amber-600 text-xs font-medium">
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </div>
            )}
            {isVoiceSupported && (
              <button
                onClick={() => isRecording ? stopRecording() : startRecording()}
                disabled={isProcessing || isSpeechProcessing}
                aria-label={isRecording ? "Stop recording" : "Start voice recording"}
                className={cn(
                  "rounded-full p-2 transition-colors",
                  isRecording
                    ? "bg-red-500 text-white animate-pulse"
                    : isSpeechProcessing
                    ? "bg-primary/20 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {isSpeechProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isRecording ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Recording status */}
        {isRecording && (
          <div className="mb-2 flex items-center gap-2 text-sm text-red-500">
            <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            Recording... {formatDuration(recordingDuration)}
          </div>
        )}
        {isSpeechProcessing && (
          <div className="mb-2 flex items-center gap-2 text-sm text-primary">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Transcribing...
          </div>
        )}

        {/* Textarea */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !isProcessing) {
              e.preventDefault()
              handleSubmit()
            }
          }}
          placeholder="Start writing..."
          className="min-h-[200px] w-full resize-none rounded-lg border bg-background p-4 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
          disabled={isProcessing}
          autoFocus
        />

        {/* Mode nudge pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground shrink-0">Need a prompt?</span>
          {ENTRY_MODES.map((mode) => (
            <button
              key={mode.id}
              onClick={() => handleSelectNudge(mode)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                activeMode?.id === mode.id
                  ? cn(mode.bgColor, mode.color, "border-current")
                  : "border-border text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground"
              )}
            >
              <span className="flex [&_svg]:h-3 [&_svg]:w-3">{mode.icon}</span>
              {mode.name.split(" ")[0]}
            </button>
          ))}
        </div>

        {/* Processing indicator */}
        {isProcessing && (
          <div className="mt-4 rounded-lg border bg-muted/30 p-4">
            <div className="flex items-center gap-3">
              {PROCESSING_STEPS[processingStep]?.icon === "brain" ? (
                <Brain className="h-5 w-5 animate-pulse text-primary" />
              ) : (
                <Sparkles className="h-5 w-5 animate-pulse text-primary" />
              )}
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {PROCESSING_STEPS[processingStep]?.label || "Processing..."}
                </p>
                <div className="mt-2 flex gap-1">
                  {PROCESSING_STEPS.map((_, index) => (
                    <div
                      key={index}
                      className={cn(
                        "h-1 flex-1 rounded-full transition-colors",
                        index <= processingStep ? "bg-primary" : "bg-muted"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {wordCount} {wordCount === 1 ? "word" : "words"}
          </span>
          <Button
            onClick={handleSubmit}
            disabled={!text.trim() || isProcessing || isRecording}
            className="min-w-[120px]"
          >
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Log Entry
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Soul Mapping: the topics as ruled rows, by level */}
      <section aria-labelledby="soul-mapping-title" className="border-t border-border pt-4">
        <h2 id="soul-mapping-title" className="font-serif text-lg font-medium">
          <button
            type="button"
            onClick={() => setShowProfileSection(!showProfileSection)}
            aria-expanded={showProfileSection}
            className="flex min-h-11 w-full items-center justify-between gap-4 text-left transition-colors hover:text-primary"
          >
            Soul Mapping
            <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground", showProfileSection && "rotate-180")} aria-hidden />
          </button>
        </h2>
        <p className="text-sm text-muted-foreground">
          <span className="font-mono tabular-nums">{soulMappingProgress.completed}</span> of{" "}
          <span className="font-mono tabular-nums">{PROFILE_CATEGORIES.length}</span> topics answered, in three levels
        </p>

        {showProfileSection && (
          <div className="mt-4 space-y-6">
            {TIERS.map(({ tier, label, description, threshold }) => {
              const open = isTierUnlocked(tier)
              const progress = soulMappingProgress.byTier[tier]
              return (
                <div key={tier}>
                  <div className="flex items-baseline justify-between gap-4 pb-1 text-xs text-muted-foreground">
                    <h3 className="font-sans text-xs font-normal">
                      {label} ·{" "}
                      {open ? description : <>open after <span className="font-mono tabular-nums">{threshold}</span> entries</>}
                    </h3>
                    <span className="font-mono tabular-nums">
                      {progress.completed} of {progress.total} done
                    </span>
                  </div>
                  <ul className="border-b border-border">
                    {PROFILE_CATEGORIES.filter((c) => c.tier === tier).map((mode) => {
                      const completed = isTopicCompleted(mode.id)
                      return (
                        <li key={mode.id} className="border-t border-border">
                          <button
                            type="button"
                            onClick={() => handleSelectMode(mode, true)}
                            disabled={!open}
                            className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left text-sm transition-colors enabled:hover:text-primary disabled:text-muted-foreground"
                          >
                            <span>
                              {TOPICS[mode.id].name}
                              <span className="ml-2 text-xs text-muted-foreground">{mode.description}</span>
                            </span>
                            <span className={cn("shrink-0 text-xs", completed ? "text-primary" : "text-muted-foreground")}>
                              {completed ? "Done" : open ? "Write" : "Not open yet"}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
            <p className="text-xs text-muted-foreground">
              Start with Surface level and progress deeper as you feel comfortable. Each entry builds your personal profile.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
