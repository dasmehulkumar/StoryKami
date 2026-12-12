import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import {
  Bold,
  CheckSquare,
  Download,
  Heading2,
  History,
  Italic,
  ListChecks,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Quote,
  RotateCcw,
  Sparkles,
  Unlock,
} from "lucide-react";
import { SlideDrawer } from "@/components/SlideDrawer";
import type { ChapterWithScenes, NovelPlanData, Project, Scene, SceneVersion } from "@/lib/types";

interface Phase5DraftReviseProps {
  project: Project;
  chapters: ChapterWithScenes[];
  initialSceneId?: string | null;
  onCreateChapter: (title: string, actNumber: number) => Promise<void>;
  onCreateScene: (chapterId: string, title: string) => Promise<Scene>;
  onUpdateScene: (
    sceneId: string,
    patch: Partial<Scene>
  ) => Promise<Scene>;
  onListVersions: (sceneId: string) => Promise<SceneVersion[]>;
  onRestoreVersion: (sceneId: string, versionId: string) => Promise<Scene>;
  onSaveReverseOutline: (patch: Partial<NovelPlanData>) => Promise<void>;
  onAskUnblock: (sceneId: string) => void;
  onHighlightCheck: (sceneId: string, text: string) => void;
  onDownloadMarkdown: () => void;
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "<p></p>";
  return markdown
    .split(/\n\s*\n/)
    .map((block) => {
      const trimmed = block.trim();
      if (trimmed === "---" || trimmed === "***") return "<hr />";
      if (trimmed.startsWith("## ")) return `<h2>${escapeHtml(trimmed.slice(3))}</h2>`;
      if (trimmed.startsWith("> ")) return `<blockquote><p>${escapeHtml(trimmed.slice(2))}</p></blockquote>`;
      return `<p>${escapeHtml(trimmed).replaceAll("\n", "<br />")}</p>`;
    })
    .join("");
}

function extractBracketTodos(text: string): string[] {
  const matches = text.match(/\[[^\]]{3,180}\]/g);
  return matches ? matches : [];
}

