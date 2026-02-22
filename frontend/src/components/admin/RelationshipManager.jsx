import React, { useEffect, useMemo, useState } from 'react';
import { Link2, RefreshCw, Trash2, ArrowRightLeft, Loader2 } from 'lucide-react';
import { API_BASE, deleteRelationshipById, fetchGraphData } from '../../services/api';

export default function RelationshipManager({ directories = [], teams = [], people = [], onUpdated }) {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState(null);

    // Reassign forms
    const [moveTeamId, setMoveTeamId] = useState('');
    const [moveTeamDirectory, setMoveTeamDirectory] = useState('');
    const [movePersonId, setMovePersonId] = useState('');
    const [movePersonTeamId, setMovePersonTeamId] = useState('');

    // Relationship list
    const [graph, setGraph] = useState({ nodes: [], links: [] });
    const [relsLoading, setRelsLoading] = useState(false);

    const nodeById = useMemo(() => {
        const m = new Map();
        (graph.nodes || []).forEach((n) => m.set(n.id, n));
        return m;
    }, [graph.nodes]);

    const reloadRels = async () => {
        setRelsLoading(true);
        try {
            const g = await fetchGraphData();
            setGraph(g);
        } catch (e) {
            setStatus({ type: 'error', message: 'Failed to load relationships.' });
        } finally {
            setRelsLoading(false);
        }
    };

    useEffect(() => {
        reloadRels();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const updateNode = async (nodeType, nodeId, properties) => {
        const res = await fetch(`${API_BASE}/manage/node/${nodeId}/`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: nodeType, properties })
        });
        if (!res.ok) throw new Error('Failed to update node');
        return res.json();
    };

    const handleMoveTeam = async () => {
        if (!moveTeamId || !moveTeamDirectory) return;
        setLoading(true);
        setStatus(null);
        try {
            await updateNode('Team', parseInt(moveTeamId, 10), { directory: moveTeamDirectory });
            setStatus({ type: 'success', message: 'Team moved successfully.' });
            setMoveTeamId('');
            setMoveTeamDirectory('');
            await reloadRels();
            onUpdated?.();
        } catch (e) {
            setStatus({ type: 'error', message: e.message || 'Failed to move team.' });
        } finally {
            setLoading(false);
        }
    };

    const handleMovePerson = async () => {
        if (!movePersonId || !movePersonTeamId) return;
        setLoading(true);
        setStatus(null);
        try {
            // Also pass directory (optional) so backend can keep team under a directory if needed
            const selectedTeam = teams.find((t) => String(t.id) === String(movePersonTeamId));
            await updateNode('Person', parseInt(movePersonId, 10), {
                team_id: parseInt(movePersonTeamId, 10),
                directory: selectedTeam?.directory
            });
            setStatus({ type: 'success', message: 'Person moved successfully.' });
            setMovePersonId('');
            setMovePersonTeamId('');
            await reloadRels();
            onUpdated?.();
        } catch (e) {
            setStatus({ type: 'error', message: e.message || 'Failed to move person.' });
        } finally {
            setLoading(false);
        }
    };

    const deletableLinks = useMemo(() => {
        const links = graph.links || [];
        return links.filter((l) => ['HAS_DIRECTORY', 'HAS_TEAM', 'HAS_MEMBER', 'ASSIGNED_TO'].includes(l.type));
    }, [graph.links]);

    const deleteRel = async (relId) => {
        if (!relId) return;
        setLoading(true);
        setStatus(null);
        try {
            await deleteRelationshipById(relId);
            setStatus({ type: 'success', message: 'Relationship deleted.' });
            await reloadRels();
            onUpdated?.();
        } catch (e) {
            setStatus({ type: 'error', message: e.message || 'Failed to delete relationship.' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 border rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4 pb-2 border-b">
                    <div className="flex items-center gap-3">
                        <Link2 className="h-6 w-6 text-blue-600" />
                        <h3 className="text-xl font-bold">Relationship Manager</h3>
                    </div>
                    <button
                        type="button"
                        onClick={reloadRels}
                        className="px-3 py-2 text-sm font-semibold rounded-xl border hover:bg-slate-50 flex items-center gap-2"
                        disabled={relsLoading}
                    >
                        {relsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        Refresh
                    </button>
                </div>

                {status && (
                    <div
                        className={`mb-4 p-3 rounded-xl text-sm font-medium border ${
                            status.type === 'success'
                                ? 'bg-green-50 text-green-800 border-green-200'
                                : 'bg-red-50 text-red-800 border-red-200'
                        }`}
                    >
                        {status.message}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="p-4 rounded-2xl border bg-slate-50 dark:bg-slate-950">
                        <div className="flex items-center gap-2 font-bold mb-3">
                            <ArrowRightLeft className="h-4 w-4 text-slate-600" />
                            Move Team → Directory
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <select
                                className="h-11 bg-white dark:bg-slate-900 border rounded-xl px-3 text-sm"
                                value={moveTeamId}
                                onChange={(e) => setMoveTeamId(e.target.value)}
                            >
                                <option value="">Select team…</option>
                                {teams.map((t) => (
                                    <option key={t.id} value={String(t.id)}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                className="h-11 bg-white dark:bg-slate-900 border rounded-xl px-3 text-sm"
                                value={moveTeamDirectory}
                                onChange={(e) => setMoveTeamDirectory(e.target.value)}
                            >
                                <option value="">Select directory…</option>
                                {directories.map((d) => (
                                    <option key={d.id || d} value={d.name || d}>
                                        {d.name || d}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={handleMoveTeam}
                            disabled={loading || !moveTeamId || !moveTeamDirectory}
                            className="mt-3 w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-50"
                        >
                            Move Team
                        </button>
                    </div>

                    <div className="p-4 rounded-2xl border bg-slate-50 dark:bg-slate-950">
                        <div className="flex items-center gap-2 font-bold mb-3">
                            <ArrowRightLeft className="h-4 w-4 text-slate-600" />
                            Move Person → Team
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <select
                                className="h-11 bg-white dark:bg-slate-900 border rounded-xl px-3 text-sm"
                                value={movePersonId}
                                onChange={(e) => setMovePersonId(e.target.value)}
                            >
                                <option value="">Select person…</option>
                                {people.map((p) => (
                                    <option key={p.id} value={String(p.id)}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                className="h-11 bg-white dark:bg-slate-900 border rounded-xl px-3 text-sm"
                                value={movePersonTeamId}
                                onChange={(e) => setMovePersonTeamId(e.target.value)}
                            >
                                <option value="">Select team…</option>
                                {teams.map((t) => (
                                    <option key={t.id} value={String(t.id)}>
                                        {t.name} {t.directory ? `(${t.directory})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={handleMovePerson}
                            disabled={loading || !movePersonId || !movePersonTeamId}
                            className="mt-3 w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-50"
                        >
                            Move Person
                        </button>
                    </div>
                </div>

                <div className="mt-6">
                    <div className="flex items-center justify-between mb-2">
                        <div className="font-bold">Delete wrong relationships</div>
                        <div className="text-xs text-slate-500">Showing: HAS_DIRECTORY, HAS_TEAM, HAS_MEMBER, ASSIGNED_TO</div>
                    </div>
                    <div className="max-h-[420px] overflow-auto border rounded-2xl bg-white dark:bg-slate-950">
                        <table className="min-w-full text-sm">
                            <thead className="sticky top-0 bg-white dark:bg-slate-950 border-b text-slate-500">
                                <tr>
                                    <th className="py-2 px-3 text-left">Type</th>
                                    <th className="py-2 px-3 text-left">From</th>
                                    <th className="py-2 px-3 text-left">To</th>
                                    <th className="py-2 px-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {deletableLinks.map((l) => {
                                    const s = nodeById.get(typeof l.source === 'object' ? l.source.id : l.source);
                                    const t = nodeById.get(typeof l.target === 'object' ? l.target.id : l.target);
                                    return (
                                        <tr key={l.id} className="border-b last:border-b-0">
                                            <td className="py-2 px-3 font-medium">{l.type}</td>
                                            <td className="py-2 px-3">{s?.label || `#${l.source}`}</td>
                                            <td className="py-2 px-3">{t?.label || `#${l.target}`}</td>
                                            <td className="py-2 px-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => deleteRel(l.id)}
                                                    className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                                                    disabled={loading}
                                                >
                                                    <Trash2 className="h-4 w-4" /> Delete
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {deletableLinks.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="py-10 text-center text-slate-500">
                                            No relationships found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

