import React, { useEffect, useMemo, useState } from 'react';

const DEFAULT_ROLES = [
    'Software Engineer',
    'QA',
    'TLM',
    'Product Manager',
    'Product Designer',
    'DevOps'
];

const TAG_OPTIONS = [
    { value: '', label: '—' },
    { value: 'App', label: 'App' },
    { value: 'Frontend', label: 'Frontend' },
    { value: 'Backend', label: 'Backend' }
];

const DEFAULT_DIRECTORIES = ['Exchange', 'Blockchain', 'Nobifi'];

export default function PersonForm({
    initialValues,
    teams = [],
    roles = DEFAULT_ROLES,
    directories = DEFAULT_DIRECTORIES,
    submitLabel = 'Create Person',
    onSubmit
}) {
    const teamById = useMemo(() => {
        const m = new Map();
        teams.forEach((t) => m.set(String(t.id), t));
        return m;
    }, [teams]);

    const [form, setForm] = useState({
        name: '',
        role: roles[0] || '',
        team_ids: [],
        directory: directories[0]?.name || directories[0] || 'Exchange',
        telegram: '',
        tag: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [dirTouched, setDirTouched] = useState(false);

    const filteredTeams = useMemo(() => {
        const dir = (form.directory || '').trim();
        if (!dir) return teams;
        const inDir = teams.filter((t) => (t.directory || '').trim() === dir);
        return inDir.length > 0 ? inDir : teams;
    }, [teams, form.directory]);

    useEffect(() => {
        if (initialValues) {
            const ids = initialValues.team_ids != null
                ? (Array.isArray(initialValues.team_ids) ? initialValues.team_ids.map(String) : [])
                : (initialValues.team_id != null ? [String(initialValues.team_id)] : []);
            setForm({
                name: initialValues.name || '',
                role: initialValues.role || roles[0] || '',
                team_ids: ids,
                directory: initialValues.directory || directories[0]?.name || directories[0] || 'Exchange',
                telegram: initialValues.telegram || '',
                tag: initialValues.tag || ''
            });
        }
        setDirTouched(false);
        setError(null);
    }, [initialValues, roles, directories]);

    useEffect(() => {
        if (form.team_ids.length === 0 || dirTouched) return;
        const t = teamById.get(String(form.team_ids[0]));
        if (t?.directory) {
            setForm((prev) => ({ ...prev, directory: t.directory }));
        }
    }, [form.team_ids, dirTouched, teamById]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.team_ids.length) {
            setError('Select at least one team.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            await onSubmit?.({
                name: form.name,
                role: form.role,
                telegram: form.telegram,
                team_ids: form.team_ids,
                directory: form.directory,
                tag: form.tag || undefined
            });
        } catch (err) {
            setError(err.message || 'Failed to submit person.');
        } finally {
            setLoading(false);
        }
    };

    const toggleTeam = (teamId) => {
        const id = String(teamId);
        setForm((prev) => {
            const next = prev.team_ids.includes(id)
                ? prev.team_ids.filter((t) => t !== id)
                : [...prev.team_ids, id];
            return { ...prev, team_ids: next };
        });
        setDirTouched(false);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="text-sm text-red-600">{error}</div>}
            <div>
                <label className="text-sm font-medium">Full Name</label>
                <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                />
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="text-sm font-medium">Directory</label>
                    <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.directory}
                        onChange={(e) => {
                            setDirTouched(true);
                            const nextDir = e.target.value;
                            const kept = form.team_ids.filter((tid) => {
                                const t = teamById.get(tid);
                                return t && (t.directory || '').trim() === (nextDir || '').trim();
                            });
                            setForm({ ...form, directory: nextDir, team_ids: kept });
                        }}
                        required
                    >
                        <option value="">Select Directory...</option>
                        {directories.map((d) => (
                            <option key={d.id || d} value={d.name || d}>
                                {d.name || d}
                            </option>
                        ))}
                    </select>
                    <div className="text-[11px] text-slate-500 mt-1">
                        Select directory to filter teams.
                    </div>
                </div>
                <div>
                    <label className="text-sm font-medium">Telegram</label>
                    <input
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder="@username"
                        value={form.telegram}
                        onChange={(e) => setForm({ ...form, telegram: e.target.value })}
                        required
                    />
                </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="text-sm font-medium">Role</label>
                    <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.role}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                        required
                    >
                        {roles.map((r) => (
                            <option key={r} value={r}>
                                {r}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="text-sm font-medium">Tag (e.g. App, Frontend, Backend)</label>
                    <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form.tag}
                        onChange={(e) => setForm({ ...form, tag: e.target.value })}
                    >
                        {TAG_OPTIONS.map((opt) => (
                            <option key={opt.value || '_'} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">Optional: distinguish engineers/QAs by area.</p>
                </div>
                <div>
                    <label className="text-sm font-medium">Teams (select one or more)</label>
                    <div className="mt-1.5 max-h-40 overflow-y-auto border border-input rounded-md bg-background px-3 py-2 space-y-2">
                        {filteredTeams.length === 0 ? (
                            <p className="text-xs text-slate-500">Select a directory first or no teams in this directory.</p>
                        ) : (
                            filteredTeams.map((t) => (
                                <label key={t.id} className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-1 py-0.5">
                                    <input
                                        type="checkbox"
                                        checked={form.team_ids.includes(String(t.id))}
                                        onChange={() => toggleTeam(t.id)}
                                        className="rounded border-input"
                                    />
                                    <span className="text-sm">{t.name}</span>
                                </label>
                            ))
                        )}
                    </div>
                    {form.team_ids.length > 0 && (
                        <p className="text-[11px] text-slate-500 mt-1">
                            {form.team_ids.length} team(s) selected.
                        </p>
                    )}
                </div>
            </div>
            <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary text-primary-foreground h-10 rounded-md font-medium hover:bg-primary/90 disabled:opacity-50"
            >
                {loading ? 'Saving...' : submitLabel}
            </button>
        </form>
    );
}
