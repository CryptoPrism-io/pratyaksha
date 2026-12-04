import { useEffect, useRef, useState } from "react"
import { useNavigate, useLocation, useSearchParams } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import { AuthFrame, InkMoth } from "../components/auth/AuthFrame"
import { toast } from "sonner"
import { Trash2, LogIn, Loader2 } from "lucide-react"
import { apiFetch } from "@/lib/api"

interface TestUserProfile {
  id: string
  displayName: string
  email: string
  profession: string
  ageRange: string
  stressLevel: number
  emotionalOpenness: number
  personalGoal: string
  initials: string
}

const TEST_USERS: TestUserProfile[] = [
  {
    id: "test-alice",
    displayName: "Alice Chen",
    email: "test-alice@pratyaksha.dev",
    profession: "Startup Founder",
    ageRange: "25-34",
    stressLevel: 4,
    emotionalOpenness: 4,
    personalGoal: "Scale SaaS to $1M ARR",
    initials: "AC",
  },
  {
    id: "test-bob",
    displayName: "Dr. Bob Williams",
    email: "test-bob@pratyaksha.dev",
    profession: "Clinical Psychologist",
    ageRange: "35-44",
    stressLevel: 2,
    emotionalOpenness: 5,
    personalGoal: "Help 1000 people overcome anxiety",
    initials: "BW",
  },
  {
    id: "test-carol",
    displayName: "Carol Nguyen",
    email: "test-carol@pratyaksha.dev",
    profession: "PhD Student (Neuro)",
    ageRange: "18-24",
    stressLevel: 5,
    emotionalOpenness: 3,
    personalGoal: "Complete PhD without burnout",
    initials: "CN",
  },
  {
    id: "test-david",
    displayName: "David Thompson",
    email: "test-david@pratyaksha.dev",
    profession: "Retired Engineer",
    ageRange: "55-64",
    stressLevel: 2,
    emotionalOpenness: 3,
    personalGoal: "Find meaning in retirement",
    initials: "DT",
  },
]

interface ExistingTestUser {
  firebaseUid: string
  displayName: string | null
  email: string
  profession: string | null
  entryCount: number
  embeddingCount: number
  createdAt: string | null
}

