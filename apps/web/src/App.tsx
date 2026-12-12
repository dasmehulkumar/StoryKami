import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Feather,
  LogOut,
  Palette,
  Plus,
  Sparkles,
} from "lucide-react";
import { CoPilotDrawer } from "@/components/CoPilotDrawer";
import { SlideDrawer } from "@/components/SlideDrawer";
import { StoryBibleDrawer } from "@/components/StoryBibleDrawer";
import { Phase1Spark } from "@/components/phases/Phase1Spark";
import { Phase2Cast } from "@/components/phases/Phase2Cast";
import { Phase3Plot } from "@/components/phases/Phase3Plot";
import { Phase4Frameworks } from "@/components/phases/Phase4Frameworks";
import { Phase5DraftRevise } from "@/components/phases/Phase5DraftRevise";
import { api, getStoredToken, setStoredToken } from "@/lib/api";
import type {
  AssistantResponse,
  CanonProposal,
  ChapterWithScenes,
  ContinuityFinding,
  NovelPlanData,
  Project,
  SceneBeat,
  StoryEntity,
  TaskMode,
  TemporalState,
  ThemeId,
  TimelineAnchor,
  User,
} from "@/lib/types";

const PHASES = [
  { id: 1, title: "1. Spark & Core" },
  { id: 2, title: "2. Seed Cast" },
  { id: 3, title: "3. Plot & Tension" },
  { id: 4, title: "4. Frameworks" },
  { id: 5, title: "5. Draft & Revise" },
];

