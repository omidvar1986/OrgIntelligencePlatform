/**
 * Centralized color resolution for graph nodes.
 * Color is determined ONLY by: Node Type, Parent Directory (for Teams), Role (for Persons).
 * No creation-method dependency. Safe neutral fallbacks (no green).
 */

// ---------- Palette (do not change) ----------
const ORGANIZATION_COLOR = '#CDB4DB';
const DIRECTORY_COLORS = {
    'Exchange': '#FFADAD',
    'Blockchain': '#A0C4FF',
    'Nobifi': '#B5EAD7',
    'default': '#E0E0E0'
};
const TEAM_COLOR_BY_DIRECTORY = {
    '#FFADAD': '#FF8A8A',
    '#A0C4FF': '#7DB3FF',
    '#B5EAD7': '#9FD9C4'
};
const TEAM_NEUTRAL = '#C0C0C0';
const PERSON_FILL = '#D3D3D3';
const ROLE_BORDER_COLORS = {
    'Software Engineer': '#10b981',
    'QA': '#f97316',
    'Tech Lead': '#06b6d4',
    'TLM': '#8b5cf6',
    'Product Manager': '#3b82f6',
    'Product Designer': '#ec4899',
    'DevOps': '#ef4444',
    'default': '#6b7280'
};
const NEUTRAL_FALLBACK = '#6b7280';
const NODE_FILL_NEUTRAL = '#E0E0E0';

function getTeamShade(directoryName) {
    const base = DIRECTORY_COLORS[directoryName] || DIRECTORY_COLORS.default;
    return TEAM_COLOR_BY_DIRECTORY[base] || TEAM_NEUTRAL;
}

/**
 * Resolve fill and optional border color for a graph node.
 * @param {Object} node - Graph node { id, group, label, role?, ... }
 * @param {Object} context - { directoryByTeamId: Map, nodes: Array } for resolving Team parent
 * @returns {{ fill: string, border?: string }}
 */
export function resolveNodeColor(node, context = {}) {
    const { directoryByTeamId = new Map(), nodes = [] } = context;
    const group = node?.group;

    if (group === 'Organization') {
        return { fill: ORGANIZATION_COLOR };
    }

    if (group === 'Directory') {
        const fill = DIRECTORY_COLORS[node?.label] ?? DIRECTORY_COLORS.default;
        return { fill };
    }

    if (group === 'Team') {
        const dirId = directoryByTeamId.get(node?.id);
        const dirNode = nodes.find(n => n.id === dirId);
        const dirName = dirNode?.label ?? '';
        if (!dirName && (directoryByTeamId.size > 0 || nodes.length > 0)) {
            console.warn('[colorResolver] Team has no parent directory resolved:', node?.label ?? node?.id);
        }
        const fill = dirName ? getTeamShade(dirName) : TEAM_NEUTRAL;
        return { fill };
    }

    if (group === 'Person') {
        const roleKey = node?.role === 'QA Engineer' ? 'QA' : node?.role;
        const border = ROLE_BORDER_COLORS[roleKey] ?? ROLE_BORDER_COLORS.default;
        return { fill: PERSON_FILL, border };
    }

    return { fill: NODE_FILL_NEUTRAL };
}

/**
 * Get role border color for legend or other UI. Use this instead of reading ROLE_BORDER_COLORS directly.
 */
export function getRoleBorderColor(role) {
    const key = role === 'QA Engineer' ? 'QA' : role;
    return ROLE_BORDER_COLORS[key] ?? ROLE_BORDER_COLORS.default;
}

/**
 * Get person fill color (neutral) for legend or other UI.
 */
export function getPersonFillColor() {
    return PERSON_FILL;
}

export const COLOR_CONSTANTS = {
    ORGANIZATION_COLOR,
    DIRECTORY_COLORS,
    PERSON_FILL,
    ROLE_BORDER_COLORS,
    NEUTRAL_FALLBACK,
    NODE_FILL_NEUTRAL,
    LINK_COLOR: '#C0C0C0'
};
