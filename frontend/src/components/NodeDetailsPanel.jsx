import React, { useState, useEffect } from 'react';
import { X, Edit2, Trash2, Check, User, Users, Briefcase, Activity, ShieldAlert, Link as LinkIcon, Plus, Trash } from 'lucide-react';
import { API_BASE, deleteNode, deleteRelationship, deleteRelationshipById, createRelationship } from '../services/api';

const NodeDetailsPanel = ({ node, onClose, onUpdate, onDelete }) => {
    const [details, setDetails] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [addingRel, setAddingRel] = useState(false);
    const [newRel, setNewRel] = useState({ target_id: '', type: 'COLLABORATES_WITH' });

    const fetchDetails = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API_BASE}/graph/node/${node.id}/`);
            if (!res.ok) throw new Error('Failed to load node details');
            const data = await res.json();
            setDetails(data);

            setEditForm({
                name: data.label,
                telegram: data.properties.telegram || '',
                role: data.properties.role || '',
                team: data.properties.team || '',
                department: data.properties.department || ''
            });
        } catch (err) {
            console.error(err);
            setError('Could not load node details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!node) return;
        fetchDetails();
        setIsEditing(false);
        setAddingRel(false);
    }, [node]);

    const handleSave = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/manage/node/${node.id}/`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: node.group,
                    properties: editForm
                })
            });

            if (res.ok) {
                onUpdate();
                setIsEditing(false);
                fetchDetails(); // Refresh full details
            } else {
                setError('Failed to update node.');
            }
        } catch (err) {
            console.error(err);
            setError('Error updating node.');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteRel = async (relId, targetId, relType, direction) => {
        setLoading(true);
        try {
            // Prefer by relationship id when available for precise deletes
            if (relId !== null && relId !== undefined) {
                await deleteRelationshipById(relId);
            } else {
                await deleteRelationship(node.id, targetId, relType);
            }
            // When removing a team member (Team -[HAS_MEMBER]-> Person), also delete the Person node so they don't remain as orphans
            if (node.group === 'Team' && relType === 'HAS_MEMBER' && direction === 'out' && targetId != null) {
                await deleteNode(targetId);
            }
            await fetchDetails();
            onUpdate();
        } catch (err) {
            setError('Failed to delete relationship.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddRel = async () => {
        if (!newRel.target_id) return;
        setLoading(true);
        try {
            await createRelationship(node.id, newRel.target_id, newRel.type);
            setAddingRel(false);
            await fetchDetails();
            onUpdate();
        } catch (err) {
            setError('Failed to create relationship.');
        } finally {
            setLoading(false);
        }
    };

    if (!node) return null;

    const getIcon = () => {
        if (node.group === 'Person') return <User className="h-6 w-6 text-slate-600" />;
        if (node.group === 'Team') return <Users className="h-6 w-6 text-blue-600" />;
        return <Briefcase className="h-6 w-6 text-purple-600" />;
    };

    return (
        <div className="absolute right-0 top-0 h-full w-96 bg-white dark:bg-slate-950 border-l shadow-2xl z-30 flex flex-col transition-transform transform translate-x-0">
            <div className="p-4 border-b flex items-center justify-between bg-slate-50 dark:bg-slate-900">
                <div className="flex items-center gap-2 font-semibold text-lg">
                    {getIcon()}
                    <span>{node.group} Details</span>
                </div>
                <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition-colors">
                    <X className="h-5 w-5" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-0">
                {loading && !details && (
                    <div className="flex items-center justify-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                )}

                {error && (
                    <div className="p-4 bg-red-50 text-red-600 text-sm flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4" /> {error}
                    </div>
                )}

                {details && (
                    <div className="space-y-6 p-6">
                        {/* Header Section */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Name</label>
                            {isEditing ? (
                                <input
                                    className="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editForm.name}
                                    onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                                />
                            ) : (
                                <div className="text-xl font-bold text-slate-900 dark:text-slate-100">{details.label}</div>
                            )}
                        </div>

                        {/* Person Specific Fields */}
                        {node.group === 'Person' && (
                            <div className="grid gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border">
                                <div>
                                    <label className="text-xs font-semibold text-slate-500 uppercase">Telegram ID</label>
                                    {isEditing ? (
                                        <input
                                            className="w-full mt-1 px-2 py-1 border rounded text-sm"
                                            value={editForm.telegram}
                                            placeholder="@username"
                                            onChange={e => setEditForm({ ...editForm, telegram: e.target.value })}
                                        />
                                    ) : (
                                        <div className="text-sm font-medium text-blue-600">
                                            {details.properties.telegram || 'N/A'}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Connections List */}
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="text-sm font-semibold flex items-center gap-2">
                                    <LinkIcon className="h-4 w-4" /> Active Connections
                                </h4>
                                <button
                                    onClick={() => setAddingRel(!addingRel)}
                                    className="p-1 hover:bg-slate-100 rounded text-blue-600"
                                    title="Add Connection"
                                >
                                    <Plus className="h-4 w-4" />
                                </button>
                            </div>

                            {addingRel && (
                                <div className="mb-4 p-3 bg-blue-50 dark:bg-slate-900 rounded-lg border border-blue-100 flex flex-col gap-2">
                                    <select
                                        className="w-full p-1 text-xs border rounded"
                                        value={newRel.target_id}
                                        onChange={e => setNewRel({ ...newRel, target_id: e.target.value })}
                                    >
                                        <option value="">Select Target...</option>
                                        {details.potential_targets?.map(t => (
                                            <option key={t.id} value={t.id}>{t.label} ({t.group})</option>
                                        ))}
                                    </select>
                                    <select
                                        className="w-full p-1 text-xs border rounded"
                                        value={newRel.type}
                                        onChange={e => setNewRel({ ...newRel, type: e.target.value })}
                                    >
                                        <option value="COLLABORATES_WITH">Collaborates With</option>
                                        <option value="REPORTS_TO">Reports To</option>
                                        <option value="OWNS_DOMAIN">Owns Domain</option>
                                        <option value="HAS_TEAM">Has Team (Dept {'->'} Team)</option>
                                        <option value="ASSIGNED_TO">Assigned To (Person {'->'} Team)</option>
                                    </select>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={handleAddRel}
                                            className="flex-1 bg-blue-600 text-white text-xs py-1 rounded"
                                        >
                                            Connect
                                        </button>
                                        <button
                                            onClick={() => setAddingRel(false)}
                                            className="flex-1 bg-white border text-xs py-1 rounded"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                {details.connections?.map((rel, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-xs p-2 bg-slate-50 dark:bg-slate-900 rounded border border-transparent hover:border-slate-200">
                                        <div className="flex flex-col">
                                            <span className="font-medium text-slate-900 dark:text-slate-100">{rel.label}</span>
                                            <span className="text-[10px] text-slate-500 uppercase">
                                                {rel.direction === 'out' ? '→' : '←'} {rel.type.replace(/_/g, ' ')} ({rel.group})
                                            </span>
                                        </div>
                                        {(rel.rel_id !== undefined || rel.direction === 'out') && (
                                            <button
                                                onClick={() => handleDeleteRel(rel.rel_id, rel.target_id, rel.type, rel.direction)}
                                                className="p-1 text-red-500 hover:bg-red-50 rounded"
                                            >
                                                <Trash className="h-3 w-3" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                                {(!details.connections || details.connections.length === 0) && (
                                    <div className="text-center text-xs text-slate-400 py-4 italic">No active connections.</div>
                                )}
                            </div>
                        </div>

                        {/* Relationship Counts (Stats) */}
                        <div>
                            <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                <Activity className="h-4 w-4" /> Connection Types
                            </h4>
                            <div className="grid grid-cols-2 gap-3">
                                {Object.entries(details.relationship_counts || {}).map(([type, count]) => (
                                    <div key={type} className="bg-white border rounded p-2 text-center shadow-sm">
                                        <div className="text-lg font-bold text-slate-800">{count}</div>
                                        <div className="text-[10px] text-slate-500 uppercase truncate" title={type}>{type.replace(/_/g, ' ')}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="p-4 border-t bg-slate-50 dark:bg-slate-900 flex gap-2">
                {isEditing ? (
                    <>
                        <button
                            onClick={() => setIsEditing(false)}
                            className="flex-1 px-3 py-2 text-sm font-medium border rounded hover:bg-slate-100"
                            disabled={loading}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            className="flex-1 px-3 py-2 text-sm font-medium bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center justify-center gap-2"
                            disabled={loading}
                        >
                            <Check className="h-4 w-4" /> Save
                        </button>
                    </>
                ) : (
                    <>
                        <button
                            onClick={() => setIsEditing(true)}
                            className="flex-1 px-3 py-2 text-sm font-medium bg-blue-50 text-blue-700 border border-blue-200 rounded hover:bg-blue-100 flex items-center justify-center gap-2"
                        >
                            <Edit2 className="h-4 w-4" /> Edit
                        </button>
                        <button
                            onClick={() => onDelete(node.id)}
                            className="flex-1 px-3 py-2 text-sm font-medium bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100 flex items-center justify-center gap-2"
                        >
                            <Trash2 className="h-4 w-4" /> Delete
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default NodeDetailsPanel;
