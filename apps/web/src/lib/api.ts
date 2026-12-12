import type {
  AssistantResponse,
  CanonProposal,
  CanonStatus,
  ChapterWithScenes,
  ContinuityFinding,
  EntityRelationship,
  EntityType,
  Project,
  Scene,
  SceneBeat,
  SceneVersion,
  StoryEntity,
  TaskMode,
  TemporalState,
  TimelineAnchor,
  User,
} from "./types";

const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";
const TOKEN_KEY = "storykami_access_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { detail?: string };
      if (errBody.detail) message = errBody.detail;
    } catch {
      // ignore non-json payload
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  register: (body: { email: string; full_name: string; password: string }) =>
    apiRequest<{ access_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiRequest<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  me: () => apiRequest<User>("/auth/me"),

  listProjects: () => apiRequest<Project[]>("/projects"),
  createProject: (body: {
    title: string;
    genre: string;
    premise: string;
    target_word_count?: number;
  }) =>
    apiRequest<Project>("/projects", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getProject: (id: string) => apiRequest<Project>(`/projects/${id}`),
  updateProject: (id: string, body: Partial<Project>) =>
    apiRequest<Project>(`/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteProject: (id: string) => apiRequest<void>(`/projects/${id}`, { method: "DELETE" }),
  seedBenchmark: (projectId: string) =>
    apiRequest<{ status: string; project_title: string }>(
      `/projects/${projectId}/seed-benchmark`,
      { method: "POST" }
    ),

  getManuscript: (projectId: string) =>
    apiRequest<ChapterWithScenes[]>(`/projects/${projectId}/manuscript`),
  getTimelineAnchors: (projectId: string) =>
    apiRequest<TimelineAnchor[]>(`/projects/${projectId}/timeline-anchors`),
  createChapter: (projectId: string, body: { title: string; act_number?: number }) =>
    apiRequest<ChapterWithScenes>(`/projects/${projectId}/chapters`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createScene: (chapterId: string, body: { title: string; pov_character?: string }) =>
    apiRequest<Scene>(`/chapters/${chapterId}/scenes`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateScene: (
    sceneId: string,
    body: Partial<Scene> & { create_snapshot?: boolean; snapshot_note?: string }
  ) =>
    apiRequest<Scene>(`/scenes/${sceneId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  listSceneVersions: (sceneId: string) =>
    apiRequest<SceneVersion[]>(`/scenes/${sceneId}/versions`),
  restoreSceneVersion: (sceneId: string, versionId: string) =>
    apiRequest<Scene>(`/scenes/${sceneId}/versions/${versionId}/restore`, {
      method: "POST",
    }),
  exportMarkdownUrl: (projectId: string) => `${API_BASE}/projects/${projectId}/export/markdown`,

  listEntities: (projectId: string) => apiRequest<StoryEntity[]>(`/projects/${projectId}/entities`),
  createEntity: (
    projectId: string,
    body: {
      entity_type: EntityType;
      name: string;
      summary: string;
      aliases?: string[];
      attributes?: Record<string, unknown>;
      canon_status?: CanonStatus;
    }
  ) =>
    apiRequest<StoryEntity>(`/projects/${projectId}/entities`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateEntity: (
    projectId: string,
    entityId: string,
    body: Partial<{
      name: string;
      summary: string;
      aliases: string[];
      attributes: Record<string, unknown>;
      canon_status: CanonStatus;
    }>
  ) =>
    apiRequest<StoryEntity>(`/projects/${projectId}/entities/${entityId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteEntity: (projectId: string, entityId: string) =>
    apiRequest<void>(`/projects/${projectId}/entities/${entityId}`, { method: "DELETE" }),

  listRelationships: (projectId: string) =>
    apiRequest<EntityRelationship[]>(`/projects/${projectId}/relationships`),
  createRelationship: (
    projectId: string,
    body: {
      source_entity_id: string;
      target_entity_id: string;
      relation_type: string;
      description?: string;
    }
  ) =>
    apiRequest<EntityRelationship>(`/projects/${projectId}/relationships`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listTemporalStates: (projectId: string, atStoryOrder?: number) =>
    apiRequest<TemporalState[]>(
      atStoryOrder !== undefined
        ? `/projects/${projectId}/temporal-states?at_story_order=${atStoryOrder}`
        : `/projects/${projectId}/temporal-states`
    ),
  createTemporalState: (
    projectId: string,
    body: {
      subject_entity_id: string;
      predicate: string;
      object_entity_id?: string | null;
      state_value: string;
      valid_from_order: number;
      valid_until_order?: number | null;
      valid_from_label: string;
      valid_until_label?: string | null;
    }
  ) =>
    apiRequest<TemporalState>(`/projects/${projectId}/temporal-states`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listCanonProposals: (projectId: string) =>
    apiRequest<CanonProposal[]>(`/projects/${projectId}/canon-proposals`),
  decideCanonProposal: (
    projectId: string,
    proposalId: string,
    decision: "approve" | "reject"
  ) =>
    apiRequest<CanonProposal>(`/projects/${projectId}/canon-proposals/${proposalId}/decide`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    }),
  listContinuity: (projectId: string) =>
    apiRequest<ContinuityFinding[]>(`/projects/${projectId}/continuity`),
  auditContinuity: (projectId: string) =>
    apiRequest<ContinuityFinding[]>(`/projects/${projectId}/continuity/audit`, {
      method: "POST",
    }),
  resolveContinuity: (
    projectId: string,
    findingId: string,
    resolution_status:
      | "confirmed_intentional"
      | "explanation_added"
      | "canon_updated"
      | "marked_unresolved"
      | "dismissed"
  ) =>
    apiRequest<ContinuityFinding>(`/projects/${projectId}/continuity/${findingId}`, {
      method: "PATCH",
      body: JSON.stringify({ resolution_status }),
    }),

  listBeats: (projectId: string) => apiRequest<SceneBeat[]>(`/projects/${projectId}/beats`),
  createBeat: (projectId: string, body: Partial<SceneBeat> & { title: string }) =>
    apiRequest<SceneBeat>(`/projects/${projectId}/beats`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateBeat: (projectId: string, beatId: string, body: Partial<SceneBeat>) =>
    apiRequest<SceneBeat>(`/projects/${projectId}/beats/${beatId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteBeat: (projectId: string, beatId: string) =>
    apiRequest<void>(`/projects/${projectId}/beats/${beatId}`, { method: "DELETE" }),
  promoteBeatToScene: (projectId: string, beatId: string) =>
    apiRequest<Scene>(`/projects/${projectId}/beats/${beatId}/promote`, {
      method: "POST",
    }),

  askAssistant: (
    projectId: string,
    body: {
      task_mode: TaskMode;
      prompt: string;
      context_pillar?: string;
      scene_id?: string | null;
      highlighted_text?: string | null;
      max_story_order?: number | null;
    }
  ) =>
    apiRequest<AssistantResponse>(`/projects/${projectId}/assistant/guide`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
