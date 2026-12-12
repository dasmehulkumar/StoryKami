import { useState } from "react";
import { ChevronDown, ChevronRight, Send, ShieldCheck, Sparkles } from "lucide-react";
import { SlideDrawer } from "@/components/SlideDrawer";
import type { AssistantResponse, EditorialCard, TaskMode } from "@/lib/types";

interface CoPilotDrawerProps {
  open: boolean;
  onClose: () => void;
  activePhase: number;
  highlightedText?: string | null;
  response: AssistantResponse | null;
  loading: boolean;
  onAsk: (mode: TaskMode, prompt: string, highlightedText?: string | null) => Promise<void>;
}

const PHASE_PROMPTS: Record<number, Array<{ label: string; mode: TaskMode; prompt: string }>> = {
  1: [
    {
      label: "Challenge My Premise (5 What-Ifs)",
      mode: "seed_profiler",
      prompt: "Stress-test my premise and suggest 5 probing What-If questions.",
    },
    {
      label: "Deepen Internal vs External Conflict",
      mode: "character_analysis",
      prompt: "How can my protagonist's internal flaw collide harder with the external conflict?",
    },
  ],
  2: [
    {
      label: "Stress-Test Trio Motivations",
      mode: "character_analysis",
      prompt: "Evaluate my protagonist, antagonist, and foil motivations and colliding goals.",
    },
    {
      label: "Check Cast Gaps & Duplicates",
      mode: "socratic_qa",
      prompt: "Are any character roles overlapping or missing clear narrative friction?",
    },
  ],
  3: [
    {
      label: "Check Therefore / But Causality",
      mode: "scene_beat_guidance",
      prompt: "Audit whether my beats connect through cause-and-effect instead of randomness.",
    },
    {
      label: "Strengthen Midpoint & Stakes",
      mode: "worldbuilding_critique",
      prompt: "Suggest ways to sharpen my ticking clocks, subplots, and foreshadowing payoffs.",
    },
  ],
  4: [
    {
      label: "Evaluate Outline Completeness",
      mode: "scene_beat_guidance",
      prompt: "Review my selected author framework notes for pacing gaps or sagging Act II beats.",
    },
  ],
  5: [
    {
      label: "I'm Stuck → 3 Narrative Doors",
      mode: "three_door_unblock",
      prompt: "Give me 3 structural directions forward from this moment in the scene.",
    },
    {
      label: "Check Character Knowledge",
      mode: "socratic_qa",
      prompt: "What does the POV character actually know on-page at this point?",
    },
    {
      label: "Generate Spoiler-Free Blurbs",
      mode: "publishing_blurb",
      prompt: "Draft three spoiler-free back-cover blurb positioning concepts.",
    },
  ],
};

