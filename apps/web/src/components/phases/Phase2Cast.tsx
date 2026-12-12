import { useState } from "react";
import { ArrowRight, Plus, ShieldAlert, Sparkles, Trash2, UserPlus, Users } from "lucide-react";
import { SlideDrawer } from "@/components/SlideDrawer";
import type { StoryEntity } from "@/lib/types";

interface Phase2CastProps {
  entities: StoryEntity[];
  onCreateCharacter: (body: {
    name: string;
    summary: string;
    attributes: Record<string, unknown>;
  }) => Promise<void>;
  onUpdateCharacter: (
    id: string,
    body: { name: string; summary: string; attributes: Record<string, unknown> }
  ) => Promise<void>;
  onDeleteCharacter: (id: string) => Promise<void>;
  onAskCoPilot: (prompt: string) => void;
  onNextPhase: () => void;
}

type CastRole = "protagonist" | "antagonist" | "foil" | "secondary";

const TRIO_SLOTS: Array<{
  role: CastRole;
  title: string;
  subtitle: string;
  accent: string;
}> = [
  {
    role: "protagonist",
    title: "1. The Protagonist",
    subtitle: "Want (external goal), Need (internal growth), and Flaw / Ghost (past wound).",
    accent: "var(--mf-accent)",
  },
  {
    role: "antagonist",
    title: "2. The Antagonist",
    subtitle: "Believes they are the hero of their own story, with a colliding goal.",
    accent: "#b91c1c",
  },
  {
    role: "foil",
    title: "3. The Foil / Ally",
    subtitle: "Challenges the protagonist's worldview or serves as a sounding board.",
    accent: "var(--mf-teal)",
  },
];

