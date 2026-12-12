import { useState } from "react";
import {
  AlarmClock,
  ArrowRight,
  GitBranch,
  Milestone,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { SlideDrawer } from "@/components/SlideDrawer";
import type {
  NovelPlanData,
  Project,
  SceneBeat,
  StoryEntity,
  TentpoleData,
} from "@/lib/types";

interface Phase3PlotProps {
  project: Project;
  beats: SceneBeat[];
  entities: StoryEntity[];
  onSaveSeedData: (seedPatch: Partial<NovelPlanData>) => Promise<void>;
  onCreateBeat: (body: Partial<SceneBeat> & { title: string }) => Promise<void>;
  onUpdateBeat: (id: string, body: Partial<SceneBeat>) => Promise<void>;
  onDeleteBeat: (id: string) => Promise<void>;
  onPromoteBeat: (id: string) => Promise<void>;
  onPlantPromise: (title: string, description: string) => Promise<void>;
  onAskCoPilot: (prompt: string) => void;
  onNextPhase: () => void;
}

const DEFAULT_TENTPOLES: TentpoleData = {
  inciting_incident: "",
  plot_point_1: "",
  midpoint_type: "False Victory",
  midpoint: "",
  all_is_lost: "",
  climax: "",
};

export function Phase3Plot({
  project,
  beats,
  entities,
  onSaveSeedData,
  onCreateBeat,
  onUpdateBeat,
  onDeleteBeat,
  onPromoteBeat,
  onPlantPromise,
  onAskCoPilot,
  onNextPhase,
}: Phase3PlotProps) {
  const seed = project.phase_seed_data ?? {};
  const [tentpoles, setTentpoles] = useState<TentpoleData>(seed.tentpoles ?? DEFAULT_TENTPOLES);
  const [clocks, setClocks] = useState<string[]>(seed.ticking_clocks ?? []);
  const [newClock, setNewClock] = useState("");
  const [bStories, setBStories] = useState<Array<{ id: string; title: string; lesson: string }>>(
    seed.b_stories ?? []
  );
  const [bTitle, setBTitle] = useState("");
  const [bLesson, setBLesson] = useState("");

  const [promiseTitle, setPromiseTitle] = useState("");
  const [promiseDesc, setPromiseDesc] = useState("");

  const [beatOpen, setBeatOpen] = useState(false);
  const [beatTitle, setBeatTitle] = useState("");
  const [beatConnector, setBeatConnector] = useState<"THEREFORE" | "BUT">("THEREFORE");
  const [beatAct, setBeatAct] = useState(1);
  const [beatConflict, setBeatConflict] = useState("");
  const [beatOutcome, setBeatOutcome] = useState("");

  const promises = entities.filter((e) => e.entity_type === "narrative_promise");

  async function saveTentpoles(next: TentpoleData) {
    setTentpoles(next);
    await onSaveSeedData({ tentpoles: next });
  }

  async function addClock(e: React.FormEvent) {
    e.preventDefault();
    if (!newClock.trim()) return;
    const next = [...clocks, newClock.trim()];
    setClocks(next);
    setNewClock("");
    await onSaveSeedData({ ticking_clocks: next });
  }

  async function addBStory(e: React.FormEvent) {
    e.preventDefault();
    if (!bTitle.trim()) return;
    const next = [
      ...bStories,
      { id: crypto.randomUUID(), title: bTitle.trim(), lesson: bLesson.trim() },
    ];
    setBStories(next);
    setBTitle("");
    setBLesson("");
    await onSaveSeedData({ b_stories: next });
  }

  async function handleAddBeat(e: React.FormEvent) {
    e.preventDefault();
    if (!beatTitle.trim()) return;
    await onCreateBeat({
      title: beatTitle.trim(),
      act_number: beatAct,
      conflict: beatConflict,
      outcome: beatOutcome,
      pacing_intention: beatConnector,
    });
    setBeatTitle("");
    setBeatConflict("");
    setBeatOutcome("");
    setBeatOpen(false);
  }

  return (
    <div className="mf-phase-enter mx-auto max-w-5xl space-y-7 pb-12">
      {/* Phase Guide */}
      <div className="mf-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--mf-accent-soft)", color: "var(--mf-accent)" }}
          >
            <Milestone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Phase 3 · Plotting &amp; Causal Escalation
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--mf-muted)" }}>
              Anchor your 5 Three-Act Tentpoles, connect scenes with &ldquo;Therefore / But&rdquo;
              cause-and-effect (never &ldquo;and then&rdquo;), and weave ticking clocks &amp;
              subplots.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onAskCoPilot(
                "Audit whether my beats connect through cause-and-effect instead of randomness."
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-surface)" }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} />
            Audit Causality
          </button>
          <button
            type="button"
            onClick={onNextPhase}
            className="mf-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            Next: Author Frameworks <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Section 1: Five Tentpoles */}
      <section className="mf-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span
              className="font-mono text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--mf-accent)" }}
            >
              The Three-Act Spine
            </span>
            <h3 className="font-serif text-lg font-semibold">5 Non-Negotiable Tentpoles</h3>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {[
            ["inciting_incident", "Inciting Incident", "~10%", "Disrupts normal life"],
            ["plot_point_1", "Plot Point 1", "~25%", "Active choice; no turning back"],
            ["midpoint", "Midpoint Shift", "~50%", "Major reveal raises stakes"],
            ["all_is_lost", "All Is Lost", "~75%", "Rock bottom via internal flaw"],
            ["climax", "The Climax", "~90%", "Overcomes flaw to face threat"],
          ].map(([key, label, pct, hint]) => (
            <div
              key={key}
              className="flex flex-col rounded-xl border p-3.5"
              style={{ borderColor: "var(--mf-border)", background: "var(--mf-bg)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">{label}</span>
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                  style={{ background: "var(--mf-accent-soft)", color: "var(--mf-accent)" }}
                >
                  {pct}
                </span>
              </div>
              <p className="mt-1 text-[11px]" style={{ color: "var(--mf-muted)" }}>
                {hint}
              </p>
              {key === "midpoint" && (
                <select
                  value={tentpoles.midpoint_type}
                  onChange={(e) =>
                    void saveTentpoles({
                      ...tentpoles,
                      midpoint_type: e.target.value as "False Victory" | "False Defeat",
                    })
                  }
                  className="mf-input mt-2 px-2 py-1 text-[11px]"
                >
                  <option value="False Victory">False Victory</option>
                  <option value="False Defeat">False Defeat</option>
                </select>
              )}
              <textarea
                rows={4}
                value={tentpoles[key as keyof TentpoleData] as string}
                onChange={(e) =>
                  setTentpoles((prev) => ({ ...prev, [key]: e.target.value }))
                }
                onBlur={() => void saveTentpoles(tentpoles)}
                placeholder="Describe this milestone..."
                className="mf-input mt-2 flex-1 p-2 text-xs leading-relaxed"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Causal "Therefore / But" Chain */}
      <section className="mf-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span
              className="font-mono text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--mf-teal)" }}
            >
              Cause &amp; Effect Rule
            </span>
            <h3 className="font-serif text-lg font-semibold">
              The &ldquo;Therefore / But&rdquo; Scene Chain
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setBeatOpen(true)}
            className="mf-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Scene Link
          </button>
        </div>

        {beats.length === 0 ? (
          <p className="py-8 text-center text-xs" style={{ color: "var(--mf-muted)" }}>
            Add your first scene beat—connect each scene with <strong>THEREFORE</strong> (result)
            or <strong>BUT</strong> (complication) instead of random events.
          </p>
        ) : (
          <div className="space-y-2.5">
            {beats.map((beat, idx) => {
              const conn =
                beat.pacing_intention === "BUT" ? "BUT" : "THEREFORE";
              return (
                <div key={beat.id} className="space-y-2">
                  {idx > 0 && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateBeat(beat.id, {
                            pacing_intention: conn === "THEREFORE" ? "BUT" : "THEREFORE",
                          })
                        }
                        className="rounded-full px-3.5 py-1 font-mono text-[10px] font-bold tracking-wider transition hover:scale-105"
                        style={{
                          background:
                            conn === "THEREFORE"
                              ? "var(--mf-teal-soft)"
                              : "var(--mf-accent-soft)",
                          color: conn === "THEREFORE" ? "var(--mf-teal)" : "var(--mf-accent)",
                        }}
                        title="Click to switch between THEREFORE and BUT"
                      >
                        {conn === "THEREFORE" ? "↓ THEREFORE (Consequence)" : "↓ BUT (Complication)"}
                      </button>
                    </div>
                  )}

                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
                    style={{ borderColor: "var(--mf-border)", background: "var(--mf-bg)" }}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded px-2 py-0.5 font-mono text-[10px]"
                          style={{ background: "var(--mf-surface)" }}
                        >
                          Act {beat.act_number}
                        </span>
                        <h4 className="font-serif text-base font-semibold">{beat.title}</h4>
                      </div>
                      {beat.conflict && (
                        <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
                          <strong>Conflict:</strong> {beat.conflict}
                        </p>
                      )}
                      {beat.outcome && (
                        <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
                          <strong>Outcome:</strong> {beat.outcome}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void onPromoteBeat(beat.id)}
                        className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
                        style={{
                          borderColor: "var(--mf-accent)",
                          color: "var(--mf-accent)",
                        }}
                      >
                        <PenLine className="h-3.5 w-3.5" />
                        {beat.scene_id ? "Open Draft" : "Draft Scene"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteBeat(beat.id)}
                        className="rounded p-1.5 opacity-60 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Tension Weavers */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Ticking Clocks */}
        <div className="mf-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlarmClock className="h-4 w-4" style={{ color: "var(--mf-accent)" }} />
            <h3 className="font-serif text-base font-semibold">Ticking Clocks</h3>
          </div>
          <p className="text-[11px]" style={{ color: "var(--mf-muted)" }}>
            Time limits forcing urgent decisions (a storm in 3 days, spreading poison).
          </p>
          <form onSubmit={addClock} className="flex gap-1.5">
            <input
              value={newClock}
              onChange={(e) => setNewClock(e.target.value)}
              placeholder="Add deadline..."
              className="mf-input flex-1 px-2.5 py-1.5 text-xs"
            />
            <button type="submit" className="mf-btn-primary px-3 py-1.5 text-xs">
              +
            </button>
          </form>
          <ul className="space-y-1.5 text-xs">
            {clocks.map((c, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5"
                style={{ background: "var(--mf-surface)" }}
              >
                <span>{c}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const next = clocks.filter((_, i) => i !== idx);
                    setClocks(next);
                    await onSaveSeedData({ ticking_clocks: next });
                  }}
                  className="opacity-60 hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Subplots (B-Stories) */}
        <div className="mf-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4" style={{ color: "var(--mf-teal)" }} />
            <h3 className="font-serif text-base font-semibold">Subplots (B-Stories)</h3>
          </div>
          <p className="text-[11px]" style={{ color: "var(--mf-muted)" }}>
            Romance, friendship, or mentorship teaching the emotional lesson needed to win the
            A-Story.
          </p>
          <form onSubmit={addBStory} className="space-y-1.5">
            <input
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Subplot thread..."
              className="mf-input w-full px-2.5 py-1.5 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                value={bLesson}
                onChange={(e) => setBLesson(e.target.value)}
                placeholder="Emotional lesson taught..."
                className="mf-input flex-1 px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="mf-btn-primary px-3 py-1.5 text-xs">
                +
              </button>
            </div>
          </form>
          <div className="space-y-1.5 text-xs">
            {bStories.map((b) => (
              <div
                key={b.id}
                className="rounded-lg p-2.5"
                style={{ background: "var(--mf-surface)" }}
              >
                <div className="font-semibold">{b.title}</div>
                {b.lesson && (
                  <div className="text-[11px]" style={{ color: "var(--mf-muted)" }}>
                    Lesson: {b.lesson}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Foreshadowing & Payoffs */}
        <div className="mf-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: "var(--mf-accent)" }} />
            <h3 className="font-serif text-base font-semibold">Foreshadowing &amp; Payoffs</h3>
          </div>
          <p className="text-[11px]" style={{ color: "var(--mf-muted)" }}>
            Plant clues, objects, or skills in Act I that pay off in Act III so the ending feels
            earned.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!promiseTitle.trim()) return;
              await onPlantPromise(promiseTitle.trim(), promiseDesc.trim());
              setPromiseTitle("");
              setPromiseDesc("");
            }}
            className="space-y-1.5"
          >
            <input
              value={promiseTitle}
              onChange={(e) => setPromiseTitle(e.target.value)}
              placeholder="Clue / skill / object planted..."
              className="mf-input w-full px-2.5 py-1.5 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                value={promiseDesc}
                onChange={(e) => setPromiseDesc(e.target.value)}
                placeholder="Intended Act III payoff..."
                className="mf-input flex-1 px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="mf-btn-primary px-3 py-1.5 text-xs">
                +
              </button>
            </div>
          </form>
          <div className="space-y-1.5 text-xs">
            {promises.map((p) => (
              <div
                key={p.id}
                className="rounded-lg p-2.5"
                style={{ background: "var(--mf-surface)" }}
              >
                <div className="font-semibold">{p.name}</div>
                {p.summary && (
                  <div className="text-[11px]" style={{ color: "var(--mf-muted)" }}>
                    Payoff: {p.summary}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <SlideDrawer
        open={beatOpen}
        onClose={() => setBeatOpen(false)}
        title="Add Causal Scene Beat"
        subtitle="Connect each event using Therefore or But"
      >
        <form onSubmit={handleAddBeat} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-medium">Connection from previous beat</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBeatConnector("THEREFORE")}
                className="rounded-xl border py-2 font-mono font-semibold"
                style={{
                  borderColor:
                    beatConnector === "THEREFORE" ? "var(--mf-teal)" : "var(--mf-border)",
                  background:
                    beatConnector === "THEREFORE" ? "var(--mf-teal-soft)" : "transparent",
                }}
              >
                THEREFORE (Result)
              </button>
              <button
                type="button"
                onClick={() => setBeatConnector("BUT")}
                className="rounded-xl border py-2 font-mono font-semibold"
                style={{
                  borderColor: beatConnector === "BUT" ? "var(--mf-accent)" : "var(--mf-border)",
                  background: beatConnector === "BUT" ? "var(--mf-accent-soft)" : "transparent",
                }}
              >
                BUT (Complication)
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block font-medium">Scene / Event Title</label>
              <input
                required
                value={beatTitle}
                onChange={(e) => setBeatTitle(e.target.value)}
                placeholder="e.g., Escape Through the Sewers"
                className="mf-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Act</label>
              <select
                value={beatAct}
                onChange={(e) => setBeatAct(Number(e.target.value))}
                className="mf-input w-full px-3 py-2"
              >
                <option value={1}>Act I</option>
                <option value={2}>Act II</option>
                <option value={3}>Act III</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Conflict / Obstacle</label>
            <textarea
              rows={2}
              value={beatConflict}
              onChange={(e) => setBeatConflict(e.target.value)}
              className="mf-input w-full p-3"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Outcome / Shift</label>
            <textarea
              rows={2}
              value={beatOutcome}
              onChange={(e) => setBeatOutcome(e.target.value)}
              className="mf-input w-full p-3"
            />
          </div>
          <button type="submit" className="mf-btn-primary w-full py-2.5">
            Add to Scene Chain
          </button>
        </form>
      </SlideDrawer>
    </div>
  );
}
