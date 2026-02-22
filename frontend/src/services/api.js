function normalizeApiBase(raw) {
    const trimmed = String(raw || '').trim().replace(/\/+$/, '');
    if (!trimmed) return 'http://localhost:8001/api';
    return /\/api$/.test(trimmed) ? trimmed : `${trimmed}/api`;
}

export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL || 'http://localhost:8001');

export const fetchGraphData = async () => {
    const response = await fetch(`${API_BASE}/graph/structure/`);
    if (!response.ok) throw new Error('Failed to fetch graph data');
    return response.json();
};

export const fetchSmartMentions = async (domain, issueType) => {
    const params = new URLSearchParams({ domain, issue_type: issueType });
    const response = await fetch(`${API_BASE}/intelligence/mention/?${params}`);
    if (!response.ok) throw new Error('Failed to fetch suggestions');
    return response.json();
};

export const fetchHealth = async () => {
    try {
        const response = await fetch(`${API_BASE}/health/`);
        return response.ok;
    } catch (e) {
        return false;
    }
};

export const fetchFocusedGraph = async (query, scope = 'team') => {
    const params = new URLSearchParams({ q: query, scope });
    const response = await fetch(`${API_BASE}/graph/search/?${params}`);
    if (!response.ok) throw new Error('Failed to fetch focused graph');
    return response.json();
};

export const deleteNode = async (nodeId) => {
    console.log(`[API] Deleting node: ${nodeId} at ${API_BASE}/manage/node/${nodeId}/`);
    const response = await fetch(`${API_BASE}/manage/node/${nodeId}/`, {
        method: 'DELETE'
    });
    if (!response.ok) {
        const errorText = await response.text();
        console.error(`[API] Delete failed: ${response.status}`, errorText);
        throw new Error(`Failed to delete node: ${response.status}`);
    }
    return response.json();
};

export const createRelationship = async (sourceId, targetId, type) => {
    const response = await fetch(`${API_BASE}/manage/relationship/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_id: sourceId, target_id: targetId, type })
    });
    if (!response.ok) throw new Error('Failed to create relationship');
    return response.json();
};

export const deleteRelationship = async (sourceId, targetId, type) => {
    const params = new URLSearchParams({ source_id: sourceId, target_id: targetId, type });
    const response = await fetch(`${API_BASE}/manage/relationship/?${params}`, {
        method: 'DELETE'
    });
    if (!response.ok) throw new Error('Failed to delete relationship');
    return response.json();
};

export const deleteRelationshipById = async (relationshipId) => {
    const response = await fetch(`${API_BASE}/manage/relationship/${relationshipId}/`, {
        method: 'DELETE'
    });
    if (!response.ok) throw new Error('Failed to delete relationship');
    return response.json();
};

export const updateRelationshipById = async (relationshipId, properties) => {
    const response = await fetch(`${API_BASE}/manage/relationship/${relationshipId}/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ properties: properties || {} })
    });
    if (!response.ok) throw new Error('Failed to update relationship');
    return response.json();
};
