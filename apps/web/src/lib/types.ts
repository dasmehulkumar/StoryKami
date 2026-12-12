export type ThemeId = "parchment" | "sage" | "midnight";

export type CanonStatus = "confirmed" | "proposed" | "inferred" | "disputed" | "deprecated";

export type EntityType =
  | "character"
  | "location"
  | "faction"
  | "object"
  | "event"
  | "magic_system"
  | "tech_system"
  | "theme"
  | "narrative_promise";

export type TaskMode =
  | "seed_profiler"
  | "three_door_unblock"
  | "sensory_subtext_check"
  | "character_analysis"
  | "worldbuilding_critique"
  | "scene_beat_guidance"
  | "socratic_qa"
  | "manuscript_summary"
  | "publishing_blurb"
  | "synopsis"
  | "query_letter";

export type AuthorFrameworkId =
  | "rowling"
  | "sanderson"
  | "snowflake"
  | "seven_point"
  | "gardener"
  | "save_the_cat";

export interface PremiseParts {
  protagonist: string;
  goal: string;
  obstacle: string;
  stakes: string;
}

export interface TentpoleData {
  inciting_incident: string;
  plot_point_1: string;
  midpoint_type: "False Victory" | "False Defeat";
  midpoint: string;
  all_is_lost: string;
  climax: string;
}

export interface RowlingRow {
  id: string;
  timeline: string;
  mainPlot: string;
  subplotA: string;
  mysteryClues: string;
  villainActivity: string;
}

export interface NovelPlanData {
  brain_dump?: string;
  premise_parts?: PremiseParts;
  external_conflict?: string;
  internal_conflict?: string;
  tentpoles?: TentpoleData;
  ticking_clocks?: string[];
  b_stories?: Array<{ id: string; title: string; lesson: string }>;
  active_framework?: AuthorFrameworkId;
  rowling_grid?: RowlingRow[];
  sanderson_notes?: {
    world_rules: string;
    tentpole_scenes: string;
    connecting_bullets: string;
  };
  snowflake_notes?: {
    one_sentence: string;
    one_paragraph: string;
    character_arcs: string;
    scene_expansion: string;
  };
  seven_point_notes?: {
    resolution: string;
    hook: string;
    plot_turn_1: string;
    pinch_1: string;
    midpoint: string;
    pinch_2: string;
    plot_turn_2: string;
  };
  gardener_notes?: {
    destination_beacons: string;
    organic_seeds: string;
  };
  save_the_cat_beats?: Record<string, string>;
  reverse_outline?: Record<string, { summary: string; change: string; verdict: "keep" | "trim" | "merge" }>;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

export interface Project {
  id: string;
  owner_id: string;
  title: string;
  subtitle: string | null;
  genre: string;
  subgenres: string[];
  target_audience: string;
  target_word_count: number;
  premise: string;
  current_phase: string;
  voice_profile: Record<string, unknown>;
  phase_seed_data: NovelPlanData & Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Scene {
  id: string;
  chapter_id: string;
  sort_order: number;
  story_order: number;
  title: string;
  content_markdown: string;
  content_json: Record<string, unknown> | null;
  word_count: number;
  is_locked: boolean;
  summary: string;
  pov_character: string | null;
  location_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChapterWithScenes {
  id: string;
  project_id: string;
  act_number: number;
  sort_order: number;
  title: string;
  summary: string;
  summary_stale: boolean;
  scenes: Scene[];
}

export interface SceneVersion {
  id: string;
  scene_id: string;
  version_number: number;
  title: string;
  content_markdown: string;
  word_count: number;
  note: string;
  created_at: string;
}

export interface StoryEntity {
  id: string;
  project_id: string;
  entity_type: EntityType;
  name: string;
  aliases: string[];
  summary: string;
  attributes: Record<string, unknown>;
  canon_status: CanonStatus;
  first_appearance_order: number | null;
  last_appearance_order: number | null;
  created_at: string;
  updated_at: string;
}

export interface EntityRelationship {
  id: string;
  project_id: string;
  source_entity_id: string;
  target_entity_id: string;
  relation_type: string;
  description: string;
  canon_status: CanonStatus;
}

export interface TemporalState {
  id: string;
  project_id: string;
  subject_entity_id: string;
  predicate: string;
  object_entity_id: string | null;
  state_value: string;
  valid_from_order: number;
  valid_until_order: number | null;
  valid_from_label: string;
  valid_until_label: string | null;
  evidence_scene_id: string | null;
  evidence_quote: string;
  canon_status: CanonStatus;
}

export interface TimelineAnchor {
  scene_id: string;
  chapter_id: string;
  chapter_title: string;
  scene_title: string;
  label: string;
  story_order: number;
}

export interface CanonProposal {
  id: string;
  project_id: string;
  proposal_type: string;
  title: string;
  payload: Record<string, unknown>;
  evidence_quote: string;
  source_scene_id: string | null;
  status: string;
  created_at: string;
}

export interface ContinuityFinding {
  id: string;
  project_id: string;
  scene_id: string;
  finding_type: string;
  severity: string;
  confidence: number;
  conflicting_statement: string;
  supporting_evidence: string;
  source_reference: string;
  possible_explanation: string;
  resolution_status: string;
  created_at: string;
}

export interface SceneBeat {
  id: string;
  project_id: string;
  chapter_id: string | null;
  scene_id: string | null;
  framework: string;
  act_number: number;
  sort_order: number;
  title: string;
  pov_character: string;
  location_name: string;
  objective: string;
  character_goal: string;
  conflict: string;
  stakes: string;
  emotional_intention: string;
  outcome: string;
  pacing_intention: string;
  canon_status: CanonStatus;
}

export interface EvidenceCitation {
  source_type: string;
  label: string;
  excerpt: string;
}

export interface EditorialCard {
  badge: string;
  title: string;
  body: string;
  question?: string;
}

export interface EditorialGuidance {
  title?: string;
  summary?: string;
  cards?: EditorialCard[];
  questions?: string[];
  [key: string]: unknown;
}

export interface AssistantResponse {
  task_mode: TaskMode;
  policy_status: string;
  policy_notice: string | null;
  ghostwriting_blocked: boolean;
  evidence_status: string;
  citations: EvidenceCitation[];
  structured_guidance: EditorialGuidance;
  model_used: string;
}
