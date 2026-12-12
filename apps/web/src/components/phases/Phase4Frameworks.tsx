import { useState } from "react";
import { ArrowRight, Check, Grid, Layers, Plus, Sparkles, Trash2 } from "lucide-react";
import type { AuthorFrameworkId, NovelPlanData, Project, RowlingRow } from "@/lib/types";

interface Phase4FrameworksProps {
  project: Project;
  onSaveSeedData: (seedPatch: Partial<NovelPlanData>) => Promise<void>;
  onAskCoPilot: (prompt: string) => void;
  onNextPhase: () => void;
}

const METHODS: Array<{
  id: AuthorFrameworkId;
  author: string;
  name: string;
  bestFor: string;
}> = [
  {
    id: "rowling",
    author: "J.K. Rowling",
    name: "The Spreadsheet Grid",
    bestFor: "Complex plots, multiple mysteries & converging subplots",
  },
  {
    id: "sanderson",
    author: "Brandon Sanderson",
    name: "Bullet-Point Wiki + Tentpoles",
    bestFor: "Fantasy, sci-fi & intricate worldbuilding",
  },
  {
    id: "snowflake",
    author: "Randy Ingermanson",
    name: "The Snowflake Method",
    bestFor: "Fractal expansion from 1 sentence to full scenes",
  },
  {
    id: "seven_point",
    author: "Dan Wells",
    name: "7-Point Story Structure",
    bestFor: "Thrillers, mysteries & tight character arcs (start at end)",
  },
  {
    id: "gardener",
    author: "George R.R. Martin",
    name: "Architect vs. Gardener Hybrid",
    bestFor: "Organic character-driven drama toward broad beacons",
  },
  {
    id: "save_the_cat",
    author: "Blake Snyder",
    name: "Save the Cat! Beat Sheet",
    bestFor: "Commercial pacing across 15 classic percentage beats",
  },
];

const SAVE_THE_CAT_BEATS = [
  ["opening_image", "1. Opening Image (1%)"],
  ["theme_stated", "2. Theme Stated (5%)"],
  ["setup", "3. Set-Up (1–10%)"],
  ["catalyst", "4. Catalyst (10%)"],
  ["debate", "5. Debate (10–20%)"],
  ["break_into_two", "6. Break Into Two (20%)"],
  ["b_story", "7. B Story (22%)"],
  ["fun_and_games", "8. Fun and Games (20–50%)"],
  ["midpoint", "9. Midpoint (50%)"],
  ["bad_guys_close_in", "10. Bad Guys Close In (50–75%)"],
  ["all_is_lost", "11. All Is Lost (75%)"],
  ["dark_night", "12. Dark Night of the Soul (75–80%)"],
  ["break_into_three", "13. Break Into Three (80%)"],
  ["finale", "14. Finale (80–99%)"],
  ["final_image", "15. Final Image (99%)"],
];

