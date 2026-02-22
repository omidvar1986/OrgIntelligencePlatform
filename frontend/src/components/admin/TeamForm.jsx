import React, { useEffect, useState } from 'react';

const DEFAULT_DIRECTORIES = ['Exchange', 'Blockchain', 'Nobifi'];

export default function TeamForm({
    initialValues,
    directories = DEFAULT_DIRECTORIES,
    submitLabel = 'Create Team',
    onSubmit
}) {
    const [form, setForm] = useState({ name: '', directory: directories[0]?.name || directories[0] || 'Exchange' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (initialValues) {
            setForm({
                name: initialValues.name || '',
                directory: initialValues.directory || directories[0]?.name || directories[0] || 'Exchange'
            });
        }
        setError(null);
    }, [initialValues, directories]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await onSubmit?.({ name: form.name, directory: form.directory });
        } catch (err) {
            setError(err.message || 'Failed to submit team.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="text-sm text-red-600">{error}</div>}
            <div>
                <label className="text-sm font-medium">Team Name</label>
                <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                />
            </div>
            <div>
                <label className="text-sm font-medium">Directory</label>
                <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.directory}
                    onChange={(e) => setForm({ ...form, directory: e.target.value })}
                    required
                >
                    {directories.map((d) => (
                        <option key={d.id || d} value={d.name || d}>
                            {d.name || d}
                        </option>
                    ))}
                </select>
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
