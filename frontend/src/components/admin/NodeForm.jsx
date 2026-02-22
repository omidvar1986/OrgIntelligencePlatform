import React, { useState } from 'react';
import { User, Users, FolderTree } from 'lucide-react';
import PersonForm from './PersonForm';
import TeamForm from './TeamForm';
import DirectoryForm from './DirectoryForm';
import { createAdminNode } from '../../services/adminApi';

const DEFAULT_DIRECTORIES = ['Exchange', 'Blockchain', 'Nobifi'];

export default function NodeForm({ teams = [], directories = DEFAULT_DIRECTORIES, onCreated }) {
    const [nodeType, setNodeType] = useState('Person');
    const [status, setStatus] = useState(null);

    const handleCreateDirectory = async (values) => {
        setStatus(null);
        try {
            const res = await createAdminNode({ type: 'Directory', ...values });
            setStatus({ type: 'success', message: `Directory "${values.name}" created successfully.` });
            onCreated?.(res);
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        }
    };

    const handleCreateTeam = async (values) => {
        setStatus(null);
        try {
            const res = await createAdminNode({ type: 'Team', ...values });
            setStatus({ type: 'success', message: `Team "${values.name}" created successfully.` });
            onCreated?.(res);
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        }
    };

    const handleCreatePerson = async (values) => {
        setStatus(null);
        try {
            const team_ids = (values.team_ids || []).map((id) => parseInt(id, 10)).filter((n) => !Number.isNaN(n));
            const payload = {
                type: 'Person',
                name: values.name,
                role: values.role,
                telegram: values.telegram,
                directory: values.directory,
                team_ids,
                tag: values.tag || undefined
            };
            const res = await createAdminNode(payload);
            setStatus({ type: 'success', message: `Person "${values.name}" added to system.` });
            onCreated?.(res);
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        }
    };

    return (
        <div className="space-y-6">
            {status && (
                <div
                    className={`text-sm py-2 px-4 rounded-lg flex items-center justify-between ${
                        status.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}
                >
                    <span>{status.message}</span>
                    <button onClick={() => setStatus(null)} className="text-xs font-bold uppercase tracking-tighter hover:underline">
                        Dismiss
                    </button>
                </div>
            )}

            <div className="bg-white dark:bg-slate-900 border rounded-xl p-6 shadow-sm">
                <h3 className="text-xl font-semibold mb-4">Create Node</h3>

                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg mb-6">
                    <button
                        type="button"
                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${
                            nodeType === 'Directory' ? 'bg-white shadow text-blue-600' : 'text-slate-500'
                        }`}
                        onClick={() => setNodeType('Directory')}
                    >
                        <FolderTree className="h-4 w-4" /> Directory
                    </button>
                    <button
                        type="button"
                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${
                            nodeType === 'Team' ? 'bg-white shadow text-blue-600' : 'text-slate-500'
                        }`}
                        onClick={() => setNodeType('Team')}
                    >
                        <Users className="h-4 w-4" /> Team
                    </button>
                    <button
                        type="button"
                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${
                            nodeType === 'Person' ? 'bg-white shadow text-blue-600' : 'text-slate-500'
                        }`}
                        onClick={() => setNodeType('Person')}
                    >
                        <User className="h-4 w-4" /> Person
                    </button>
                </div>

                {nodeType === 'Directory' ? (
                    <DirectoryForm submitLabel="Create Directory" onSubmit={handleCreateDirectory} />
                ) : nodeType === 'Team' ? (
                    <TeamForm directories={directories} submitLabel="Create Team" onSubmit={handleCreateTeam} />
                ) : (
                    <PersonForm teams={teams} directories={directories} submitLabel="Create Person" onSubmit={handleCreatePerson} />
                )}
            </div>
        </div>
    );
}