export function Phase4Frameworks({
  project,
  onSaveSeedData,
  onAskCoPilot,
  onNextPhase,
}: Phase4FrameworksProps) {
  const seed = project.phase_seed_data ?? {};
  const [activeMethod, setActiveMethod] = useState<AuthorFrameworkId>(
    seed.active_framework ?? "rowling"
  );
  const [savedFlag, setSavedFlag] = useState("");

  const [rowlingGrid, setRowlingGrid] = useState<RowlingRow[]>(
    seed.rowling_grid ?? [
      {
        id: "r1",
        timeline: "Act I · Month 1",
        mainPlot: "",
        subplotA: "",
        mysteryClues: "",
        villainActivity: "",
      },
    ]
  );

  const [sanderson, setSanderson] = useState(
    seed.sanderson_notes ?? { world_rules: "", tentpole_scenes: "", connecting_bullets: "" }
  );

  const [snowflake, setSnowflake] = useState(
    seed.snowflake_notes ?? {
      one_sentence: project.premise || "",
      one_paragraph: "",
      character_arcs: "",
      scene_expansion: "",
    }
  );

  const [sevenPoint, setSevenPoint] = useState(
    seed.seven_point_notes ?? {
      resolution: "",
      hook: "",
      plot_turn_1: "",
      pinch_1: "",
      midpoint: "",
      pinch_2: "",
      plot_turn_2: "",
    }
  );

  const [gardener, setGardener] = useState(
    seed.gardener_notes ?? { destination_beacons: "", organic_seeds: "" }
  );

  const [stcBeats, setStcBeats] = useState<Record<string, string>>(seed.save_the_cat_beats ?? {});

  async function savePatch(patch: Partial<NovelPlanData>) {
    setSavedFlag("Saving...");
    await onSaveSeedData(patch);
    setSavedFlag("Saved");
    setTimeout(() => setSavedFlag(""), 1500);
  }

  return (
    <div className="mf-phase-enter mx-auto max-w-6xl space-y-6 pb-12">
      <div className="mf-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--mf-teal-soft)", color: "var(--mf-teal)" }}
          >
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Phase 4 · Famous Author Planning Frameworks
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--mf-muted)" }}>
              Pick the outlining style that matches how your brain works. Switch freely anytime—your
              notes in every method stay saved.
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
              onAskCoPilot(
                `Review my ${
                  METHODS.find((m) => m.id === activeMethod)?.name
                } outline for pacing gaps or weak Act II transitions.`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-surface)" }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--mf-accent)" }} />
            Review Framework
          </button>
          <button
            type="button"
            onClick={onNextPhase}
            className="mf-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            Next: Zero Draft &amp; Revise <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Framework Selector Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {METHODS.map((m) => {
          const active = activeMethod === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setActiveMethod(m.id);
                void savePatch({ active_framework: m.id });
              }}
              className="mf-card mf-card-interactive p-4 text-left"
              style={{
                borderColor: active ? "var(--mf-accent)" : "var(--mf-border)",
                background: active ? "var(--mf-accent-soft)" : "var(--mf-card)",
              }}
            >
              <div
                className="font-mono text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: active ? "var(--mf-accent)" : "var(--mf-muted)" }}
              >
                {m.author}
              </div>
              <div className="mt-1 font-serif text-base font-semibold">{m.name}</div>
              <p className="mt-1 text-[11px]" style={{ color: "var(--mf-muted)" }}>
                {m.bestFor}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Framework Workspace */}
      {activeMethod === "rowling" && (
        <section className="mf-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Grid className="h-4 w-4" style={{ color: "var(--mf-accent)" }} />
              <h3 className="font-serif text-lg font-semibold">
                J.K. Rowling · Multi-Thread Spreadsheet Grid
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = [
                  ...rowlingGrid,
                  {
                    id: crypto.randomUUID(),
                    timeline: `Chapter / Month ${rowlingGrid.length + 1}`,
                    mainPlot: "",
                    subplotA: "",
                    mysteryClues: "",
                    villainActivity: "",
                  },
                ];
                setRowlingGrid(next);
                void savePatch({ rowling_grid: next });
              }}
              className="mf-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr
                  className="border-b text-left font-mono text-[10px] uppercase tracking-wider"
                  style={{ borderColor: "var(--mf-border)", color: "var(--mf-muted)" }}
                >
                  <th className="py-2 pr-2">Timeline / Month</th>
                  <th className="py-2 pr-2">Main Plot</th>
                  <th className="py-2 pr-2">Subplot (B-Story)</th>
                  <th className="py-2 pr-2">Mystery Clues</th>
                  <th className="py-2 pr-2">Villain Activity</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--mf-border)" }}>
                {rowlingGrid.map((row, idx) => (
                  <tr key={row.id}>
                    {(
                      [
                        "timeline",
                        "mainPlot",
                        "subplotA",
                        "mysteryClues",
                        "villainActivity",
                      ] as const
                    ).map((col) => (
                      <td key={col} className="py-2 pr-2 align-top">
                        <textarea
                          rows={2}
                          value={row[col]}
                          onChange={(e) => {
                            const next = rowlingGrid.map((r, i) =>
                              i === idx ? { ...r, [col]: e.target.value } : r
                            );
                            setRowlingGrid(next);
                          }}
                          onBlur={() => void savePatch({ rowling_grid: rowlingGrid })}
                          className="mf-input w-full p-2 text-xs"
                        />
                      </td>
                    ))}
                    <td className="py-2 align-top">
                      <button
                        type="button"
                        onClick={() => {
                          const next = rowlingGrid.filter((_, i) => i !== idx);
                          setRowlingGrid(next);
                          void savePatch({ rowling_grid: next });
                        }}
                        className="p-1.5 opacity-60 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeMethod === "sanderson" && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            [
              "world_rules",
              "1. Magic & World Rules First",
              "Costs, limitations, factions, and laws before plotting scenes...",
            ],
            [
              "tentpole_scenes",
              "2. 3–4 Major Tentpole Scenes",
              "Opening hook, Midpoint turn, Climax image...",
            ],
            [
              "connecting_bullets",
              "3. Cascading Connector Bullets",
              "- Scene bridge A -> B\n- Character realization...",
            ],
          ].map(([key, title, ph]) => (
            <div key={key} className="mf-card p-5 space-y-2.5">
              <h3 className="font-serif text-base font-semibold">{title}</h3>
              <textarea
                rows={10}
                value={sanderson[key as keyof typeof sanderson]}
                onChange={(e) =>
                  setSanderson((prev) => ({ ...prev, [key]: e.target.value }))
                }
                onBlur={() => void savePatch({ sanderson_notes: sanderson })}
                placeholder={ph}
                className="mf-input w-full p-3 text-xs leading-relaxed"
              />
            </div>
          ))}
        </section>
      )}

      {activeMethod === "snowflake" && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            ["one_sentence", "Step 1 · 1-Sentence Summary", "15–25 words capturing the whole book"],
            [
              "one_paragraph",
              "Step 2 · 5-Sentence Paragraph",
              "Setup + 3 major disasters + ending resolution",
            ],
            [
              "character_arcs",
              "Step 3 · Character Summary Sheets",
              "Each lead's 1-line storyline, goal, conflict & epiphany",
            ],
            [
              "scene_expansion",
              "Step 4 · Fractal Scene List",
              "Expand each paragraph sentence into concrete scenes",
            ],
          ].map(([key, title, ph]) => (
            <div key={key} className="mf-card p-5 space-y-2.5">
              <h3 className="font-serif text-base font-semibold">{title}</h3>
              <textarea
                rows={5}
                value={snowflake[key as keyof typeof snowflake]}
                onChange={(e) =>
                  setSnowflake((prev) => ({ ...prev, [key]: e.target.value }))
                }
                onBlur={() => void savePatch({ snowflake_notes: snowflake })}
                placeholder={ph}
                className="mf-input w-full p-3 text-xs leading-relaxed"
              />
            </div>
          ))}
        </section>
      )}

      {activeMethod === "seven_point" && (
        <section className="mf-card p-6 space-y-4">
          <div>
            <h3 className="font-serif text-lg font-semibold">
              Dan Wells · 7-Point Story Structure (Start With the End)
            </h3>
            <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
              Define the Resolution first, then design the opposite Hook, then fill the midpoint and
              pinch/turn beats.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              ["resolution", "1. Resolution (Start Here — Final State)"],
              ["hook", "2. Hook (Opposite Starting State)"],
              ["midpoint", "3. Midpoint (Shift from Reaction to Action)"],
              ["plot_turn_1", "4. Plot Turn 1 (Call to Adventure)"],
              ["pinch_1", "5. Pinch Point 1 (Apply Antagonist Pressure)"],
              ["pinch_2", "6. Pinch Point 2 (Jaws Close / Darkest Moment)"],
              ["plot_turn_2", "7. Plot Turn 2 (Final Clue / Power to Win)"],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="mb-1 block text-xs font-semibold">{label}</label>
                <textarea
                  rows={2}
                  value={sevenPoint[key as keyof typeof sevenPoint]}
                  onChange={(e) =>
                    setSevenPoint((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  onBlur={() => void savePatch({ seven_point_notes: sevenPoint })}
                  className="mf-input w-full p-2.5 text-xs"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {activeMethod === "gardener" && (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="mf-card p-6 space-y-3">
            <h3 className="font-serif text-lg font-semibold">
              Architect · Broad Destination Beacons
            </h3>
            <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
              Non-negotiable historical events or ending milestones on the horizon.
            </p>
            <textarea
              rows={9}
              value={gardener.destination_beacons}
              onChange={(e) =>
                setGardener((prev) => ({ ...prev, destination_beacons: e.target.value }))
              }
              onBlur={() => void savePatch({ gardener_notes: gardener })}
              className="mf-input w-full p-3 text-xs leading-relaxed"
            />
          </div>
          <div className="mf-card p-6 space-y-3">
            <h3 className="font-serif text-lg font-semibold">
              Gardener · Organic Scene &amp; Character Seeds
            </h3>
            <p className="text-xs" style={{ color: "var(--mf-muted)" }}>
              Let characters react naturally scene-by-scene and watch where unexpected alliances
              grow.
            </p>
            <textarea
              rows={9}
              value={gardener.organic_seeds}
              onChange={(e) =>
                setGardener((prev) => ({ ...prev, organic_seeds: e.target.value }))
              }
              onBlur={() => void savePatch({ gardener_notes: gardener })}
              className="mf-input w-full p-3 text-xs leading-relaxed"
            />
          </div>
        </section>
      )}

      {activeMethod === "save_the_cat" && (
        <section className="mf-card p-6 space-y-4">
          <h3 className="font-serif text-lg font-semibold">
            Blake Snyder · 15-Beat Commercial Pacing Sheet
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {SAVE_THE_CAT_BEATS.map(([key, label]) => (
              <div key={key}>
                <label className="mb-1 block text-xs font-semibold">{label}</label>
                <textarea
                  rows={2}
                  value={stcBeats[key] ?? ""}
                  onChange={(e) =>
                    setStcBeats((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  onBlur={() => void savePatch({ save_the_cat_beats: stcBeats })}
                  className="mf-input w-full p-2.5 text-xs"
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