export function Phase2Cast({
  entities,
  onCreateCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
  onAskCoPilot,
  onNextPhase,
}: Phase2CastProps) {
  const characters = entities.filter((e) => e.entity_type === "character");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<StoryEntity | null>(null);
  const [role, setRole] = useState<CastRole>("protagonist");
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [want, setWant] = useState("");
  const [need, setNeed] = useState("");
  const [flawGhost, setFlawGhost] = useState("");
  const [narrativePurpose, setNarrativePurpose] = useState("");

  function openNew(presetRole: CastRole) {
    setEditing(null);
    setRole(presetRole);
    setName("");
    setSummary("");
    setWant("");
    setNeed("");
    setFlawGhost("");
    setNarrativePurpose("");
    setDrawerOpen(true);
  }

  function openEdit(char: StoryEntity) {
    setEditing(char);
    setRole((char.attributes?.cast_role as CastRole) || "secondary");
    setName(char.name);
    setSummary(char.summary);
    setWant(String(char.attributes?.want ?? char.attributes?.goal ?? ""));
    setNeed(String(char.attributes?.need ?? ""));
    setFlawGhost(String(char.attributes?.flaw_ghost ?? char.attributes?.flaw ?? ""));
    setNarrativePurpose(String(char.attributes?.narrative_purpose ?? ""));
    setDrawerOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const attributes = {
      cast_role: role,
      want,
      need,
      flaw_ghost: flawGhost,
      narrative_purpose: narrativePurpose,
    };
    if (editing) {
      await onUpdateCharacter(editing.id, {
        name: name.trim(),
        summary: summary.trim(),
        attributes: { ...editing.attributes, ...attributes },
      });
    } else {
      await onCreateCharacter({
        name: name.trim(),
        summary: summary.trim(),
        attributes,
      });
    }
    setDrawerOpen(false);
  }

  // Match Starter Trio either explicitly by cast_role or gracefully by order for existing seeded projects
  const trioAssigned = new Map<CastRole, StoryEntity>();
  const remaining: StoryEntity[] = [];
  for (const ch of characters) {
    const r = ch.attributes?.cast_role as CastRole | undefined;
    if (r && (r === "protagonist" || r === "antagonist" || r === "foil") && !trioAssigned.has(r)) {
      trioAssigned.set(r, ch);
    } else {
      remaining.push(ch);
    }
  }

  return (
    <div className="mf-phase-enter mx-auto max-w-5xl space-y-7 pb-12">
      {/* Phase Guide */}
      <div className="mf-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--mf-teal-soft)", color: "var(--mf-teal)" }}
          >
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Phase 2 · Seed Characters (Start Small, Expand Later)
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--mf-muted)" }}>
              Build your Core Trio first. Add secondary characters later only when a scene needs a
              specific plot function.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onAskCoPilot(
                "Evaluate my protagonist, antagonist, and foil motivations and colliding goals."
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-surface)" }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} />
            Stress-Test Trio
          </button>
          <button
            type="button"
            onClick={onNextPhase}
            className="mf-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            Next: Plotting &amp; Tension <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Starter Trio */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3
            className="font-mono text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--mf-accent)" }}
          >
            Starter Cast · The Engine Trio
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {TRIO_SLOTS.map((slot) => {
            const char = trioAssigned.get(slot.role);
            return (
              <div key={slot.role} className="mf-card mf-card-interactive flex flex-col p-5">
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: slot.accent }}
                  >
                    {slot.title}
                  </span>
                </div>

                {char ? (
                  <button
                    type="button"
                    onClick={() => openEdit(char)}
                    className="mt-2 flex flex-1 flex-col text-left"
                  >
                    <h4 className="font-serif text-lg font-semibold">{char.name}</h4>
                    <p
                      className="mt-1 line-clamp-2 text-xs leading-relaxed"
                      style={{ color: "var(--mf-muted)" }}
                    >
                      {char.summary || slot.subtitle}
                    </p>
                    <div className="mt-3 space-y-1 text-[11px]">
                      {Boolean(char.attributes?.want || char.attributes?.goal) && (
                        <div>
                          <strong>Want:</strong>{" "}
                          {String(char.attributes?.want || char.attributes?.goal)}
                        </div>
                      )}
                      {Boolean(char.attributes?.need) && (
                        <div>
                          <strong>Need:</strong> {String(char.attributes?.need)}
                        </div>
                      )}
                      {Boolean(char.attributes?.flaw_ghost || char.attributes?.flaw) && (
                        <div style={{ color: "var(--mf-muted)" }}>
                          <strong>Flaw/Ghost:</strong>{" "}
                          {String(char.attributes?.flaw_ghost || char.attributes?.flaw)}
                        </div>
                      )}
                    </div>
                  </button>
                ) : (
                  <div className="mt-2 flex flex-1 flex-col justify-between">
                    <p className="text-xs leading-relaxed" style={{ color: "var(--mf-muted)" }}>
                      {slot.subtitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => openNew(slot.role)}
                      className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-semibold transition hover:opacity-80"
                      style={{ borderColor: slot.accent, color: slot.accent }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Define {slot.title.split("The ")[1]}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Functional Casting (Expand Later) */}
      <section className="mf-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-semibold">
              Expanding Later · Functional Casting
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--mf-muted)" }}>
              Create secondary characters only when the plot demands a specific narrative function
              (e.g., expose a secret, teach a skill, block an escape).
            </p>
          </div>
          <button
            type="button"
            onClick={() => openNew("secondary")}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold"
            style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-surface)" }}
          >
            <UserPlus className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} /> Add
            Functional Character
          </button>
        </div>

        <div
          className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs"
          style={{ background: "var(--mf-accent-soft)", color: "var(--mf-ink)" }}
        >
          <ShieldAlert className="h-4 w-4 shrink-0" style={{ color: "var(--mf-accent)" }} />
          <span>
            <strong>Rule of thumb:</strong> If two minor characters serve the same plot purpose,
            merge them into one stronger character.
          </span>
        </div>

        {remaining.length === 0 ? (
          <p className="py-6 text-center text-xs" style={{ color: "var(--mf-muted)" }}>
            No secondary characters added yet—keep your cast lean until your outline exposes a gap!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {remaining.map((ch) => (
              <div
                key={ch.id}
                className="flex items-start justify-between gap-3 rounded-xl border p-4"
                style={{ borderColor: "var(--mf-border)", background: "var(--mf-bg)" }}
              >
                <button
                  type="button"
                  onClick={() => openEdit(ch)}
                  className="flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-semibold">{ch.name}</span>
                    {Boolean(ch.attributes?.narrative_purpose) && (
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[10px]"
                        style={{
                          background: "var(--mf-teal-soft)",
                          color: "var(--mf-teal)",
                        }}
                      >
                        {String(ch.attributes?.narrative_purpose)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--mf-muted)" }}>
                    {ch.summary || "Click to edit role, want, or flaw."}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteCharacter(ch.id)}
                  className="rounded p-1.5 opacity-60 hover:opacity-100"
                  title="Remove character"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <SlideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Define Character"}
        subtitle="Anchored in your Story Bible for continuity & arc tracking"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-medium">Story Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as CastRole)}
              className="mf-input w-full px-3 py-2"
            >
              <option value="protagonist">Protagonist</option>
              <option value="antagonist">Antagonist</option>
              <option value="foil">Foil / Ally</option>
              <option value="secondary">Secondary (Functional Casting)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Character name..."
              className="mf-input w-full px-3 py-2 text-sm"
            />
          </div>
          {role === "secondary" && (
            <div>
              <label className="mb-1 block font-medium">Plot Purpose (Why do they exist?)</label>
              <input
                value={narrativePurpose}
                onChange={(e) => setNarrativePurpose(e.target.value)}
                placeholder="e.g., Reluctant mentor, exposes hero's secret..."
                className="mf-input w-full px-3 py-2"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block font-medium">
              {role === "antagonist"
                ? "Why They Believe They Are the Hero (Colliding Goal)"
                : "Want (External Goal)"}
            </label>
            <input
              value={want}
              onChange={(e) => setWant(e.target.value)}
              placeholder="What do they physically pursue?"
              className="mf-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Need (Internal Growth)</label>
            <input
              value={need}
              onChange={(e) => setNeed(e.target.value)}
              placeholder="What truth must they learn to become whole?"
              className="mf-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Flaw / Ghost (Past Wound)</label>
            <input
              value={flawGhost}
              onChange={(e) => setFlawGhost(e.target.value)}
              placeholder="What past wound causes bad choices?"
              className="mf-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Backstory &amp; Traits</label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mf-input w-full p-3"
            />
          </div>
          <button type="submit" className="mf-btn-primary w-full py-2.5">
            {editing ? "Save Character" : "Add to Cast"}
          </button>
        </form>
      </SlideDrawer>
    </div>
  );
}
