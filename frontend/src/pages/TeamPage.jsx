import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Users, Target, Share2, Shield, User } from 'lucide-react';

const TeamPage = () => {
    const { name } = useParams(); // Using name or ID? Route said :id but in App.jsx I need to define it.
    // Let's assume we pass team name or ID. schema says id is like 'team_gotham'.
    // For MVP let's use name in URL for readability or ID.
    // backend TeamListView returns list.
    // We need a TeamDetailView.

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        // Need to encode name if it has spaces
        fetch(`${import.meta.env.VITE_API_URL}/teams/${encodeURIComponent(name)}/`)
            .then(res => {
                if (!res.ok) throw new Error('Team not found');
                return res.json();
            })
            .then(setData)
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });
    }, [name]);

    if (loading) return <div className="p-8 text-center">Loading team data...</div>;
    if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

    const { info, members, domains, dependencies } = data;

    // Group members by role for better display
    const leadership = members.filter(m => ['Team Lead', 'Product Manager', 'Engineering Manager'].includes(m.role));
    const contributors = members.filter(m => !['Team Lead', 'Product Manager', 'Engineering Manager'].includes(m.role));

    return (
        <div className="p-6 max-w-5xl mx-auto">
            {/* Header */}
            <div className="bg-card border rounded-xl p-8 shadow-sm mb-8">
                <div className="flex items-start justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight mb-2">{info.name}</h1>
                        <div className="flex items-center gap-3">
                            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-sm font-medium">
                                {info.type}
                            </span>
                            <span className="text-muted-foreground">•</span>
                            <span className="text-muted-foreground">{info.department}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
                {/* Main Content */}
                <div className="md:col-span-2 space-y-8">
                    {/* Members */}
                    <div className="bg-card border rounded-xl p-6 shadow-sm">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                            <Users className="h-5 w-5" /> Team Members
                        </h3>

                        {leadership.length > 0 && (
                            <div className="mb-6">
                                <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">Leadership</h4>
                                <div className="space-y-3">
                                    {leadership.map(m => (
                                        <Link key={m.email} to={`/people/${m.email}`} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors">
                                            <div className="h-10 w-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold">
                                                {m.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="font-medium">{m.name}</div>
                                                <div className="text-xs text-muted-foreground">{m.role}</div>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div>
                            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">Contributors</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {contributors.map(m => (
                                    <Link key={m.email} to={`/people/${m.email}`} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors">
                                        <div className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 font-bold">
                                            {m.name.charAt(0)}
                                        </div>
                                        <div>
                                            <div className="font-medium text-sm">{m.name}</div>
                                            <div className="text-xs text-muted-foreground">{m.role}</div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sidebar */}
                <div className="space-y-6">
                    {/* Domains */}
                    <div className="bg-card border rounded-xl p-6 shadow-sm">
                        <h3 className="font-semibold mb-4 flex items-center gap-2">
                            <Shield className="h-4 w-4" /> Owned Domains
                        </h3>
                        <div className="space-y-2">
                            {domains.map(d => (
                                <div key={d.name} className="p-2 bg-secondary/30 rounded text-sm flex items-center justify-between">
                                    <span>{d.name}</span>
                                    {d.critical_level === 'Critical' && <span className="h-2 w-2 rounded-full bg-red-500" title="Critical" />}
                                    {d.critical_level === 'High' && <span className="h-2 w-2 rounded-full bg-orange-500" title="High" />}
                                </div>
                            ))}
                            {domains.length === 0 && <span className="text-sm text-muted-foreground">No domains assigned.</span>}
                        </div>
                    </div>

                    {/* Dependencies */}
                    <div className="bg-card border rounded-xl p-6 shadow-sm">
                        <h3 className="font-semibold mb-4 flex items-center gap-2">
                            <Share2 className="h-4 w-4" /> Dependencies
                        </h3>
                        <div className="space-y-3">
                            {dependencies.map(d => (
                                <Link key={d.name} to={`/teams/${encodeURIComponent(d.name)}`} className="block p-2 border rounded hover:bg-muted transition-colors text-sm">
                                    <span className="font-medium">{d.name}</span>
                                </Link>
                            ))}
                            {dependencies.length === 0 && <span className="text-sm text-muted-foreground">No known dependencies.</span>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TeamPage;