export function Signup() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { signInTestUser } = useAuth()
  const from = (location.state as { from?: string })?.from || "/dashboard"

  const [adminMode, setAdminMode] = useState(false)
  const [clickCount, setClickCount] = useState(0)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [existingUsers, setExistingUsers] = useState<ExistingTestUser[]>([])
  const [loadingUser, setLoadingUser] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [loadingList, setLoadingList] = useState(false)

  // Activate admin mode via URL param
  useEffect(() => {
    if (searchParams.get("dev") === "1") {
      setAdminMode(true)
    }
  }, [searchParams])

  // Fetch existing test users when admin mode activates
  useEffect(() => {
    if (adminMode) {
      fetchExistingUsers()
    }
  }, [adminMode])

  // Default redirect for non-admin visitors
  useEffect(() => {
    if (!adminMode && clickCount === 0) {
      const timer = setTimeout(() => {
        if (!adminMode) {
          navigate("/login", { state: { from }, replace: true })
        }
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [adminMode, navigate, from, clickCount])

  const handleLogoClick = () => {
    const newCount = clickCount + 1
    setClickCount(newCount)

    if (clickTimer.current) clearTimeout(clickTimer.current)

    if (newCount >= 5) {
      setAdminMode(true)
      setClickCount(0)
      return
    }

    clickTimer.current = setTimeout(() => setClickCount(0), 2000)
  }

  async function fetchExistingUsers() {
    setLoadingList(true)
    try {
      const res = await apiFetch("/api/test-users")
      const data = await res.json()
      if (data.success) {
        setExistingUsers(data.users)
      }
    } catch (err) {
      console.error("Failed to fetch test users:", err)
    } finally {
      setLoadingList(false)
    }
  }

  async function handleLoginAs(profile: TestUserProfile) {
    setLoadingUser(profile.id)
    try {
      // Upsert the test user in PostgreSQL
      const res = await apiFetch("/api/test-users/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firebaseUid: profile.id,
          displayName: profile.displayName,
          email: profile.email,
          personalization: {
            ageRange: profile.ageRange,
            profession: profile.profession,
            stressLevel: profile.stressLevel,
            emotionalOpenness: profile.emotionalOpenness,
            personalGoal: profile.personalGoal,
          },
        }),
      })
      const data = await res.json()

      if (!data.success) {
        toast.error(`Failed to create test user: ${data.error}`)
        return
      }

      // Sign in on the frontend
      signInTestUser(profile.id, profile.displayName, profile.email)
      toast.success(`Logged in as ${profile.displayName}`)
      navigate("/dashboard")
    } catch (err) {
      toast.error(`Error: ${err}`)
    } finally {
      setLoadingUser(null)
    }
  }

  async function handleDeleteUser(firebaseUid: string) {
    try {
      const res = await apiFetch(`/api/test-users/${firebaseUid}`, { method: "DELETE" })
      const data = await res.json()
      if (data.success) {
        toast.success(`Deleted ${firebaseUid}`)
        fetchExistingUsers()
      } else {
        toast.error(data.error)
      }
    } catch (err) {
      toast.error(`Error: ${err}`)
    }
  }

  async function handleDeleteAll() {
    setDeleting(true)
    try {
      const res = await apiFetch("/api/test-users/all", { method: "DELETE" })
      const data = await res.json()
      if (data.success) {
        toast.success(`Deleted ${data.deletedCount} test user(s)`)
        setExistingUsers([])
      } else {
        toast.error(data.error)
      }
    } catch (err) {
      toast.error(`Error: ${err}`)
    } finally {
      setDeleting(false)
    }
  }

  if (!adminMode) {
    // Minimal page with a clickable moth while the redirect happens
    return (
      <AuthFrame>
        <h1 className="sr-only">Start your journal</h1>
        <div className="flex justify-center">
          <button
            onClick={handleLogoClick}
            aria-label="Open admin"
            className="cursor-default rounded p-4"
          >
            <InkMoth className="h-12 w-auto" />
          </button>
        </div>
      </AuthFrame>
    )
  }

  const btn = "inline-flex min-h-9 items-center justify-center gap-2 rounded border border-border px-3 text-sm transition-colors disabled:opacity-50"

  return (
    <AuthFrame wide>
      <h1 className="font-serif text-3xl font-medium">Test user admin</h1>
      <p className="mt-3 text-muted-foreground">
        Placeholder users for checking multi-user behaviour. They are created in the database and are not real people.
      </p>

      <ul className="mt-8 border-t border-border">
        {TEST_USERS.map((profile) => {
          const existing = existingUsers.find((u) => u.firebaseUid === profile.id)
          const isLoading = loadingUser === profile.id
          return (
            <li key={profile.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4">
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {profile.displayName} <span className="text-xs font-normal text-muted-foreground">test data</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {profile.profession}. Age <span className="font-mono tabular-nums">{profile.ageRange}</span>, stress{" "}
                  <span className="font-mono tabular-nums">{profile.stressLevel}/5</span>, openness{" "}
                  <span className="font-mono tabular-nums">{profile.emotionalOpenness}/5</span>
                  {existing && (
                    <>
                      , <span className="font-mono tabular-nums">{existing.entryCount}</span> entries
                    </>
                  )}
                </p>
                <p className="text-sm italic text-muted-foreground">“{profile.personalGoal}”</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleLoginAs(profile)} disabled={isLoading} className={`${btn} hover:text-primary`}>
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" strokeWidth={1.5} />}
                  Login as {profile.displayName.split(" ")[0]}
                </button>
                {existing && (
                  <button onClick={() => handleDeleteUser(profile.id)} className={`${btn} text-destructive`} title="Delete this test user">
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    Delete
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-medium">Existing test users</h2>
          <button onClick={fetchExistingUsers} className="min-h-9 rounded px-2 text-sm text-primary underline underline-offset-4">
            Refresh
          </button>
        </div>

        {loadingList ? (
          <div className="flex items-center gap-2 py-4 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading...
          </div>
        ) : existingUsers.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No test users found. Click “Login as” above to create one.
          </p>
        ) : (
          <ul className="mt-3 border-t border-border">
            {existingUsers.map((u) => (
              <li key={u.firebaseUid} className="flex items-center justify-between gap-3 border-b border-border py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{u.displayName || u.firebaseUid}</p>
                  <p className="text-xs text-muted-foreground">
                    {u.profession ? `${u.profession}. ` : ""}
                    <span className="font-mono tabular-nums">{u.entryCount}</span> entries,{" "}
                    <span className="font-mono tabular-nums">{u.embeddingCount}</span> embeddings
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const profile = TEST_USERS.find((p) => p.id === u.firebaseUid)
                      if (profile) handleLoginAs(profile)
                      else {
                        signInTestUser(u.firebaseUid, u.displayName || u.firebaseUid, u.email)
                        toast.success(`Logged in as ${u.displayName || u.firebaseUid}`)
                        navigate("/dashboard")
                      }
                    }}
                    className={`${btn} hover:text-primary`}
                  >
                    Switch
                  </button>
                  <button onClick={() => handleDeleteUser(u.firebaseUid)} className={`${btn} text-destructive`}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {existingUsers.length > 0 && (
        <button onClick={handleDeleteAll} disabled={deleting} className={`${btn} mt-8 text-destructive`}>
          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" strokeWidth={1.5} />}
          Delete all test data
        </button>
      )}
    </AuthFrame>
  )
}
