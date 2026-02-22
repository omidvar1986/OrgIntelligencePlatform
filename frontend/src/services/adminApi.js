import { API_BASE } from './api';

export async function fetchAdminOptions() {
    const res = await fetch(`${API_BASE}/admin/options/`);
    if (!res.ok) throw new Error('Failed to fetch admin options');
    return res.json();
}

export async function fetchAdminNodes(type = 'all') {
    const params = new URLSearchParams({ type });
    const res = await fetch(`${API_BASE}/admin/nodes/?${params}`);
    if (!res.ok) throw new Error('Failed to fetch admin nodes');
    return res.json();
}

export async function createAdminNode(payload) {
    const res = await fetch(`${API_BASE}/admin/node/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {})
    });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'Failed to create node');
    }
    return res.json();
}

export async function fetchOrgStructure() {
    const res = await fetch(`${API_BASE}/organization/structure/`);
    if (!res.ok) throw new Error('Failed to fetch org structure');
    return res.json();
}

export async function assignTeamToDept(departmentId, teamId) {
    const res = await fetch(`${API_BASE}/organization/assign-team/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ department_id: departmentId, team_id: teamId })
    });
    if (!res.ok) throw new Error('Failed to assign team');
    return res.json();
}

export async function removeTeamFromDept(teamId) {
    const res = await fetch(`${API_BASE}/organization/remove-team/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ team_id: teamId })
    });
    if (!res.ok) throw new Error('Failed to remove team');
    return res.json();
}

export async function clearAllData() {
    const res = await fetch(`${API_BASE}/admin/clear-data/`, {
        method: 'POST'
    });
    if (!res.ok) throw new Error('Failed to clear data');
    return res.json();
}

export async function seedDirectoryData(rows) {
    const res = await fetch(`${API_BASE}/admin/seed-directory-data/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rows || [])
    });
    if (!res.ok) throw new Error('Failed to seed data');
    return res.json();
}

export async function createRelationship(sourceId, targetId, type) {
    const res = await fetch(`${API_BASE}/manage/relationship/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_id: sourceId, target_id: targetId, type })
    });
    if (!res.ok) throw new Error('Failed to create relationship');
    return res.json();
}
