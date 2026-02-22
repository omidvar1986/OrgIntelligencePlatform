import React, { useEffect, useMemo, useState } from 'react';
import { X, Link as LinkIcon, Trash2, Edit2, Check, ShieldAlert } from 'lucide-react';
import { deleteRelationship, deleteRelationshipById, updateRelationshipById } from '../services/api';

const getEndpoint = (v) => (typeof v === 'object' && v !== null ? v : { id: v });

const RelationshipDetailsPanel = ({ link, onClose, onUpdate }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [jsonText, setJsonText] = useState('{\n}');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const source = useMemo(() => getEndpoint(link?.source), [link]);
    const target = useMemo(() => getEndpoint(link?.target), [link]);
    const relId = link?.id;

    useEffect(() => {
        if (!link) return;
        setIsEditing(false);
        setError(null);
        try {
            setJsonText(JSON.stringify(link.properties || {}, null, 2));
        } catch {
            setJsonText('{\n}');
        }
    }, [link]);

    const handleDelete = async () => {
        setLoading(true);
        setError(null);
        try {
            if (relId !== null && relId !== undefined) {
                await deleteRelationshipById(relId);
            } else {
                await deleteRelationship(source.id, target.id, link.type);
            }
            onUpdate?.();
            onClose?.();
        } catch (e) {
            setError('Failed to delete relationship.');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        setError(null);
        try {
            const parsed = jsonText?.trim() ? JSON.parse(jsonText) : {};
            if (relId === null || relId === undefined) {
                throw new Error('Relationship id missing');
            }
            await updateRelationshipById(relId, parsed);
            setIsEditing(false);
            onUpdate?.();
        } catch (e) {
            setError('Invalid JSON or failed to update relationship.');
        } finally {
            setLoading(false);
        }
    };

    if (!link) return null;

    return (
        <div className="absolute right-0 top-0 h-full w-96 bg-white dark:bg-slate-950 border-l shadow-2xl z-30 flex flex-col">
            <div className="p-4 border-b flex items-center justify-between bg-slate-50 dark:bg-slate-900">
                <div className="flex items-center gap-2 font-semibold text-lg">
                    <LinkIcon className="h-5 w-5 text-slate-700" />
                    <span>Relationship</span>
                </div>
                <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition-colors">
                    <X className="h-5 w-5" />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {error && (
                    <div className="p-3 bg-red-50 text-red-700 text-sm flex items-center gap-2 rounded border border-red-200">
                        <ShieldAlert className="h-4 w-4" /> {error}
                    </div>
                )}

                <div className="space-y-1">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Type</div>
                    <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {String(link.type || '').replace(/_/g, ' ') || 'Unknown'}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="p-3 rounded border bg-slate-50 dark:bg-slate-900">
                        <div className="text-[10px] uppercase text-slate-500">Source</div>
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate" title={source.label || source.id}>
                            {source.label || `#${source.id}`}
                        </div>
                    </div>
                    <div className="p-3 rounded border bg-slate-50 dark:bg-slate-900">
                        <div className="text-[10px] uppercase text-slate-500">Target</div>
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate" title={target.label || target.id}>
                            {target.label || `#${target.id}`}
                        </div>
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Metadata (JSON)</div>
                        {relId !== null && relId !== undefined && (
                            <div className="text-[10px] text-slate-400">rel #{relId}</div>
                        )}
                    </div>
                    {isEditing ? (
                        <textarea
                            className="w-full min-h-[220px] font-mono text-xs p-3 rounded border bg-white dark:bg-slate-950"
                            value={jsonText}
                            onChange={(e) => setJsonText(e.target.value)}
                            spellCheck={false}
                        />
                    ) : (
                        <pre className="w-full min-h-[220px] text-xs p-3 rounded border bg-slate-50 dark:bg-slate-900 overflow-auto">
                            {jsonText}
                        </pre>
                    )}
                </div>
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
                            disabled={loading}
                        >
                            <Edit2 className="h-4 w-4" /> Edit
                        </button>
                        <button
                            onClick={handleDelete}
                            className="flex-1 px-3 py-2 text-sm font-medium bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100 flex items-center justify-center gap-2"
                            disabled={loading}
                        >
                            <Trash2 className="h-4 w-4" /> Delete
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default RelationshipDetailsPanel;