export function Phase5DraftRevise({
  project,
  chapters,
  initialSceneId,
  onCreateChapter,
  onCreateScene,
  onUpdateScene,
  onListVersions,
  onRestoreVersion,
  onSaveReverseOutline,
  onAskUnblock,
  onHighlightCheck,
  onDownloadMarkdown,
}: Phase5DraftReviseProps) {
  const [subMode, setSubMode] = useState<"zero_draft" | "reverse_outline">("zero_draft");
  const [activeScene, setActiveScene] = useState<Scene | null>(null);
  const [binderOpen, setBinderOpen] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Saved");
  const [selectedText, setSelectedText] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<SceneVersion[]>([]);
  const [newChTitle, setNewChTitle] = useState("");

  const [reverseMap, setReverseMap] = useState<
    Record<string, { summary: string; change: string; verdict: "keep" | "trim" | "merge" }>
  >(project.phase_seed_data?.reverse_outline ?? {});

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const all = chapters.flatMap((c) => c.scenes);
    if (initialSceneId) {
      const target = all.find((s) => s.id === initialSceneId);
      if (target) {
        setActiveScene(target);
        setSubMode("zero_draft");
        return;
      }
    }
    setActiveScene((prev) => {
      if (prev) {
        const refreshed = all.find((s) => s.id === prev.id);
        if (refreshed) return refreshed;
      }
      return all[0] ?? null;
    });
  }, [chapters, initialSceneId]);

  useEffect(() => {
    if (!activeScene) return;
    void onListVersions(activeScene.id).then(setVersions);
  }, [activeScene?.id, activeScene, onListVersions]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder:
          "Fast-draft here without editing previous chapters. Leave bracket notes like [TODO: Introduce the blacksmith in Ch. 2] and keep moving forward...",
      }),
      CharacterCount,
    ],
    content: activeScene ? markdownToHtml(activeScene.content_markdown) : "<p></p>",
    editable: activeScene ? !activeScene.is_locked : false,
    onUpdate: ({ editor: ed }) => {
      if (!activeScene) return;
      const text = ed.getText({ blockSeparator: "\n\n" });
      localStorage.setItem(`storykami_draft_${activeScene.id}`, text);
      setSaveStatus("Saving...");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      const sceneId = activeScene.id;
      saveTimerRef.current = setTimeout(async () => {
        try {
          const updated = await onUpdateScene(sceneId, { content_markdown: text });
          setActiveScene(updated);
          setVersions(await onListVersions(sceneId));
          setSaveStatus("Saved just now");
        } catch {
          setSaveStatus("Local backup saved");
        }
      }, 950);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { from, to } = ed.state.selection;
      if (to - from > 14) {
        setSelectedText(ed.state.doc.textBetween(from, to, " "));
      } else {
        setSelectedText("");
      }
    },
  });

  useEffect(() => {
    if (!editor || !activeScene) return;
    editor.setEditable(!activeScene.is_locked);
    const cur = editor.getText({ blockSeparator: "\n\n" }).trim();
    if (cur !== activeScene.content_markdown.trim()) {
      editor.commands.setContent(markdownToHtml(activeScene.content_markdown), false);
    }
    setSelectedText("");
  }, [editor, activeScene]);

  const allTodos = useMemo(
    () =>
      chapters.flatMap((ch) =>
        ch.scenes.flatMap((sc) =>
          extractBracketTodos(sc.content_markdown).map((note) => ({
            sceneId: sc.id,
            sceneTitle: `${ch.title} · ${sc.title}`,
            note,
          }))
        )
      ),
    [chapters]
  );

  return (
    <div className="mf-phase-enter flex h-[calc(100vh-146px)] flex-col overflow-hidden rounded-2xl border" style={{ borderColor: "var(--mf-border)", background: "var(--mf-card)" }}>
      {/* Top Mode Bar: Zero Draft vs Reverse Outline */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3"
        style={{ borderColor: "var(--mf-border)", background: "var(--mf-surface)" }}
      >
        <div
          className="flex items-center gap-1 rounded-xl p-1 text-xs font-medium"
          style={{ background: "var(--mf-bg)" }}
        >
          <button
            type="button"
            onClick={() => setSubMode("zero_draft")}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition"
            style={{
              background: subMode === "zero_draft" ? "var(--mf-card)" : "transparent",
              color: subMode === "zero_draft" ? "var(--mf-accent)" : "var(--mf-muted)",
              fontWeight: subMode === "zero_draft" ? 600 : 500,
            }}
          >
            <PenLine className="h-3.5 w-3.5" /> Zero Draft (Fast Drafting)
          </button>
          <button
            type="button"
            onClick={() => setSubMode("reverse_outline")}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition"
            style={{
              background: subMode === "reverse_outline" ? "var(--mf-card)" : "transparent",
              color: subMode === "reverse_outline" ? "var(--mf-teal)" : "var(--mf-muted)",
              fontWeight: subMode === "reverse_outline" ? 600 : 500,
            }}
          >
            <ListChecks className="h-3.5 w-3.5" /> Reverse Outline (Revision)
          </button>
        </div>

        <div className="flex items-center gap-2">
          {allTodos.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[11px]"
              style={{ background: "var(--mf-accent-soft)", color: "var(--mf-accent)" }}
            >
              <CheckSquare className="h-3 w-3" /> {allTodos.length} [TODO] bracket notes
            </span>
          )}
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium"
            style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-card)" }}
          >
            <Download className="h-3.5 w-3.5" /> Export .md
          </button>
        </div>
      </div>

      {subMode === "zero_draft" ? (
        <div className="relative flex flex-1 overflow-hidden">
          {binderOpen && !zenMode && (
            <aside
              className="flex w-64 shrink-0 flex-col border-r"
              style={{ borderColor: "var(--mf-border)", background: "var(--mf-surface)" }}
            >
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {chapters.map((ch) => (
                  <div key={ch.id} className="space-y-1">
                    <div className="flex items-center justify-between px-1.5">
                      <span className="truncate text-xs font-semibold">{ch.title}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const sc = await onCreateScene(ch.id, "New Scene");
                          setActiveScene(sc);
                        }}
                        title="Add scene"
                        className="rounded p-0.5 opacity-70 hover:opacity-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="space-y-0.5 pl-2">
                      {ch.scenes.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setActiveScene(sc)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition"
                          style={{
                            background:
                              activeScene?.id === sc.id ? "var(--mf-card)" : "transparent",
                            color:
                              activeScene?.id === sc.id ? "var(--mf-accent)" : "var(--mf-muted)",
                            fontWeight: activeScene?.id === sc.id ? 600 : 400,
                          }}
                        >
                          <span className="truncate">{sc.title}</span>
                          <span className="font-mono text-[10px]">{sc.word_count}w</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newChTitle.trim()) return;
                  await onCreateChapter(newChTitle.trim(), 1);
                  setNewChTitle("");
                }}
                className="flex gap-1.5 border-t p-2.5"
                style={{ borderColor: "var(--mf-border)" }}
              >
                <input
                  value={newChTitle}
                  onChange={(e) => setNewChTitle(e.target.value)}
                  placeholder="New chapter..."
                  className="mf-input flex-1 px-2.5 py-1.5 text-xs"
                />
                <button type="submit" className="mf-btn-primary px-3 py-1.5 text-xs">
                  +
                </button>
              </form>
            </aside>
          )}

          {/* Main Distraction-Free Prose Sheet */}
          <div className="relative flex-1 overflow-y-auto px-6 py-10">
            <div className="absolute left-4 top-4 flex items-center gap-1.5">
              {!zenMode && (
                <button
                  type="button"
                  onClick={() => setBinderOpen((b) => !b)}
                  className="rounded-lg border p-1.5"
                  style={{ borderColor: "var(--mf-border)", background: "var(--mf-surface)" }}
                  title="Toggle chapter list"
                >
                  {binderOpen ? (
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setZenMode((z) => !z)}
                className="rounded-lg border p-1.5"
                style={{ borderColor: "var(--mf-border)", background: "var(--mf-surface)" }}
                title="Zen Mode"
              >
                {zenMode ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {activeScene && editor ? (
              <div className="mx-auto max-w-[68ch]">
                <div
                  className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b pb-4"
                  style={{ borderColor: "var(--mf-border)" }}
                >
                  <div>
                    <div
                      className="flex items-center gap-2 font-mono text-[11px]"
                      style={{ color: "var(--mf-muted)" }}
                    >
                      <span>{activeScene.pov_character || "Zero Draft"}</span>
                      <span>· {activeScene.word_count} words</span>
                      <span>· {saveStatus}</span>
                    </div>
                    <h2 className="mt-1 font-serif text-3xl font-semibold">{activeScene.title}</h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(true)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px]"
                      style={{ borderColor: "var(--mf-border)" }}
                    >
                      <History className="h-3.5 w-3.5" /> History
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await onUpdateScene(activeScene.id, {
                          is_locked: !activeScene.is_locked,
                        });
                        setActiveScene(updated);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px]"
                      style={{ borderColor: "var(--mf-border)" }}
                    >
                      {activeScene.is_locked ? (
                        <>
                          <Lock className="h-3.5 w-3.5" /> Locked
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3.5 w-3.5" /> Unlocked
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <EditorContent editor={editor} />
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-xs" style={{ color: "var(--mf-muted)" }}>
                Create or select a scene to start fast-drafting.
              </div>
            )}

            {/* Floating Selection Pill */}
            {selectedText && activeScene && editor && (
              <div
                className="fixed bottom-14 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border px-3 py-1.5 shadow-xl"
                style={{ borderColor: "var(--mf-border-strong)", background: "var(--mf-card)" }}
              >
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleBold().run()}
                  className="rounded-full p-1.5 hover:opacity-75"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                  className="rounded-full p-1.5 hover:opacity-75"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                  className="rounded-full p-1.5 hover:opacity-75"
                >
                  <Heading2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().toggleBlockquote().run()}
                  className="rounded-full p-1.5 hover:opacity-75"
                >
                  <Quote className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.chain().focus().setHorizontalRule().run()}
                  className="rounded-full p-1.5 hover:opacity-75"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="mx-1 h-4 w-px" style={{ background: "var(--mf-border)" }} />
                <button
                  type="button"
                  onClick={() => onHighlightCheck(activeScene.id, selectedText)}
                  className="mf-btn-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px]"
                >
                  <Sparkles className="h-3 w-3" /> Check Sensory &amp; Subtext
                </button>
              </div>
            )}

            {activeScene && (
              <button
                type="button"
                onClick={() => onAskUnblock(activeScene.id)}
                className="fixed bottom-6 right-8 z-20 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-lg transition hover:scale-105"
                style={{
                  borderColor: "var(--mf-border-strong)",
                  background: "var(--mf-card)",
                  color: "var(--mf-accent)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" /> Stuck? 3 Narrative Doors
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Reverse Outline Revision View */
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="mx-auto max-w-5xl space-y-6">
            <div>
              <h3 className="font-serif text-xl font-semibold">
                Reverse Outline · Revision Audit
              </h3>
              <p className="mt-1 text-xs" style={{ color: "var(--mf-muted)" }}>
                Summarize each scene in 1 sentence and state how the character changes. Trim or
                merge scenes that don&apos;t advance plot or arc, and resolve bracketed{" "}
                <code>[TODO]</code> notes.
              </p>
            </div>

            {allTodos.length > 0 && (
              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{ borderColor: "var(--mf-accent)", background: "var(--mf-accent-soft)" }}
              >
                <div
                  className="font-mono text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--mf-accent)" }}
                >
                  Zero-Draft Bracket Notes Found ({allTodos.length})
                </div>
                <div className="space-y-1 text-xs">
                  {allTodos.map((t, i) => (
                    <div key={i}>
                      <strong>{t.sceneTitle}:</strong> <code>{t.note}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {chapters.flatMap((ch) =>
                ch.scenes.map((sc) => {
                  const row = reverseMap[sc.id] ?? {
                    summary: "",
                    change: "",
                    verdict: "keep" as const,
                  };
                  return (
                    <div
                      key={sc.id}
                      className="grid grid-cols-1 gap-3 rounded-2xl border p-4 md:grid-cols-12"
                      style={{ borderColor: "var(--mf-border)", background: "var(--mf-bg)" }}
                    >
                      <div className="md:col-span-3">
                        <div className="font-mono text-[10px]" style={{ color: "var(--mf-muted)" }}>
                          {ch.title} · {sc.word_count}w
                        </div>
                        <div className="mt-0.5 font-serif text-base font-semibold">{sc.title}</div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveScene(sc);
                            setSubMode("zero_draft");
                          }}
                          className="mt-2 text-[11px] font-semibold"
                          style={{ color: "var(--mf-accent)" }}
                        >
                          Edit Scene &rarr;
                        </button>
                      </div>

                      <div className="md:col-span-4">
                        <label className="mb-1 block text-[11px] font-medium">
                          What Happens (1 Sentence)
                        </label>
                        <textarea
                          rows={2}
                          value={row.summary}
                          onChange={(e) =>
                            setReverseMap((prev) => ({
                              ...prev,
                              [sc.id]: { ...row, summary: e.target.value },
                            }))
                          }
                          onBlur={() => void onSaveReverseOutline({ reverse_outline: reverseMap })}
                          placeholder="What concrete plot event occurs?"
                          className="mf-input w-full p-2 text-xs"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label className="mb-1 block text-[11px] font-medium">
                          How Character Changes
                        </label>
                        <textarea
                          rows={2}
                          value={row.change}
                          onChange={(e) =>
                            setReverseMap((prev) => ({
                              ...prev,
                              [sc.id]: { ...row, change: e.target.value },
                            }))
                          }
                          onBlur={() => void onSaveReverseOutline({ reverse_outline: reverseMap })}
                          placeholder="Emotional or relational shift..."
                          className="mf-input w-full p-2 text-xs"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium">Action</label>
                        <select
                          value={row.verdict}
                          onChange={(e) => {
                            const next = {
                              ...reverseMap,
                              [sc.id]: {
                                ...row,
                                verdict: e.target.value as "keep" | "trim" | "merge",
                              },
                            };
                            setReverseMap(next);
                            void onSaveReverseOutline({ reverse_outline: next });
                          }}
                          className="mf-input w-full px-2.5 py-2 text-xs"
                        >
                          <option value="keep">Keep Scene</option>
                          <option value="trim">Trim / Cut</option>
                          <option value="merge">Merge Elsewhere</option>
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <SlideDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Scene Version History"
        subtitle="Restoring snapshots your current prose first"
      >
        <div className="space-y-3">
          {versions.map((ver) => (
            <div key={ver.id} className="mf-card p-4 text-xs">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="font-semibold">Version {ver.version_number}</span>
                <span style={{ color: "var(--mf-muted)" }}>{ver.word_count}w</span>
              </div>
              <div className="mt-1 text-[11px]" style={{ color: "var(--mf-muted)" }}>
                {ver.note}
              </div>
              <p className="mt-2 line-clamp-3 font-serif italic opacity-80">
                {ver.content_markdown || "(Empty)"}
              </p>
              <button
                type="button"
                onClick={async () => {
                  if (!activeScene) return;
                  const restored = await onRestoreVersion(activeScene.id, ver.id);
                  setActiveScene(restored);
                  setVersions(await onListVersions(activeScene.id));
                  setHistoryOpen(false);
                }}
                className="mt-3 inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-[11px] font-medium"
                style={{ borderColor: "var(--mf-border-strong)" }}
              >
                <RotateCcw className="h-3 w-3" /> Restore
              </button>
            </div>
          ))}
        </div>
      </SlideDrawer>
    </div>
  );
}
