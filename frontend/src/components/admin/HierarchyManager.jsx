import React, { useEffect, useMemo, useState } from 'react';
import { Layers, Loader2 } from 'lucide-react';
import { fetchAdminNodes, fetchAdminOptions } from '../../services/adminApi';

export default function HierarchyManager() {
    const [loading, setLoading] = useState(true);
    const [directories, setDirectories] = useState([]);
    const [teams, setTeams] = useState([]);
    const [people, setPeople] = useState([]);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const opts = await fetchAdminOptions();
                const nodes = await fetchAdminNodes('all');
                setDirectories(opts.directories || []);
                setTeams(nodes.teams || opts.teams || []);
                setPeople(nodes.people || []);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const teamsByDirectory = useMemo(() => {
        const m = new Map();
        (directories || []).forEach((d) => m.set(d.name, []));
        (teams || []).forEach((t) => {
            const key = t.directory || 'Unassigned';
            if (!m.has(key)) m.set(key, []);
            m.get(key).push(t);
        });
        return m;
    }, [directories, teams]);

    if (loading) {
        return (
            <div className="flex justify-center p-12">
                <Loader2 className="animate-spin h-8 w-8 text-blue-600" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold flex items-center gap-2">
                    <Layers className="h-5 w-5 text-blue-600" />
                    Directory Structure
                </h3>
                <div className="text-xs text-slate-500">
                    {directories.length} directories • {teams.length} teams • {people.length} people
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[...teamsByDirectory.entries()].map(([dirName, dirTeams]) => (
                    <div key={dirName} className="bg-white dark:bg-slate-900 border rounded-2xl overflow-hidden shadow-sm">
                        <div className="px-4 py-3 border-b bg-slate-50 dark:bg-slate-800 flex items-center justify-between">
                            <div className="font-bold">{dirName}</div>
                            <div className="text-xs text-slate-500">{dirTeams.length} teams</div>
                        </div>
                        <div className="p-3 max-h-[420px] overflow-y-auto space-y-2">
                            {dirTeams.length === 0 ? (
                                <div className="text-sm text-slate-400 italic">No teams yet.</div>
                            ) : (
                                dirTeams.map((t) => (
                                    <div key={t.id} className="p-2 rounded-xl border bg-white dark:bg-slate-950">
                                        <div className="font-semibold text-sm">{t.name}</div>
                                        <div className="text-xs text-slate-500">team #{t.id}</div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
