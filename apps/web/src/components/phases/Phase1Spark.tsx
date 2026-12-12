import { useState } from "react";
import { ArrowRight, Check, Flame, Lightbulb, Sparkles, Swords } from "lucide-react";
import type { NovelPlanData, PremiseParts, Project } from "@/lib/types";

interface Phase1SparkProps {
  project: Project;
  onSavePlan: (patch: Partial<Project>, seedPatch: Partial<NovelPlanData>) => Promise<void>;
  onAskCoPilot: (prompt: string) => void;
  onNextPhase: () => void;
}

export function Phase1Spark({ project, onSavePlan, onAskCoPilot, onNextPhase }: Phase1SparkProps) {
  const seed = project.phase_seed_data ?? {};
  const [brainDump, setBrainDump] = useState(seed.brain_dump ?? "");
  const [parts, setParts] = useState<PremiseParts>(
    seed.premise_parts ?? {
      protagonist: "",
      goal: "",
      obstacle: "",
      stakes: "",
    }
  );
  const [premiseSentence, setPremiseSentence] = useState(project.premise ?? "");
  const [externalConflict, setExternalConflict] = useState(seed.external_conflict ?? "");
  const [internalConflict, setInternalConflict] = useState(seed.internal_conflict ?? "");
  const [savedFlag, setSavedFlag] = useState("");

  function assembleSentence(nextParts: PremiseParts): string {
    if (!nextParts.protagonist && !nextParts.goal) return premiseSentence;
    return `When ${nextParts.protagonist || "[protagonist]"} tries to ${
      nextParts.goal || "[goal]"
    }, they must overcome ${nextParts.obstacle || "[obstacle]"} before ${
      nextParts.stakes || "[stakes]"
    }.`;
  }

  async function persist(customPremise?: string) {
    setSavedFlag("Saving...");
    const nextPremise = customPremise !== undefined ? customPremise : premiseSentence;
    await onSavePlan(
      { premise: nextPremise },
      {
        brain_dump: brainDump,
        premise_parts: parts,
        external_conflict: externalConflict,
        internal_conflict: internalConflict,
      }
    );
    setSavedFlag("Saved");
    setTimeout(() => setSavedFlag(""), 1600);
  }

  return (
    <div className="mf-phase-enter mx-auto max-w-5xl space-y-6 pb-12">
      {/* Phase Guide Header */}
      <div className="mf-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--mf-accent-soft)", color: "var(--mf-accent)" }}
          >
            <Lightbulb className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Phase 1 · Capture the Spark &amp; Core Premise
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--mf-muted)" }}>
              Start messy with a brain dump, distill a 1-sentence &ldquo;What If&rdquo; premise, and
              lock in your External vs. Internal conflict before building characters.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {savedFlag && (
            <span
              className="inline-flex items-center gap-1 font-mono text-[11px]"
              style={{ color: "var(--mf-teal)" }}
            >
              <Check className="h-3.5 w-3.5" /> {savedFlag}
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              onAskCoPilot("Stress-test my premise and suggest 5 probing What-If questions.")
            }
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition hover:opacity-85"
            style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-surface)" }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} />
            Stress-Test Idea
          </button>
          <button
            type="button"
            onClick={onNextPhase}
            className="mf-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            Next: Seed Characters <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Step 1: Unfiltered Brain Dump */}
      <section className="mf-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span
              className="font-mono text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--mf-accent)" }}
            >
              Step 1 · No Filtering
            </span>
            <h3 className="font-serif text-lg font-semibold">The Brain Dump</h3>
          </div>
          <span className="text-[11px]" style={{ color: "var(--mf-muted)" }}>
            Images, dialogue lines, vibes, or ending ideas
          </span>
        </div>
        <textarea
          rows={5}
          value={brainDump}
          onChange={(e) => setBrainDump(e.target.value)}
          onBlur={() => void persist()}
          placeholder="Dump everything in your head right now—random scenes, cool imagery, 'what if' fragments, or vibes..."
          className="mf-input w-full p-4 font-serif text-sm leading-relaxed"
        />
      </section>

      {/* Step 2: One-Sentence "What If" Formula */}
      <section className="mf-card p-6 space-y-4">
        <div>
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--mf-accent)" }}
          >
            Step 2 · The &ldquo;What If&rdquo; Engine
          </span>
          <h3 className="font-serif text-lg font-semibold">One-Sentence Premise Builder</h3>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {[
            ["protagonist", "Protagonist", "e.g., a disgraced cartographer"],
            ["goal", "Goal", "e.g., cross a war-torn sea to claim a moving island"],
            ["obstacle", "Obstacle", "e.g., rival warships and shifting reefs"],
            ["stakes", "Stakes", "e.g., her former mentor destroys its magic"],
          ].map(([key, label, ph]) => (
            <div key={key}>
              <label className="mb-1 block text-xs font-medium">{label}</label>
              <input
                value={parts[key as keyof PremiseParts]}
                onChange={(e) => {
                  const next = { ...parts, [key]: e.target.value };
                  setParts(next);
                  const auto = assembleSentence(next);
                  setPremiseSentence(auto);
                }}
                onBlur={() => void persist()}
                placeholder={ph}
                className="mf-input w-full px-3 py-2 text-xs"
              />
            </div>
          ))}
        </div>

        <div
          className="rounded-xl border p-4"
          style={{
            borderColor: "var(--mf-border)",
            background: "var(--mf-surface)",
          }}
        >
          <label
            className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--mf-teal)" }}
          >
            Your Distilled Premise (Editable)
          </label>
          <textarea
            rows={2}
            value={premiseSentence}
            onChange={(e) => setPremiseSentence(e.target.value)}
            onBlur={() => void persist()}
            placeholder='Example: "When a disgraced cartographer finds a map to a moving island, she must cross a war-torn sea to claim it before her former mentor destroys its magic."'
            className="mf-input w-full p-3 font-serif text-sm leading-relaxed"
          />
        </div>
      </section>

      {/* Step 3: Core Conflict Dual Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="mf-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4" style={{ color: "var(--mf-accent)" }} />
            <h3 className="font-serif text-lg font-semibold">External Conflict</h3>
          </div>
          <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
            What must the protagonist physically achieve, prevent, or survive in the plot?
          </p>
          <textarea
            rows={3}
            value={externalConflict}
            onChange={(e) => setExternalConflict(e.target.value)}
            onBlur={() => void persist()}
            placeholder="Physical stakes, ticking threat, or external mission..."
            className="mf-input w-full p-3 text-xs leading-relaxed"
          />
        </div>

        <div className="mf-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4" style={{ color: "var(--mf-teal)" }} />
            <h3 className="font-serif text-lg font-semibold">Internal Conflict (Flaw &amp; Lie)</h3>
          </div>
          <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
            What emotional flaw or false belief must they overcome in order to truly succeed?
          </p>
          <textarea
            rows={3}
            value={internalConflict}
            onChange={(e) => setInternalConflict(e.target.value)}
            onBlur={() => void persist()}
            placeholder="The internal wound, fear, or protective lie holding them back..."
            className="mf-input w-full p-3 text-xs leading-relaxed"
          />
        </div>
      </section>
    </div>
  );
}
