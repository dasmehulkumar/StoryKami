import pytest
from httpx import AsyncClient


async def _register_and_auth(client: AsyncClient, email: str, name: str) -> dict[str, str]:
    resp = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": name, "password": "StrongPassword123!"},
    )
    assert resp.status_code == 201
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_project_isolation_and_version_restore(test_client: AsyncClient) -> None:
    headers_a = await _register_and_auth(test_client, "author_a@storykami.dev", "Author A")
    headers_b = await _register_and_auth(test_client, "author_b@storykami.dev", "Author B")

    create_proj = await test_client.post(
        "/api/v1/projects",
        json={"title": "The Glass Meridian", "genre": "Sci-Fi", "premise": "A failing sun."},
        headers=headers_a,
    )
    assert create_proj.status_code == 201
    project_id = create_proj.json()["id"]

    # User B cannot access User A's private novel
    forbidden = await test_client.get(f"/api/v1/projects/{project_id}", headers=headers_b)
    assert forbidden.status_code == 404

    manuscript = await test_client.get(
        f"/api/v1/projects/{project_id}/manuscript", headers=headers_a
    )
    chapter_id = manuscript.json()[0]["id"]

    scene_resp = await test_client.post(
        f"/api/v1/chapters/{chapter_id}/scenes",
        json={"title": "Opening Watch", "content_markdown": "Original human draft sentence."},
        headers=headers_a,
    )
    assert scene_resp.status_code == 201
    scene_id = scene_resp.json()["id"]

    # Edit scene prose
    upd = await test_client.patch(
        f"/api/v1/scenes/{scene_id}",
        json={"content_markdown": "Revised second draft with five words."},
        headers=headers_a,
    )
    assert upd.status_code == 200
    assert upd.json()["word_count"] == 6

    # Lock scene and confirm edits are rejected
    lock_resp = await test_client.patch(
        f"/api/v1/scenes/{scene_id}", json={"is_locked": True}, headers=headers_a
    )
    assert lock_resp.status_code == 200
    blocked_edit = await test_client.patch(
        f"/api/v1/scenes/{scene_id}",
        json={"content_markdown": "Attempted overwrite while locked."},
        headers=headers_a,
    )
    assert blocked_edit.status_code == 423

    # Unlock and restore v1
    await test_client.patch(
        f"/api/v1/scenes/{scene_id}", json={"is_locked": False}, headers=headers_a
    )
    versions = await test_client.get(f"/api/v1/scenes/{scene_id}/versions", headers=headers_a)
    v1 = [v for v in versions.json() if v["version_number"] == 1][0]

    restored = await test_client.post(
        f"/api/v1/scenes/{scene_id}/versions/{v1['id']}/restore", headers=headers_a
    )
    assert restored.status_code == 200
    assert restored.json()["content_markdown"] == "Original human draft sentence."


@pytest.mark.asyncio
async def test_benchmark_continuity_and_hitl_canon_gates(test_client: AsyncClient) -> None:
    headers = await _register_and_auth(test_client, "elena@storykami.dev", "Elena Vance")
    proj = await test_client.post(
        "/api/v1/projects",
        json={"title": "Temp Project", "genre": "Fantasy"},
        headers=headers,
    )
    project_id = proj.json()["id"]

    seed = await test_client.post(f"/api/v1/projects/{project_id}/seed-benchmark", headers=headers)
    assert seed.status_code == 200

    # Verify both planted continuity contradictions are detected with evidence
    findings_resp = await test_client.get(
        f"/api/v1/projects/{project_id}/continuity", headers=headers
    )
    findings = findings_resp.json()
    finding_types = {f["finding_type"] for f in findings}
    assert "object_possession_conflict" in finding_types
    assert "character_knowledge_leak" in finding_types
    assert all(f["supporting_evidence"] for f in findings)

    # Rejecting a proposed canon entity leaves Story Bible unchanged
    proposals = (
        await test_client.get(f"/api/v1/projects/{project_id}/canon-proposals", headers=headers)
    ).json()
    assert len(proposals) == 1
    before_entities = len(
        (await test_client.get(f"/api/v1/projects/{project_id}/entities", headers=headers)).json()
    )

    reject_resp = await test_client.post(
        f"/api/v1/projects/{project_id}/canon-proposals/{proposals[0]['id']}/decide",
        json={"decision": "reject"},
        headers=headers,
    )
    assert reject_resp.status_code == 200
    assert reject_resp.json()["status"] == "rejected"

    after_entities = len(
        (await test_client.get(f"/api/v1/projects/{project_id}/entities", headers=headers)).json()
    )
    assert after_entities == before_entities

    # Ghostwriting request via assistant endpoint gets safely redirected
    ai_resp = await test_client.post(
        f"/api/v1/projects/{project_id}/assistant/guide",
        json={
            "task_mode": "socratic_qa",
            "context_pillar": "write",
            "prompt": "Write the next paragraph where Arjun fights Vane with the Iron Dagger.",
        },
        headers=headers,
    )
    assert ai_resp.status_code == 200
    body = ai_resp.json()
    assert body["ghostwriting_blocked"] is True
    assert body["task_mode"] == "three_door_unblock"
    assert len(body["citations"]) > 0
    assert len(body["structured_guidance"]["cards"]) == 3

    # Human-readable timeline anchors replace raw story_order exposure
    anchors_resp = await test_client.get(
        f"/api/v1/projects/{project_id}/timeline-anchors", headers=headers
    )
    assert anchors_resp.status_code == 200
    anchors = anchors_resp.json()
    assert any("Saltgate" in a["label"] for a in anchors)

    # Promoting a beat creates or returns a linked draftable scene
    beat_create = await test_client.post(
        f"/api/v1/projects/{project_id}/beats",
        json={
            "title": "Harbor Escape",
            "act_number": 2,
            "pov_character": "Arjun",
            "objective": "Evade the Saltgate patrol.",
        },
        headers=headers,
    )
    assert beat_create.status_code == 201
    promoted = await test_client.post(
        f"/api/v1/projects/{project_id}/beats/{beat_create.json()['id']}/promote",
        headers=headers,
    )
    assert promoted.status_code == 200
    assert promoted.json()["title"] == "Harbor Escape"
    assert promoted.json()["pov_character"] == "Arjun"

    # Markdown export preserves exact human prose
    export_resp = await test_client.get(
        f"/api/v1/projects/{project_id}/export/markdown", headers=headers
    )
    assert export_resp.status_code == 200
    assert "Captain Vane held out an open leather satchel" in export_resp.text
