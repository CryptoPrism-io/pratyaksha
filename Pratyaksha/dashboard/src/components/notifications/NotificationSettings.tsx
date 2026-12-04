// Notification Settings Component
import { useNotifications } from "@/hooks/useNotifications"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getDefaultTimesForFrequency,
  getFrequencyLabel,
  type NotificationFrequency,
} from "@/lib/notifications"

// Common timezones for selection
const TIMEZONES = [
  { value: "Asia/Kolkata", label: "India (IST, UTC+5:30)" },
  { value: "America/New_York", label: "Eastern Time (ET)" },
  { value: "America/Chicago", label: "Central Time (CT)" },
  { value: "America/Denver", label: "Mountain Time (MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Central European (CET)" },
  { value: "Europe/Berlin", label: "Berlin (CET)" },
  { value: "Asia/Dubai", label: "Dubai (GST, UTC+4)" },
  { value: "Asia/Singapore", label: "Singapore (SGT, UTC+8)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST, UTC+9)" },
  { value: "Australia/Sydney", label: "Sydney (AEST)" },
  { value: "Pacific/Auckland", label: "Auckland (NZST)" },
  { value: "UTC", label: "UTC" },
]

const PRIMARY =
  "inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
const HAIRLINE =
  "inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded border border-border bg-transparent px-4 text-sm font-medium transition-colors hover:text-primary disabled:opacity-50"
const TIME = "min-h-11 rounded border border-border bg-background px-3 font-mono text-sm tabular-nums"

export function NotificationSettings() {
  const {
    isSupported,
    permission,
    isEnabled,
    isLoading,
    error,
    preferences,
    enableNotifications,
    disableNotifications,
    updatePreferences,
  } = useNotifications()

  // Not supported state
  if (!isSupported) {
    return (
      <div className="border-t border-border py-3 text-sm">
        <p className="font-medium">Reminders are not available here</p>
        <p className="text-muted-foreground">This browser does not support push notifications.</p>
      </div>
    )
  }

  // Permission denied state
  if (permission === "denied") {
    return (
      <div className="border-t border-border py-3 text-sm">
        <p className="font-medium text-destructive">Notifications are blocked</p>
        <p className="text-muted-foreground">Allow notifications for this site in your browser settings to get reminders.</p>
      </div>
    )
  }

  // Handle frequency change - update custom times to defaults for the new frequency
  const handleFrequencyChange = (value: NotificationFrequency) => {
    const defaultTimes = getDefaultTimesForFrequency(value)
    updatePreferences({
      frequency: value,
      customTimes: defaultTimes,
    })
  }

  // Handle custom time change
  const handleTimeChange = (index: number, value: string) => {
    const newTimes = [...preferences.customTimes]
    newTimes[index] = value
    updatePreferences({ customTimes: newTimes })
  }

  return (
    <div className="text-sm">
      {error && (
        <div className="border-t border-border py-3">
          <p className="font-medium text-destructive">Reminders could not be set up</p>
          <p className="text-muted-foreground">{error}</p>
        </div>
      )}

      {/* Main toggle */}
      <div className="flex items-center justify-between gap-4 border-t border-border py-3">
        <div className="min-w-0">
          <p className="font-medium">Push notifications</p>
          <p className="text-muted-foreground">
            {isEnabled ? "On: you get journaling reminders." : "Off. Turn on to get journaling reminders."}
          </p>
        </div>
        <button
          id="notifications-toggle"
          type="button"
          onClick={isEnabled ? disableNotifications : enableNotifications}
          disabled={isLoading}
          className={isEnabled ? HAIRLINE : PRIMARY}
        >
          {isEnabled ? "Turn off" : isLoading ? "Turning on…" : "Turn on"}
        </button>
      </div>

      {isEnabled && (
        <>
          <div className="space-y-2 border-t border-border py-3">
            <p className="font-medium">Time zone</p>
            <Select
              value={preferences.timezone}
              onValueChange={(value) => updatePreferences({ timezone: value })}
            >
              <SelectTrigger aria-label="Time zone" className="min-h-11 w-full shadow-none">
                <SelectValue placeholder="Select time zone" />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Taken from your browser. Change it if it is wrong.</p>
          </div>

          <div className="space-y-2 border-t border-border py-3">
            <p className="font-medium">How often</p>
            <RadioGroup
              value={preferences.frequency}
              onValueChange={(value) => handleFrequencyChange(value as NotificationFrequency)}
              className="gap-0"
            >
              {(["hourly", "3x_daily", "2x_daily", "1x_daily"] as NotificationFrequency[]).map((freq) => (
                <Label key={freq} htmlFor={freq} className="flex min-h-11 cursor-pointer items-center gap-3 font-normal">
                  <RadioGroupItem value={freq} id={freq} />
                  {getFrequencyLabel(freq)}
                </Label>
              ))}
            </RadioGroup>

            {preferences.frequency !== "hourly" && preferences.customTimes.length > 0 && (
              <div className="space-y-1 pt-1">
                <p className="text-xs text-muted-foreground">Reminder times</p>
                <div className="flex flex-wrap gap-3">
                  {preferences.customTimes.map((time, index) => (
                    <input
                      key={index}
                      type="time"
                      aria-label={`Reminder time ${index + 1}`}
                      value={time}
                      onChange={(e) => handleTimeChange(index, e.target.value)}
                      className={TIME}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-border py-3">
            <p className="font-medium">Quiet hours</p>
            <p className="text-muted-foreground">No reminders between these times.</p>
            <div className="flex flex-wrap items-center gap-3">
              <Label htmlFor="quiet-start" className="font-normal text-muted-foreground">From</Label>
              <input
                type="time"
                id="quiet-start"
                value={preferences.quietHoursStart}
                onChange={(e) => updatePreferences({ quietHoursStart: e.target.value })}
                className={TIME}
              />
              <Label htmlFor="quiet-end" className="font-normal text-muted-foreground">to</Label>
              <input
                type="time"
                id="quiet-end"
                value={preferences.quietHoursEnd}
                onChange={(e) => updatePreferences({ quietHoursEnd: e.target.value })}
                className={TIME}
              />
            </div>
          </div>

          <Label htmlFor="streak-risk" className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-border py-3 font-normal">
            <span>
              <span className="block font-medium">Streak at risk</span>
              <span className="block text-muted-foreground">A reminder when your streak might end.</span>
            </span>
            <Switch
              id="streak-risk"
              checked={preferences.streakAtRisk}
              onCheckedChange={(checked) => updatePreferences({ streakAtRisk: checked })}
            />
          </Label>

          <Label htmlFor="weekly-summary" className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-border py-3 font-normal">
            <span>
              <span className="block font-medium">Weekly summary</span>
              <span className="block text-muted-foreground">Your week in review, every Sunday.</span>
            </span>
            <Switch
              id="weekly-summary"
              checked={preferences.weeklySummary}
              onCheckedChange={(checked) => updatePreferences({ weeklySummary: checked })}
            />
          </Label>
        </>
      )}
    </div>
  )
}