export function CoPilotDrawer({
  open,
  onClose,
  activePhase,
  highlightedText,
  response,
  loading,
  onAsk,
}: CoPilotDrawerProps) {
  const [question, setQuestion] = useState("");
  const [showCitations, setShowCitations] = useState(false);

  const quickChips = PHASE_PROMPTS[activePhase] ?? PHASE_PROMPTS[1];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    await onAsk("socratic_qa", question.trim(), highlightedText);
  }

  const g = response?.structured_guidance;
  const title = typeof g?.title === "string" ? g.title : "Socratic Guidance";
  const summary = typeof g?.summary === "string" ? g.summary : "";
  const cards = Array.isArray(g?.cards) ? (g.cards as EditorialCard[]) : [];
  const questions = Array.isArray(g?.questions) ? (g.questions as string[]) : [];

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title="Socratic Co-Pilot"
      subtitle="Zero-Ghostwriting · Questions, structures & checks continuity without writing prose"
    >
      <div className="space-y-5">
        {highlightedText && (
          <div
            className="rounded-xl border p-3 text-xs"
            style={{
              borderColor: "var(--mf-accent)",
              background: "var(--mf-accent-soft)",
            }}
          >
            <div
              className="font-mono text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--mf-accent)" }}
            >
              Selected Passage
            </div>
            <p className="mt-1 line-clamp-3 font-serif italic">&ldquo;{highlightedText}&rdquo;</p>
          </div>
        )}

        <div>
          <div
            className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--mf-muted)" }}
          >
            Phase {activePhase} Quick Prompts
          </div>
          <div className="flex flex-wrap gap-2">
            {quickChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={loading}
                onClick={() => void onAsk(chip.mode, chip.prompt, highlightedText)}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-85 disabled:opacity-50"
                style={{
                  borderColor: "var(--mf-border-strong)",
                  background: "var(--mf-surface)",
                  color: "var(--mf-ink)",
                }}
              >
                <Sparkles className="h-3 w-3" style={{ color: "var(--mf-accent)" }} />
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <textarea
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a plot, character, or continuity question..."
            className="mf-input w-full p-3 text-xs"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="mf-btn-primary inline-flex w-full items-center justify-center gap-2 py-2.5 text-xs"
          >
            <Send className="h-3.5 w-3.5" />
            {loading ? "Consulting Story Bible..." : "Ask Co-Pilot"}
          </button>
        </form>

        {response && (
          <div className="space-y-3 pt-2">
            {response.policy_notice && (
              <div
                className="rounded-xl border p-3 text-xs leading-relaxed"
                style={{
                  borderColor: "var(--mf-accent)",
                  background: "var(--mf-accent-soft)",
                }}
              >
                {response.policy_notice}
              </div>
            )}

            <div className="mf-card p-4">
              <div
                className="flex items-center justify-between font-mono text-[10px]"
                style={{ color: "var(--mf-teal)" }}
              >
                <span className="inline-flex items-center gap-1 font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5" /> 100% Human Authorship Preserved
                </span>
                <span style={{ color: "var(--mf-muted)" }}>{response.evidence_status}</span>
              </div>
              <h3 className="mt-2 font-serif text-base font-semibold">{title}</h3>
              {summary && (
                <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--mf-muted)" }}>
                  {summary}
                </p>
              )}
            </div>

            {cards.map((card, i) => (
              <div key={i} className="mf-card p-4">
                {card.badge && (
                  <span
                    className="font-mono text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: "var(--mf-accent)" }}
                  >
                    {card.badge}
                  </span>
                )}
                <h4 className="mt-0.5 text-sm font-semibold">{card.title}</h4>
                {card.body && (
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--mf-muted)" }}>
                    {card.body}
                  </p>
                )}
                {card.question && (
                  <p
                    className="mt-2 border-t pt-2 text-xs font-medium italic"
                    style={{ borderColor: "var(--mf-border)" }}
                  >
                    &ldquo;{card.question}&rdquo;
                  </p>
                )}
              </div>
            ))}

            {questions.length > 0 && (
              <div className="mf-card p-4">
                <div
                  className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--mf-accent)" }}
                >
                  Guiding Questions
                </div>
                <ul className="space-y-2 text-xs leading-relaxed">
                  {questions.map((q, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono font-bold" style={{ color: "var(--mf-accent)" }}>
                        {idx + 1}.
                      </span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {response.citations.length > 0 && (
              <div className="mf-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCitations((s) => !s)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium"
                  style={{ color: "var(--mf-muted)" }}
                >
                  <span>Supporting Story Evidence ({response.citations.length})</span>
                  {showCitations ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
                {showCitations && (
                  <div
                    className="space-y-2 border-t px-4 py-3"
                    style={{ borderColor: "var(--mf-border)" }}
                  >
                    {response.citations.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg p-2.5 text-[11px]"
                        style={{ background: "var(--mf-surface)" }}
                      >
                        <div className="font-semibold">{c.label}</div>
                        <p className="mt-0.5 italic" style={{ color: "var(--mf-muted)" }}>
                          {c.excerpt}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </SlideDrawer>
  );
}
