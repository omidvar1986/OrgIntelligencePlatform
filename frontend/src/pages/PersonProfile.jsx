import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { User, Briefcase, Calendar, Users, GitCommit } from 'lucide-react';

const PersonProfile = () => {
    const { email } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetch(`${import.meta.env.VITE_API_URL}/people/${email}/`)
            .then(res => {
                if (!res.ok) throw new Error('Person not found');
                return res.json();
            })
            .then(data => {
                setData(data);
                setLoading(false);
            })
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });
    }, [email]);

    if (loading) return <div className="p-8 text-center">Loading profile...</div>;
    if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

    const { profile, roles, teams, reports_to, history } = data;

    return (
        <div className="p-6 max-w-5xl mx-auto">
            {/* Header Card */}
            <div className="bg-card border rounded-xl p-8 shadow-sm mb-8 flex items-start gap-6">
                <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center text-primary text-3xl font-bold">
                    {profile.name.charAt(0)}
                </div>
                <div className="flex-1">
                    <h1 className="text-3xl font-bold tracking-tight">{profile.name}</h1>
                    <div className="flex items-center gap-2 text-muted-foreground mt-1">
                        <span className="text-foreground font-medium">{roles[0]}</span>
                        <span>•</span>
                        <span>{teams[0]}</span>
                    </div>
                    <div className="mt-4 flex gap-4 text-sm">
                        <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            {profile.email}
                        </div>
                        {reports_to && (
                            <div className="flex items-center gap-2">
                                <GitCommit className="h-4 w-4 text-muted-foreground" />
                                Reports to: <span className="font-medium">{reports_to.name}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
                {/* Main Info */}
                <div className="md:col-span-2 space-y-8">
                    {/* Career Timeline */}
                    <div className="bg-card border rounded-xl p-6 shadow-sm">
                        <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                            <Briefcase className="h-5 w-5" /> Career History
                        </h3>

                        <div className="relative border-l-2 border-muted ml-3 space-y-8 pb-4">
                            {/* Combine roles and teams history if needed, for now mostly roles */}
                            {history.roles.map((item, idx) => (
                                <div key={idx} className="relative pl-8">
                                    <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-background ${item.active ? 'bg-green-500' : 'bg-muted-foreground'}`} />
                                    <div className="flex flex-col">
                                        <span className="font-semibold text-lg">{item.role}</span>
                                        <span className="text-sm text-muted-foreground">
                                            {item.start} — {item.active ? 'Present' : item.end}
                                        </span>
                                        {item.active && <span className="inline-block mt-2 text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded w-fit">Current Role</span>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Team History */}
                    <div className="bg-card border rounded-xl p-6 shadow-sm">
                        <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                            <Users className="h-5 w-5" /> Team Assignments
                        </h3>
                        <div className="space-y-4">
                            {history.teams.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between p-4 border rounded-lg bg-background">
                                    <div className="font-medium">{item.team}</div>
                                    <div className="text-sm text-muted-foreground">
                                        {item.start} — {item.active ? 'Present' : item.end}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Sidebar Stats */}
                <div className="space-y-6">
                    <div className="bg-secondary/50 rounded-xl p-6">
                        <h4 className="font-semibold mb-2">Escalation Path</h4>
                        <p className="text-sm text-muted-foreground mb-4">In case of emergency, contact:</p>
                        {reports_to ? (
                            <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold">
                                    {reports_to.name.charAt(0)}
                                </div>
                                <div className="text-sm">
                                    <div className="font-medium">{reports_to.name}</div>
                                    <div className="text-xs text-muted-foreground">{reports_to.email}</div>
                                </div>
                            </div>
                        ) : (
                            <span className="text-sm text-muted-foreground">No manager assigned</span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PersonProfile;
