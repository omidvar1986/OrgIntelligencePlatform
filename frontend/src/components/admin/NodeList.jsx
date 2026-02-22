import React, { useMemo, useState } from 'react';
import { Edit2, Trash2, X, FolderTree } from 'lucide-react';
import { API_BASE, deleteNode } from '../../services/api';
import PersonForm from './PersonForm';
import TeamForm from './TeamForm';
import DirectoryForm from './DirectoryForm';

const DEFAULT_DIRECTORIES = ['Exchange', 'Blockchain', 'Nobifi'];

export default function NodeList({ teams = [], people = [], directories = DEFAULT_DIRECTORIES, onRefresh }) {
    const [editing, setEditing] = useState(null); // { type: 'Person'|'Team'|'Directory', node: {...} }
    const [status, setStatus] = useState(null);
    const [activeTab, setActiveTab] = useState('people');

    const teamOptions = useMemo(() => teams || [], [teams]);

    const updateNode = async (nodeType, nodeId, properties) => {
        const res = await fetch(`${API_BASE}/manage/node/${nodeId}/`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: nodeType, properties })
        });
        if (!res.ok) throw new Error('Failed to update node');
        return res.json();
    };

    const handleDelete = async (nodeId) => {
        setStatus(null);
        try {
            await deleteNode(nodeId);
            setStatus({ type: 'success', message: 'Deleted.' });
            onRefresh?.();
        } catch (e) {
            setStatus({ type: 'error', message: 'Failed to delete.' });
        }
    };

    const closeModal = () => setEditing(null);

    const modal = editing ? (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-950 w-full max-w-lg rounded-xl border shadow-xl">
                <div className="p-4 border-b flex items-center justify-between">
                    <div className="font-semibold">Edit {editing.type}</div>
                    <button onClick={closeModal} className="p-1 hover:bg-slate-100 rounded">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <div className="p-6">
                    {editing.type === 'Person' ? (
                        <PersonForm
                            teams={teamOptions}
                            directories={directories}
                            submitLabel="Save Changes"
                            initialValues={{
                                name: editing.node.name,
                                role: editing.node.role,
                                telegram: editing.node.telegram,
                                team_ids: editing.node.team_ids ?? (editing.node.team_id != null ? [editing.node.team_id] : []),
                                directory: editing.node.directory || editing.node.department,
                                tag: editing.node.tag || ''
                            }}
                            onSubmit={async (values) => {
                                const team_ids = (values.team_ids || []).map((id) => parseInt(id, 10)).filter((n) => !Number.isNaN(n));
                                await updateNode('Person', editing.node.id, {
                                    name: values.name,
                                    role: values.role,
                                    telegram: values.telegram,
                                    team_ids: team_ids.length ? team_ids : null,
                                    directory: values.directory,
                                    tag: values.tag || null
                                });
                                closeModal();
                                setStatus({ type: 'success', message: 'Updated.' });
                                onRefresh?.();
                            }}
                        />
                    ) : editing.type === 'Team' ? (
                        <TeamForm
                            directories={directories}
                            submitLabel="Save Changes"
                            initialValues={{
                                name: editing.node.name,
                                directory: editing.node.directory || editing.node.department
                            }}
                            onSubmit={async (values) => {
                                await updateNode('Team', editing.node.id, {
                                    name: values.name,
                                    directory: values.directory
                                });
                                closeModal();
                                setStatus({ type: 'success', message: 'Updated.' });
                                onRefresh?.();
                            }}
                        />
                    ) : (
                        <DirectoryForm
                            submitLabel="Save Changes"
                            initialValues={{
                                name: editing.node.name
                            }}
                            onSubmit={async (values) => {
                                await updateNode('Directory', editing.node.id, {
                                    name: values.name
                                });
                                closeModal();
                                setStatus({ type: 'success', message: 'Updated.' });
                                onRefresh?.();
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
    ) : null;

    return (
        <div className="space-y-6">
            {status && (
                <div
                    className={`p-3 rounded border text-sm ${
                        status.type === 'success'
                            ? 'bg-green-50 text-green-800 border-green-200'
                            : 'bg-red-50 text-red-800 border-red-200'
                    }`}
                >
                    {status.message}
                </div>
            )}

            <div className="bg-card border rounded-xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">Manage Nodes</h3>
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                        <button
                            type="button"
                            onClick={() => setActiveTab('directories')}
                            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                                activeTab === 'directories' ? 'bg-white shadow text-blue-600' : 'text-slate-500'
                            }`}
                        >
                            <FolderTree className="h-4 w-4 inline mr-1" /> Directories
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('teams')}
                            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                                activeTab === 'teams' ? 'bg-white shadow text-blue-600' : 'text-slate-500'
                            }`}
                        >
                            Teams
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('people')}
                            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                                activeTab === 'people' ? 'bg-white shadow text-blue-600' : 'text-slate-500'
                            }`}
                        >
                            People
                        </button>
                    </div>
                </div>

                {activeTab === 'directories' ? (
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-slate-500 sticky top-0 bg-white dark:bg-slate-950">
                                <tr>
                                    <th className="py-2 pr-4">Name</th>
                                    <th className="py-2 pr-2 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {directories.map((d) => (
                                    <tr key={d.id || d} className="border-t">
                                        <td className="py-2 pr-4 font-medium">{d.name || d}</td>
                                        <td className="py-2 pr-2">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => setEditing({ type: 'Directory', node: d })}
                                                    className="px-2 py-1 rounded border hover:bg-slate-50 flex items-center gap-1"
                                                >
                                                    <Edit2 className="h-4 w-4" /> Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(d.id)}
                                                    className="px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 flex items-center gap-1"
                                                >
                                                    <Trash2 className="h-4 w-4" /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {directories.length === 0 && (
                                    <tr>
                                        <td colSpan={2} className="py-6 text-center text-slate-500">
                                            No directories found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                ) : activeTab === 'people' ? (
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-slate-500 sticky top-0 bg-white dark:bg-slate-950">
                                <tr>
                                    <th className="py-2 pr-4">Name</th>
                                    <th className="py-2 pr-4">Role</th>
                                    <th className="py-2 pr-4">Tag</th>
                                    <th className="py-2 pr-4">Team</th>
                                    <th className="py-2 pr-4">Directory</th>
                                    <th className="py-2 pr-4">Telegram</th>
                                    <th className="py-2 pr-2 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {people.map((p) => (
                                    <tr key={p.id} className="border-t">
                                        <td className="py-2 pr-4 font-medium">{p.name}</td>
                                        <td className="py-2 pr-4">{p.role || '-'}</td>
                                        <td className="py-2 pr-4">{p.tag || '—'}</td>
                                        <td className="py-2 pr-4">
                                            {Array.isArray(p.team_names) && p.team_names.length
                                                ? p.team_names.filter(Boolean).join(', ')
                                                : (p.team_name || '-')}
                                        </td>
                                        <td className="py-2 pr-4">{p.directory || p.department || '-'}</td>
                                        <td className="py-2 pr-4">{p.telegram || '-'}</td>
                                        <td className="py-2 pr-2">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => setEditing({ type: 'Person', node: p })}
                                                    className="px-2 py-1 rounded border hover:bg-slate-50 flex items-center gap-1"
                                                >
                                                    <Edit2 className="h-4 w-4" /> Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(p.id)}
                                                    className="px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 flex items-center gap-1"
                                                >
                                                    <Trash2 className="h-4 w-4" /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {people.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="py-6 text-center text-slate-500">
                                            No people found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="text-left text-slate-500 sticky top-0 bg-white dark:bg-slate-950">
                                <tr>
                                    <th className="py-2 pr-4">Name</th>
                                    <th className="py-2 pr-4">Directory</th>
                                    <th className="py-2 pr-2 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {teams.map((t) => (
                                    <tr key={t.id} className="border-t">
                                        <td className="py-2 pr-4 font-medium">{t.name}</td>
                                        <td className="py-2 pr-4">{t.directory || t.department || '-'}</td>
                                        <td className="py-2 pr-2">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => setEditing({ type: 'Team', node: t })}
                                                    className="px-2 py-1 rounded border hover:bg-slate-50 flex items-center gap-1"
                                                >
                                                    <Edit2 className="h-4 w-4" /> Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(t.id)}
                                                    className="px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 flex items-center gap-1"
                                                >
                                                    <Trash2 className="h-4 w-4" /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {teams.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="py-6 text-center text-slate-500">
                                            No teams found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {modal}
        </div>
    );
}
