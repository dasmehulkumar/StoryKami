import { useState } from "react";
import { AlertTriangle, Check, Clock, Plus, RefreshCw, ShieldCheck, X } from "lucide-react";
import { SlideDrawer } from "@/components/SlideDrawer";
import type {
  CanonProposal,
  ContinuityFinding,
  EntityType,
  StoryEntity,
  TemporalState,
  TimelineAnchor,
} from "@/lib/types";

interface StoryBibleDrawerProps {
  open: boolean;
  onClose: () => void;
  entities: StoryEntity[];
  temporalStates: TemporalState[];
  anchors: TimelineAnchor[];
  proposals: CanonProposal[];
  findings: ContinuityFinding[];
  onCreateEntity: (body: {
    entity_type: EntityType;
    name: string;
    summary: string;
  }) => Promise<void>;
  onDecideProposal: (id: string, decision: "approve" | "reject") => Promise<void>;
  onAuditContinuity: () => Promise<void>;
  onResolveFinding: (
    id: string,
    status: "confirmed_intentional" | "explanation_added" | "canon_updated" | "dismissed"
  ) => Promise<void>;
}

export function StoryBibleDrawer({
  open,
  onClose,
  entities,
  temporalStates,
  anchors,
  proposals,
  findings,
  onCreateEntity,
  onDecideProposal,
  onAuditContinuity,
  onResolveFinding,
}: StoryBibleDrawerProps) {
  const [tab, setTab] = useState<"canon" | "timeline" | "alerts" | "approvals">("canon");
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<EntityType>("location");
  const [newSummary, setNewSummary] = useState("");
  const [selectedAnchor, setSelectedAnchor] = useState<string>("all");
  const [auditing, setAuditing] = useState(false);

  const openAlerts = findings.filter((f) => f.resolution_status === "open");
  const pendingProps = proposals.filter((p) => p.status === "pending");
  const entityMap = Object.fromEntries(entities.map((e) => [e.id, e.name]));

  const visibleStates =
    selectedAnchor === "all"
      ? temporalStates
      : temporalStates.filter((st) => {
          const order = Number(selectedAnchor);
          return (
            st.valid_from_order <= order &&
            (st.valid_until_order === null || st.valid_until_order > order)
          );
        });

  async function addQuickEntity(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    await onCreateEntity({
      entity_type: newType,
      name: newName.trim(),
      summary: newSummary.trim(),
    });
    setNewName("");
    setNewSummary("");
  }

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title="Story Bible & Continuity Guard"
      subtitle="Living canon, timeline truth & human-gated approvals"
      widthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div
          className="grid grid-cols-4 gap-1 rounded-xl p-1 text-[11px] font-medium"
          style={{ background: "var(--mf-surface)" }}
        >
          {[
            ["canon", `Canon (${entities.length})`],
            ["timeline", `Timeline (${temporalStates.length})`],
            ["alerts", `Alerts (${openAlerts.length})`],
            ["approvals", `Inbox (${pendingProps.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className="rounded-lg py-1.5 transition"
              style={{
                background: tab === id ? "var(--mf-card)" : "transparent",
                color: tab === id ? "var(--mf-accent)" : "var(--mf-muted)",
                fontWeight: tab === id ? 600 : 500,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "canon" && (
          <div className="space-y-4">
            <form onSubmit={addQuickEntity} className="mf-card space-y-2.5 p-4 text-xs">
              <div className="font-semibold">Quick Add World / Object / Rule</div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as EntityType)}
                  className="mf-input px-2.5 py-2"
                >
                  <option value="location">Location</option>
                  <option value="faction">Faction</option>
                  <option value="object">Object</option>
                  <option value="magic_system">Magic / Tech</option>
                  <option value="event">Event</option>
                </select>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Name..."
                  className="mf-input col-span-2 px-3 py-2"
                />
              </div>
              <div className="flex gap-2">
                <input
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Brief canon summary..."
                  className="mf-input flex-1 px-3 py-2"
                />
                <button
                  type="submit"
                  className="mf-btn-primary inline-flex items-center gap-1 px-3.5 py-2"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              {entities.map((ent) => (
                <div key={ent.id} className="mf-card p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-sm font-semibold">{ent.name}</span>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[10px] uppercase"
                      style={{
                        background: "var(--mf-surface)",
                        color: "var(--mf-accent)",
                      }}
                    >
                      {ent.entity_type.replaceAll("_", " ")} · {ent.canon_status}
                    </span>
                  </div>
                  {ent.summary && (
                    <p className="mt-1.5 leading-relaxed" style={{ color: "var(--mf-muted)" }}>
                      {ent.summary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "timeline" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5" style={{ color: "var(--mf-muted)" }}>
                <Clock className="h-3.5 w-3.5" /> Snapshot as of:
              </span>
              <select
                value={selectedAnchor}
                onChange={(e) => setSelectedAnchor(e.target.value)}
                className="mf-input px-3 py-1.5 text-xs"
              >
                <option value="all">Full Timeline</option>
                {anchors.map((a) => (
                  <option key={a.scene_id} value={String(a.story_order)}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            {visibleStates.length === 0 ? (
              <p className="py-8 text-center text-xs" style={{ color: "var(--mf-muted)" }}>
                No timeline transitions recorded for this checkpoint.
              </p>
            ) : (
              visibleStates.map((st) => (
                <div key={st.id} className="mf-card p-3.5 text-xs">
                  <div className="font-medium">
                    {entityMap[st.subject_entity_id] ?? "Entity"}{" "}
                    <span className="font-mono" style={{ color: "var(--mf-accent)" }}>
                      {st.predicate.replaceAll("_", " ")}
                    </span>{" "}
                    {st.object_entity_id ? entityMap[st.object_entity_id] : ""}{" "}
                    <span style={{ color: "var(--mf-muted)" }}>— {st.state_value}</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px]" style={{ color: "var(--mf-muted)" }}>
                    From {st.valid_from_label} → {st.valid_until_label || "Ongoing"}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "alerts" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: "var(--mf-muted)" }}>
                {openAlerts.length} unresolved alerts
              </span>
              <button
                type="button"
                disabled={auditing}
                onClick={async () => {
                  setAuditing(true);
                  try {
                    await onAuditContinuity();
                  } finally {
                    setAuditing(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                style={{ borderColor: "var(--mf-border-strong)" }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${auditing ? "animate-spin" : ""}`} />
                Re-Scan Scenes
              </button>
            </div>

            {findings.length === 0 ? (
              <p className="py-8 text-center text-xs" style={{ color: "var(--mf-muted)" }}>
                No continuity conflicts found.
              </p>
            ) : (
              findings.map((f) => (
                <div key={f.id} className="mf-card space-y-2 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase"
                      style={{ color: "var(--mf-accent)" }}
                    >
                      <AlertTriangle className="h-3 w-3" /> {f.finding_type.replaceAll("_", " ")}
                    </span>
                    <span className="font-mono text-[10px]" style={{ color: "var(--mf-muted)" }}>
                      {f.resolution_status}
                    </span>
                  </div>
                  <p className="font-serif italic">&ldquo;{f.conflicting_statement}&rdquo;</p>
                  <p className="rounded-lg p-2.5 text-[11px]" style={{ background: "var(--mf-surface)" }}>
                    <strong>Evidence ({f.source_reference}):</strong> {f.supporting_evidence}
                  </p>
                  {f.resolution_status === "open" && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void onResolveFinding(f.id, "confirmed_intentional")}
                        className="rounded-md border px-2.5 py-1 text-[11px]"
                        style={{ borderColor: "var(--mf-border-strong)" }}
                      >
                        Intentional
                      </button>
                      <button
                        type="button"
                        onClick={() => void onResolveFinding(f.id, "explanation_added")}
                        className="rounded-md border px-2.5 py-1 text-[11px]"
                        style={{ borderColor: "var(--mf-border-strong)" }}
                      >
                        Explained
                      </button>
                      <button
                        type="button"
                        onClick={() => void onResolveFinding(f.id, "dismissed")}
                        className="px-2 py-1 text-[11px]"
                        style={{ color: "var(--mf-muted)" }}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "approvals" && (
          <div className="space-y-3">
            {proposals.length === 0 ? (
              <p className="py-8 text-center text-xs" style={{ color: "var(--mf-muted)" }}>
                Approval inbox is empty.
              </p>
            ) : (
              proposals.map((prop) => (
                <div key={prop.id} className="mf-card space-y-2 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--mf-teal)" }} />
                      {prop.title}
                    </span>
                    <span className="font-mono text-[10px] uppercase">{prop.status}</span>
                  </div>
                  {prop.evidence_quote && (
                    <p className="font-serif italic" style={{ color: "var(--mf-muted)" }}>
                      &ldquo;{prop.evidence_quote}&rdquo;
                    </p>
                  )}
                  {prop.status === "pending" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void onDecideProposal(prop.id, "approve")}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold text-white"
                        style={{ background: "var(--mf-teal)" }}
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDecideProposal(prop.id, "reject")}
                        className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5"
                        style={{ borderColor: "var(--mf-border-strong)" }}
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </SlideDrawer>
  );
}