const THEMES: Array<{ id: ThemeId; label: string }> = [
  { id: "parchment", label: "Parchment" },
  { id: "sage", label: "Eucalyptus" },
  { id: "midnight", label: "Midnight" },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem("storykami_eye_theme") as ThemeId | null;
    return saved && ["parchment", "sage", "midnight"].includes(saved) ? saved : "parchment";
  });

  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [booting, setBooting] = useState(true);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("author@storykami.dev");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [newNovelOpen, setNewNovelOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newGenre, setNewGenre] = useState("Speculative Fiction");
  const [newPremise, setNewPremise] = useState("");
  const [creating, setCreating] = useState(false);

  // Active Novel Studio State
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [activePhase, setActivePhase] = useState<number>(1);
  const [focusSceneId, setFocusSceneId] = useState<string | null>(null);
  const [chapters, setChapters] = useState<ChapterWithScenes[]>([]);
  const [entities, setEntities] = useState<StoryEntity[]>([]);
  const [temporalStates, setTemporalStates] = useState<TemporalState[]>([]);
  const [anchors, setAnchors] = useState<TimelineAnchor[]>([]);
  const [proposals, setProposals] = useState<CanonProposal[]>([]);
  const [findings, setFindings] = useState<ContinuityFinding[]>([]);
  const [beats, setBeats] = useState<SceneBeat[]>([]);

  // Drawers
  const [bibleOpen, setBibleOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotHighlight, setCopilotHighlight] = useState<string | null>(null);
  const [copilotSceneId, setCopilotSceneId] = useState<string | null>(null);
  const [copilotResp, setCopilotResp] = useState<AssistantResponse | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("storykami_eye_theme", theme);
  }, [theme]);

  const loadLibrary = useCallback(async () => {
    setBooting(true);
    try {
      const me = await api.me();
      setUser(me);
      setProjects(await api.listProjects());
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    if (getStoredToken()) {
      void loadLibrary();
    } else {
      setBooting(false);
    }
  }, [loadLibrary]);

  const openProjectStudio = useCallback(async (projectId: string, startPhase?: number) => {
    const [proj, tree, ents, temps, anch, props, lints, beatList] = await Promise.all([
      api.getProject(projectId),
      api.getManuscript(projectId),
      api.listEntities(projectId),
      api.listTemporalStates(projectId),
      api.getTimelineAnchors(projectId),
      api.listCanonProposals(projectId),
      api.listContinuity(projectId),
      api.listBeats(projectId),
    ]);
    setActiveProject(proj);
    setChapters(tree);
    setEntities(ents);
    setTemporalStates(temps);
    setAnchors(anch);
    setProposals(props);
    setFindings(lints);
    setBeats(beatList);

    if (startPhase) {
      setActivePhase(startPhase);
    } else {
      const hasProse = tree.some((c) => c.scenes.some((s) => s.word_count > 0));
      setActivePhase(hasProse ? 5 : 1);
    }
  }, []);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    try {
      const res =
        authMode === "register"
          ? await api.register({ email, full_name: fullName, password })
          : await api.login({ email, password });
      setStoredToken(res.access_token);
      setUser(res.user);
      setProjects(await api.listProjects());
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    }
  }

  async function handleSavePlan(patch: Partial<Project>, seedPatch: Partial<NovelPlanData>) {
    if (!activeProject) return;
    const mergedSeed = { ...(activeProject.phase_seed_data ?? {}), ...seedPatch };
    const updated = await api.updateProject(activeProject.id, {
      ...patch,
      phase_seed_data: mergedSeed,
    });
    setActiveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }

  async function handleSaveSeedOnly(seedPatch: Partial<NovelPlanData>) {
    await handleSavePlan({}, seedPatch);
  }

  async function handleAskCoPilot(
    mode: TaskMode,
    prompt: string,
    highlightedText?: string | null,
    sceneIdOverride?: string | null
  ) {
    if (!activeProject) return;
    setCopilotOpen(true);
    setCopilotLoading(true);
    try {
      const res = await api.askAssistant(activeProject.id, {
        task_mode: mode,
        prompt,
        context_pillar: `phase_${activePhase}`,
        scene_id: sceneIdOverride ?? copilotSceneId ?? focusSceneId,
        highlighted_text: highlightedText ?? copilotHighlight,
      });
      setCopilotResp(res);
    } finally {
      setCopilotLoading(false);
    }
  }

  if (booting) {
    return (
      <div className="mf-ambient-bg flex min-h-screen items-center justify-center text-xs">
        Preparing StoryKami Studio...
      </div>
    );
  }

  /* =========================================================================
     AUTH SCREEN
     ========================================================================= */
  if (!user) {
    return (
      <main className="mf-ambient-bg flex min-h-screen items-center justify-center px-4 py-12">
        <div className="mf-card w-full max-w-md p-8">
          <div className="flex items-center justify-between">
            <span
              className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: "var(--mf-accent)" }}
            >
              <Feather className="h-4 w-4" /> StoryKami · Novel Studio
            </span>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              className="mf-input px-2 py-1 text-[11px]"
              aria-label="Color comfort theme"
            >
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight">
            Write a novel from spark to final revision.
          </h1>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--mf-muted)" }}>
            A guided, eye-comfortable studio combining structured story architecture with a strict
            Zero-Ghostwriting Socratic Co-Pilot.
          </p>

          <div
            className="mt-6 flex rounded-xl p-1 text-xs font-medium"
            style={{ background: "var(--mf-surface)" }}
          >
            <button
              type="button"
              onClick={() => setAuthMode("login")}
              className="flex-1 rounded-lg py-2 transition"
              style={{
                background: authMode === "login" ? "var(--mf-card)" : "transparent",
                color: authMode === "login" ? "var(--mf-ink)" : "var(--mf-muted)",
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode("register")}
              className="flex-1 rounded-lg py-2 transition"
              style={{
                background: authMode === "register" ? "var(--mf-card)" : "transparent",
                color: authMode === "register" ? "var(--mf-ink)" : "var(--mf-muted)",
              }}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuth} className="mt-5 space-y-3">
            {authMode === "register" && (
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Author full name"
                className="mf-input w-full px-3.5 py-2.5 text-sm"
              />
            )}
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="mf-input w-full px-3.5 py-2.5 text-sm"
            />
            <input
              required
              minLength={8}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (8+ characters)"
              className="mf-input w-full px-3.5 py-2.5 text-sm"
            />
            {authError && <p className="text-xs text-rose-600">{authError}</p>}
            <button type="submit" className="mf-btn-primary w-full py-2.5 text-sm">
              {authMode === "login" ? "Sign In to Studio" : "Create Author Account"}
            </button>
          </form>

          {authMode === "login" && (
            <div
              className="mt-4 flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[11px]"
              style={{ background: "var(--mf-surface)", color: "var(--mf-muted)" }}
            >
              <span>
                Demo: <code>author@storykami.dev</code>
              </span>
              <button
                type="button"
                onClick={() => {
                  setEmail("author@storykami.dev");
                  setPassword("StoryKami@2026");
                }}
                className="font-semibold underline"
                style={{ color: "var(--mf-accent)" }}
              >
                Fill Demo
              </button>
            </div>
          )}
        </div>
      </main>
    );
  }

  /* =========================================================================
     NOVEL LIBRARY DASHBOARD
     ========================================================================= */
  if (!activeProject) {
    return (
      <main className="mf-ambient-bg min-h-screen px-6 py-10">
        <div className="mx-auto max-w-5xl space-y-10">
          <header
            className="flex flex-wrap items-end justify-between gap-4 border-b pb-6"
            style={{ borderColor: "var(--mf-border)" }}
          >
            <div>
              <div
                className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest"
                style={{ color: "var(--mf-accent)" }}
              >
                <Feather className="h-4 w-4" /> StoryKami · Novel Workshop
              </div>
              <h1 className="mt-2 font-serif text-3xl font-semibold">
                {user.full_name}&apos;s Manuscripts
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px]"
                style={{ borderColor: "var(--mf-border)", background: "var(--mf-card)" }}
              >
                <Palette className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} />
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className="rounded-lg px-2 py-1 font-medium transition"
                    style={{
                      background: theme === t.id ? "var(--mf-accent-soft)" : "transparent",
                      color: theme === t.id ? "var(--mf-accent)" : "var(--mf-muted)",
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={creating}
                onClick={async () => {
                  setCreating(true);
                  try {
                    const proj = await api.createProject({
                      title: "Ashes of the Iron Oath (Benchmark)",
                      genre: "Dark Fantasy Mystery",
                      premise:
                        "When an exiled archivist uncovers a forged treaty, he must expose the Cinder Synod before his confiscated heirloom seals his sister's fate.",
                    });
                    await api.seedBenchmark(proj.id);
                    await openProjectStudio(proj.id, 5);
                  } finally {
                    setCreating(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium"
                style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-card)" }}
              >
                <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} />
                Try Sample Novel
              </button>

              <button
                type="button"
                onClick={() => setNewNovelOpen(true)}
                className="mf-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Start New Novel
              </button>

              <button
                type="button"
                onClick={() => {
                  setStoredToken(null);
                  setUser(null);
                }}
                className="rounded-xl p-2 opacity-70 hover:opacity-100"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </header>

          {projects.length === 0 ? (
            <div className="mf-card p-12 text-center">
              <BookOpen className="mx-auto h-9 w-9" style={{ color: "var(--mf-accent)" }} />
              <h2 className="mt-4 font-serif text-2xl font-semibold">
                Every great book begins with a messy spark.
              </h2>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed" style={{ color: "var(--mf-muted)" }}>
                Create a novel to walk through our guided 5-phase system: Spark &rarr; Seed Cast
                &rarr; Plotting &rarr; Famous Author Frameworks &rarr; Zero Draft &amp; Reverse
                Outline.
              </p>
              <button
                type="button"
                onClick={() => setNewNovelOpen(true)}
                className="mf-btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs"
              >
                <Plus className="h-4 w-4" /> Create Your First Novel
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {projects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => void openProjectStudio(proj.id)}
                  className="mf-card mf-card-interactive flex flex-col items-start p-6 text-left"
                >
                  <div
                    className="flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-wider"
                    style={{ color: "var(--mf-muted)" }}
                  >
                    <span>{proj.genre}</span>
                    <span>{proj.target_word_count.toLocaleString()}w goal</span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-semibold">{proj.title}</h3>
                  <p
                    className="mt-2 line-clamp-2 text-xs leading-relaxed"
                    style={{ color: "var(--mf-muted)" }}
                  >
                    {proj.premise || "Open Phase 1 to capture your brain dump & core premise."}
                  </p>
                  <div
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: "var(--mf-accent)" }}
                  >
                    Enter 5-Phase Studio <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <SlideDrawer
          open={newNovelOpen}
          onClose={() => setNewNovelOpen(false)}
          title="Start a New Novel"
          subtitle="We'll begin in Phase 1: Capturing the Spark"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newTitle.trim()) return;
              setCreating(true);
              try {
                const proj = await api.createProject({
                  title: newTitle.trim(),
                  genre: newGenre,
                  premise: newPremise,
                });
                setNewNovelOpen(false);
                setNewTitle("");
                setNewPremise("");
                await openProjectStudio(proj.id, 1);
              } finally {
                setCreating(false);
              }
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium">Working Title</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., The Moving Sea"
                className="mf-input w-full px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Genre</label>
              <input
                value={newGenre}
                onChange={(e) => setNewGenre(e.target.value)}
                className="mf-input w-full px-3 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Initial Spark (Optional)</label>
              <textarea
                rows={3}
                value={newPremise}
                onChange={(e) => setNewPremise(e.target.value)}
                placeholder="One rough 'What if...' idea..."
                className="mf-input w-full p-3"
              />
            </div>
            <button type="submit" disabled={creating} className="mf-btn-primary w-full py-2.5">
              {creating ? "Creating..." : "Create Novel & Start Phase 1"}
            </button>
          </form>
        </SlideDrawer>
      </main>
    );
  }

  /* =========================================================================
     5-PHASE NOVEL STUDIO
     ========================================================================= */
  const totalWords = chapters
    .flatMap((c) => c.scenes)
    .reduce((sum, sc) => sum + sc.word_count, 0);
  const openAlerts = findings.filter((f) => f.resolution_status === "open").length;
  const pendingProps = proposals.filter((p) => p.status === "pending").length;

  return (
    <div className="mf-ambient-bg min-h-screen flex flex-col">
      {/* Frosted Glass Top Studio Bar */}
      <header className="mf-glass sticky top-0 z-30 border-b px-5 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveProject(null);
                void loadLibrary();
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium opacity-75 hover:opacity-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Library
            </button>
            <div className="h-4 w-px" style={{ background: "var(--mf-border)" }} />
            <div>
              <h1 className="font-serif text-base font-semibold leading-tight">
                {activeProject.title}
              </h1>
              <span className="font-mono text-[10px]" style={{ color: "var(--mf-muted)" }}>
                {totalWords.toLocaleString()} / {activeProject.target_word_count.toLocaleString()}{" "}
                words
              </span>
            </div>
          </div>

          {/* 5-Phase Horizontal Journey Stepper */}
          <nav
            className="flex flex-wrap items-center gap-1 rounded-2xl border p-1 text-xs"
            style={{ borderColor: "var(--mf-border)", background: "var(--mf-surface)" }}
          >
            {PHASES.map((phase) => {
              const active = activePhase === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => setActivePhase(phase.id)}
                  className="rounded-xl px-3 py-1.5 font-medium transition"
                  style={{
                    background: active ? "var(--mf-card)" : "transparent",
                    color: active ? "var(--mf-accent)" : "var(--mf-muted)",
                    fontWeight: active ? 600 : 500,
                    boxShadow: active ? "var(--mf-shadow)" : "none",
                  }}
                >
                  {phase.title}
                </button>
              );
            })}
          </nav>

          {/* Eye-Comfort Theme + Story Bible + Co-Pilot */}
          <div className="flex items-center gap-2">
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              className="mf-input px-2.5 py-1.5 text-[11px]"
              aria-label="Color comfort theme"
            >
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setBibleOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
              style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-card)" }}
            >
              <BookOpen className="h-3.5 w-3.5" style={{ color: "var(--mf-teal)" }} />
              Story Bible
              {(openAlerts > 0 || pendingProps > 0) && (
                <span
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                  style={{ background: "var(--mf-accent)" }}
                >
                  <AlertTriangle className="h-2.5 w-2.5" /> {openAlerts + pendingProps}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCopilotHighlight(null);
                setCopilotOpen(true);
              }}
              className="mf-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" /> Co-Pilot
            </button>
          </div>
        </div>
      </header>

      {/* Active Phase Workspace */}
      <main className="flex-1 px-5 pt-6">
        {activePhase === 1 && (
          <Phase1Spark
            project={activeProject}
            onSavePlan={handleSavePlan}
            onAskCoPilot={(prompt) => void handleAskCoPilot("seed_profiler", prompt, null)}
            onNextPhase={() => setActivePhase(2)}
          />
        )}

        {activePhase === 2 && (
          <Phase2Cast
            entities={entities}
            onCreateCharacter={async (body) => {
              const created = await api.createEntity(activeProject.id, {
                entity_type: "character",
                ...body,
              });
              setEntities((prev) => [...prev, created]);
            }}
            onUpdateCharacter={async (id, body) => {
              const updated = await api.updateEntity(activeProject.id, id, body);
              setEntities((prev) => prev.map((e) => (e.id === id ? updated : e)));
            }}
            onDeleteCharacter={async (id) => {
              await api.deleteEntity(activeProject.id, id);
              setEntities((prev) => prev.filter((e) => e.id !== id));
            }}
            onAskCoPilot={(prompt) => void handleAskCoPilot("character_analysis", prompt, null)}
            onNextPhase={() => setActivePhase(3)}
          />
        )}

        {activePhase === 3 && (
          <Phase3Plot
            project={activeProject}
            beats={beats}
            entities={entities}
            onSaveSeedData={handleSaveSeedOnly}
            onCreateBeat={async (body) => {
              const created = await api.createBeat(activeProject.id, body);
              setBeats((prev) => [...prev, created]);
            }}
            onUpdateBeat={async (id, body) => {
              const updated = await api.updateBeat(activeProject.id, id, body);
              setBeats((prev) => prev.map((b) => (b.id === id ? updated : b)));
            }}
            onDeleteBeat={async (id) => {
              await api.deleteBeat(activeProject.id, id);
              setBeats((prev) => prev.filter((b) => b.id !== id));
            }}
            onPromoteBeat={async (id) => {
              const scene = await api.promoteBeatToScene(activeProject.id, id);
              setBeats((prev) => prev.map((b) => (b.id === id ? { ...b, scene_id: scene.id } : b)));
              setChapters(await api.getManuscript(activeProject.id));
              setAnchors(await api.getTimelineAnchors(activeProject.id));
              setFocusSceneId(scene.id);
              setActivePhase(5);
            }}
            onPlantPromise={async (title, description) => {
              const created = await api.createEntity(activeProject.id, {
                entity_type: "narrative_promise",
                name: title,
                summary: description,
              });
              setEntities((prev) => [...prev, created]);
            }}
            onAskCoPilot={(prompt) => void handleAskCoPilot("scene_beat_guidance", prompt, null)}
            onNextPhase={() => setActivePhase(4)}
          />
        )}

        {activePhase === 4 && (
          <Phase4Frameworks
            project={activeProject}
            onSaveSeedData={handleSaveSeedOnly}
            onAskCoPilot={(prompt) => void handleAskCoPilot("scene_beat_guidance", prompt, null)}
            onNextPhase={() => setActivePhase(5)}
          />
        )}

        {activePhase === 5 && (
          <div className="mx-auto max-w-7xl pb-4">
            <Phase5DraftRevise
              project={activeProject}
              chapters={chapters}
              initialSceneId={focusSceneId}
              onCreateChapter={async (title, actNumber) => {
                await api.createChapter(activeProject.id, { title, act_number: actNumber });
                setChapters(await api.getManuscript(activeProject.id));
              }}
              onCreateScene={async (chapterId, title) => {
                const sc = await api.createScene(chapterId, { title });
                setChapters(await api.getManuscript(activeProject.id));
                setAnchors(await api.getTimelineAnchors(activeProject.id));
                return sc;
              }}
              onUpdateScene={async (sceneId, patch) => {
                const updated = await api.updateScene(sceneId, patch);
                setChapters((prev) =>
                  prev.map((ch) => ({
                    ...ch,
                    scenes: ch.scenes.map((sc) => (sc.id === updated.id ? updated : sc)),
                  }))
                );
                setFindings(await api.listContinuity(activeProject.id));
                return updated;
              }}
              onListVersions={(sceneId) => api.listSceneVersions(sceneId)}
              onRestoreVersion={async (sceneId, versionId) => {
                const restored = await api.restoreSceneVersion(sceneId, versionId);
                setChapters(await api.getManuscript(activeProject.id));
                setFindings(await api.listContinuity(activeProject.id));
                return restored;
              }}
              onSaveReverseOutline={handleSaveSeedOnly}
              onAskUnblock={(sceneId) => {
                setCopilotSceneId(sceneId);
                setCopilotHighlight(null);
                void handleAskCoPilot(
                  "three_door_unblock",
                  "I am stuck here—give me 3 structural directions forward.",
                  null,
                  sceneId
                );
              }}
              onHighlightCheck={(sceneId, text) => {
                setCopilotSceneId(sceneId);
                setCopilotHighlight(text);
                void handleAskCoPilot(
                  "sensory_subtext_check",
                  "Evaluate sensory grounding, subtext, and emotional tension in this passage.",
                  text,
                  sceneId
                );
              }}
              onDownloadMarkdown={async () => {
                const token = getStoredToken();
                const res = await fetch(api.exportMarkdownUrl(activeProject.id), {
                  headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `${activeProject.title.toLowerCase().replaceAll(" ", "_")}.md`;
                link.click();
                URL.revokeObjectURL(url);
              }}
            />
          </div>
        )}
      </main>

      <CoPilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        activePhase={activePhase}
        highlightedText={copilotHighlight}
        response={copilotResp}
        loading={copilotLoading}
        onAsk={(mode, prompt, hl) => handleAskCoPilot(mode, prompt, hl)}
      />

      <StoryBibleDrawer
        open={bibleOpen}
        onClose={() => setBibleOpen(false)}
        entities={entities}
        temporalStates={temporalStates}
        anchors={anchors}
        proposals={proposals}
        findings={findings}
        onCreateEntity={async (body) => {
          const created = await api.createEntity(activeProject.id, body);
          setEntities((prev) => [...prev, created]);
        }}
        onDecideProposal={async (id, decision) => {
          const updated = await api.decideCanonProposal(activeProject.id, id, decision);
          setProposals((prev) => prev.map((p) => (p.id === id ? updated : p)));
          if (decision === "approve") {
            setEntities(await api.listEntities(activeProject.id));
          }
        }}
        onAuditContinuity={async () => {
          setFindings(await api.auditContinuity(activeProject.id));
        }}
        onResolveFinding={async (id, status) => {
          const updated = await api.resolveContinuity(activeProject.id, id, status);
          setFindings((prev) => prev.map((f) => (f.id === id ? updated : f)));
        }}
      />
    </div>
  );
}
