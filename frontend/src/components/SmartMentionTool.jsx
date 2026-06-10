import React, { useState, useEffect, useRef } from 'react';
import { User, Search, Tag, Users, ChevronRight, ChevronDown, X, Layers, Sparkles, AlertCircle, Cpu, Mail, ExternalLink, HelpCircle } from 'lucide-react';
import { API_BASE } from '../services/api';

// ---- Searchable Feature Dropdown ----
function FeatureSelect({ features, loading, onSelect }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(null);
    const inputRef = useRef(null);
    const boxRef = useRef(null);

    // Close on outside click
    useEffect(() => {
        const handler = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const filtered = features.filter(f =>
        !query || f.name.toLowerCase().includes(query.toLowerCase())
    );

    const handleSelect = (f) => {
        setSelected(f);
        setQuery('');
        setOpen(false);
        onSelect(f);
    };

    const handleClear = () => {
        setSelected(null);
        setQuery('');
        onSelect(null);
    };

    return (
        <div ref={boxRef} className="relative w-full">
            <div
                onClick={() => { setOpen(o => !o); setTimeout(() => inputRef.current?.focus(), 50); }}
                className="flex items-center w-full h-11 rounded-lg border border-slate-300 bg-white px-4 cursor-pointer shadow-sm hover:border-blue-400 transition-colors"
            >
                {selected ? (
                    <div className="flex items-center justify-between w-full">
                        <div>
                            <span className="font-medium text-slate-800">{selected.name}</span>
                            {selected.owner_team && <span className="text-xs text-slate-400 ml-2">— {selected.owner_team}</span>}
                        </div>
                        <button onClick={e => { e.stopPropagation(); handleClear(); }} className="text-slate-400 hover:text-red-500 transition-colors">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 text-slate-400 w-full">
                        <Search className="h-4 w-4 flex-shrink-0" />
                        {loading ? <span className="text-sm">Loading features...</span> : <span className="text-sm">Select or search for a feature...</span>}
                        <ChevronDown className="h-4 w-4 ml-auto" />
                    </div>
                )}
            </div>

            {open && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="p-2 border-b border-slate-100">
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Type to filter..."
                            className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                        {filtered.length === 0 ? (
                            <div className="px-4 py-6 text-center text-sm text-slate-400">No features match "{query}"</div>
                        ) : (
                            filtered.map(f => (
                                <div
                                    key={f.id}
                                    onClick={() => handleSelect(f)}
                                    className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0"
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="flex flex-col">
                                            <span className="font-medium text-slate-800">{f.name}</span>
                                            {f.parent_feature && (
                                                <span className="text-xs text-slate-400 mt-0.5" style={{ fontSize: '11px' }}>
                                                    Sub-feature of <span className="font-medium text-slate-500">{f.parent_feature}</span>
                                                </span>
                                            )}
                                        </div>
                                        {f.owner_team && (
                                            <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full ml-2 flex-shrink-0">{f.owner_team}</span>
                                        )}
                                    </div>
                                    {f.description && (
                                        <p className="text-xs text-slate-400 mt-1 line-clamp-1">{f.description}</p>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// ---- Main Page ----
const SmartMentionTool = () => {
    const [features, setFeatures] = useState([]);
    const [teams, setTeams] = useState([]);
    const [loading, setLoading] = useState(true);

    const [selectedTeam, setSelectedTeam] = useState(null);
    const [teamData, setTeamData] = useState(null);
    const [resolving, setResolving] = useState(false);

    // Results from feature-based resolution
    const [result, setResult] = useState(null);
    const [ambiguous, setAmbiguous] = useState([]);
    const [notFound, setNotFound] = useState(false);
    const [searchedFeature, setSearchedFeature] = useState(null);

    // Load teams and features on mount
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const [fRes, tRes] = await Promise.all([
                    fetch(`${API_BASE}/features/`),
                    fetch(`${API_BASE}/teams/`)
                ]);
                const fData = await fRes.json();
                const tData = await tRes.json();
                setFeatures(fData.features || []);
                setTeams(tData || []);
            } catch (e) {
                console.error('Failed to load data:', e);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    const handleTeamSelect = async (team) => {
        if (!team) {
            setSelectedTeam(null);
            setTeamData(null);
            return;
        }
        setSelectedTeam(team);
        setSearchedFeature(null); // Clear feature highlight when searching team directly
        setResolving(true);
        try {
            const res = await fetch(`${API_BASE}/teams/${encodeURIComponent(team.name)}/`);
            if (res.ok) {
                const data = await res.json();
                setTeamData(data);
                // Clear feature results when selecting a team
                setResult(null);
            }
        } catch (e) {
            console.error('Team detail error:', e);
        } finally {
            setResolving(false);
        }
    };

    const doResolve = async (featureName) => {
        if (!featureName) {
            setResult(null);
            setAmbiguous([]);
            setNotFound(false);
            setSearchedFeature(null);
            return;
        }
        // Clear team selection when resolving feature
        setSelectedTeam(null);
        setTeamData(null);
        setSearchedFeature(featureName);

        setResolving(true);
        setResult(null);
        setAmbiguous([]);
        setNotFound(false);
        try {
            const res = await fetch(`${API_BASE}/smart-resolve/?text=${encodeURIComponent(featureName)}`);
            if (res.ok) {
                const data = await res.json();
                if (data.ambiguous) {
                    setAmbiguous(data.options || []);
                } else if (data.feature) {
                    setResult(data);
                    // Fetch full team data to show the beautiful visual org map!
                    if (data.owner_team && data.owner_team.name) {
                        const teamRes = await fetch(`${API_BASE}/teams/${encodeURIComponent(data.owner_team.name)}/`);
                        if (teamRes.ok) {
                            const fullTeamData = await teamRes.json();
                            setTeamData(fullTeamData);
                            setSelectedTeam({ name: data.owner_team.name });
                        }
                    }
                } else {
                    setNotFound(true);
                }
            } else {
                setNotFound(true);
            }
        } catch (e) {
            console.error('Smart resolve error:', e);
            setNotFound(true);
        } finally {
            setResolving(false);
        }
    };

    return (
        <div className="p-6 max-w-5xl mx-auto space-y-8 bg-slate-50/20 dark:bg-slate-900/5 rounded-3xl min-h-screen">
            <div>
                <h2 className="text-3xl font-extrabold tracking-tight mb-1 flex items-center gap-3 bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                    <Search className="h-8 w-8 text-blue-600 dark:text-blue-500" />
                    Smart Mention
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Search by feature to trace ownership, or explore a team's members and capabilities.</p>
            </div>

            {/* Dual Selectors: Feature & Team */}
            <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Search by Feature</label>
                    <FeatureSelect
                        features={features}
                        loading={loading}
                        onSelect={(f) => doResolve(f?.name || null)}
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Search by Team</label>
                    <TeamSelect
                        teams={teams}
                        loading={loading}
                        onSelect={handleTeamSelect}
                    />
                </div>
            </div>
            {features.length === 0 && teams.length === 0 && !loading && (
                <p className="text-xs text-amber-600">
                    No data found. Go to <strong>Admin Panel</strong> to add records.
                </p>
            )}

            {/* Results */}
            {resolving && (
                <div className="flex items-center gap-3 text-slate-500 text-sm justify-center py-4">
                    <span className="animate-spin border-2 border-blue-500 border-t-transparent rounded-full h-4 w-4" />
                    Resolving feature ownership...
                </div>
            )}

            {notFound && (
                <div className="p-6 text-center text-slate-500 border border-dashed rounded-xl bg-slate-50 dark:bg-slate-900/40 dark:border-slate-800">
                    Feature found in list but ownership data is missing. Please link this feature to a team in the Admin Panel.
                </div>
            )}

            {ambiguous.length > 0 && (
                <div className="space-y-3">
                    <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-lg px-4 py-3 text-amber-800 dark:text-amber-400 text-sm font-medium flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 text-amber-600" />
                        Multiple features match — which one did you mean?
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                        {ambiguous.map(opt => (
                            <button
                                key={opt.id}
                                onClick={() => doResolve(opt.name)}
                                className="text-left p-4 border border-slate-100 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950/40 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-sm transition-all"
                            >
                                <div className="font-semibold text-blue-700 dark:text-blue-400">{opt.name}</div>
                                {opt.description && <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.description}</div>}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {result && (
                <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-250 dark:border-emerald-900/30 rounded-xl p-4 text-emerald-800 dark:text-emerald-400 text-sm flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                    Resolved: Feature <strong className="mx-1">{result.feature.name}</strong> belongs to team <strong className="mx-1">{result.owner_team?.name}</strong>.
                </div>
            )}

            {teamData && (
                <TeamResultView teamData={teamData} highlightedFeature={searchedFeature} />
            )}
        </div>
    );
};

// ---- Components for Results ----

function TeamSelect({ teams, loading, onSelect }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(null);
    const inputRef = useRef(null);
    const boxRef = useRef(null);

    useEffect(() => {
        const handler = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const filtered = teams.filter(t =>
        !query || t.name.toLowerCase().includes(query.toLowerCase())
    );

    const handleSelect = (t) => {
        setSelected(t);
        setQuery('');
        setOpen(false);
        onSelect(t);
    };

    return (
        <div ref={boxRef} className="relative w-full">
            <div
                onClick={() => { setOpen(o => !o); setTimeout(() => inputRef.current?.focus(), 50); }}
                className="flex items-center w-full h-11 rounded-lg border border-slate-300 bg-white px-4 cursor-pointer shadow-sm hover:border-blue-400 transition-colors"
            >
                {selected ? (
                    <div className="flex items-center justify-between w-full">
                        <div>
                            <span className="font-medium text-slate-800">{selected.name}</span>
                            {selected.section && <span className="text-xs text-slate-400 ml-2">— {selected.section}</span>}
                        </div>
                        <button onClick={e => { e.stopPropagation(); setSelected(null); onSelect(null); }} className="text-slate-400 hover:text-red-500 transition-colors">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 text-slate-400 w-full">
                        <Users className="h-4 w-4 flex-shrink-0" />
                        {loading ? <span className="text-sm">Loading teams...</span> : <span className="text-sm">Select or search for a team...</span>}
                        <ChevronDown className="h-4 w-4 ml-auto" />
                    </div>
                )}
            </div>
            {open && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="p-2 border-b border-slate-100">
                        <input
                            ref={inputRef}
                            type="text"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Type to filter..."
                            className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                        {filtered.map(t => (
                            <div
                                key={t.id}
                                onClick={() => handleSelect(t)}
                                className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0"
                            >
                                <div className="font-medium text-slate-800">{t.name}</div>
                                <div className="text-xs text-slate-400 mt-0.5">{t.section || 'General'} • {t.directory}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

const ConnectorLines = () => {
    return (
        <div className="hidden md:block w-full h-12 relative">
            <svg className="w-full h-full absolute top-0 left-0" viewBox="0 0 800 48" fill="none" preserveAspectRatio="none">
                <path
                    d="M 400 0 C 400 24, 200 24, 200 48"
                    stroke="#cbd5e1"
                    strokeWidth="2"
                    strokeDasharray="4, 4"
                />
                <path
                    d="M 400 0 C 400 24, 600 24, 600 48"
                    stroke="#cbd5e1"
                    strokeWidth="2"
                    strokeDasharray="4, 4"
                />
                <circle r="4" fill="#3b82f6">
                    <animateMotion
                        dur="3s"
                        repeatCount="indefinite"
                        path="M 400 0 C 400 24, 200 24, 200 48"
                    />
                </circle>
                <circle r="4" fill="#6366f1">
                    <animateMotion
                        dur="3s"
                        repeatCount="indefinite"
                        path="M 400 0 C 400 24, 600 24, 600 48"
                    />
                </circle>
            </svg>
        </div>
    );
};

const getMemberGroups = (members) => {
    // Deduplicate by email first, fall back to name
    const seen = new Set();
    const unique = members.filter(m => {
        const key = (m.email || m.name || '').toLowerCase().trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    const groups = {
        leadership: [],
        engineering: [],
        design: [],
        qa: [],
        other: []
    };

    unique.forEach(m => {
        const role = (m.role || '').toLowerCase();
        if (role.includes('lead') || role.includes('manager') || role.includes('head') || role.includes('po') || role.includes('pm') || role.includes('owner')) {
            groups.leadership.push(m);
        } else if (role.includes('engineer') || role.includes('developer') || role.includes('dev') || role.includes('backend') || role.includes('frontend')) {
            groups.engineering.push(m);
        } else if (role.includes('design') || role.includes('ux') || role.includes('ui') || role.includes('artist')) {
            groups.design.push(m);
        } else if (role.includes('qa') || role.includes('test') || role.includes('quality')) {
            groups.qa.push(m);
        } else {
            groups.other.push(m);
        }
    });

    return groups;
};

function MemberCard({ member, colorClass, avatarBg }) {
    return (
        <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950/40 hover:scale-[1.01] hover:shadow-sm transition-all duration-200">
            <div className="flex items-center gap-3">
                <div className={`h-8 w-8 rounded-full ${avatarBg} text-xs font-bold flex items-center justify-center border border-white/20 shadow-inner`}>
                    {member.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm leading-tight">{member.name}</span>
                    <span className="text-[10px] text-slate-400 leading-none mt-0.5">{member.email || 'No email'}</span>
                </div>
            </div>
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${colorClass}`}>
                {member.role || 'Member'}
            </span>
        </div>
    );
}

function FeatureCard({ feature, isHighlighted }) {
    const [expanded, setExpanded] = useState(isHighlighted);
    return (
        <div 
            onClick={() => setExpanded(!expanded)}
            className={`p-4 rounded-xl border text-left cursor-pointer transition-all duration-300 ${
                isHighlighted 
                    ? 'border-blue-400 dark:border-blue-600 bg-blue-50/30 dark:bg-blue-950/20 shadow-md ring-1 ring-blue-400/20' 
                    : 'border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-950/30 hover:border-slate-250 dark:hover:border-slate-700 hover:shadow-sm'
            }`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-250 text-sm">{feature.name}</span>
                        {isHighlighted && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest bg-blue-100/60 dark:bg-blue-900/30 px-2 py-0.5 rounded-full">
                                <Sparkles className="h-2.5 w-2.5 animate-pulse" /> Searched
                            </span>
                        )}
                    </div>
                    {feature.slug && <code className="text-[10px] text-slate-450 dark:text-slate-400 font-mono">slug: {feature.slug}</code>}
                </div>
                <div className="text-slate-400 mt-0.5">
                    {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </div>
            </div>
            {(expanded || feature.description) && (
                <div className={`mt-2 text-xs text-slate-550 dark:text-slate-400 leading-relaxed border-t border-slate-50 dark:border-slate-800/50 pt-2 ${!expanded ? 'line-clamp-1 border-none pt-0 mt-1' : ''}`}>
                    {feature.description || 'No description provided.'}
                </div>
            )}
        </div>
    );
}

function TeamResultView({ teamData, highlightedFeature }) {
    const { info, members = [], domains = [], dependencies = [] } = teamData;
    const groups = getMemberGroups(members);
    const uniqueCount = Object.values(groups).reduce((sum, g) => sum + g.length, 0);

    return (
        <div className="w-full space-y-6">
            {/* Central Team Node Card */}
            <div className="flex justify-center">
                <div className="w-full max-w-xl bg-gradient-to-br from-white to-slate-50/50 dark:from-slate-900 dark:to-slate-950/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl relative overflow-hidden group hover:shadow-2xl hover:border-blue-200 dark:hover:border-blue-900/50 transition-all duration-300">
                    <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" />
                    
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl border border-blue-100 dark:border-blue-900/50 shadow-sm group-hover:scale-110 transition-transform duration-300">
                            <Layers className="h-6 w-6" />
                        </div>
                        <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded">
                                    {info.department || 'Exchange'} Directory
                                </span>
                                {info.type && (
                                    <span className="text-xs font-semibold text-slate-505 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 px-2 py-0.5 rounded">
                                        {info.type}
                                    </span>
                                )}
                            </div>
                            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                {info.name}
                            </h3>
                            {(info.section || info.description) && (
                                <p className="text-xs text-slate-550 dark:text-slate-400 leading-relaxed italic pt-1">
                                    "{info.section || info.description}"
                                </p>
                            )}
                        </div>
                    </div>
                    
                    {dependencies.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-850 flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Collaborates with:</span>
                            {dependencies.map((dep, idx) => (
                                <span key={idx} className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-350 px-2 py-0.5 rounded-md border border-slate-200/50 dark:border-slate-700/50">
                                    {dep.name}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            
            {/* Custom Animated SVG Connectors */}
            <ConnectorLines />
            
            {/* Columns Section */}
            <div className="grid md:grid-cols-2 gap-6 items-start">
                {/* Members Column */}
                <div className="bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800/60 shadow-md backdrop-blur-sm space-y-5">
                    <h4 className="flex items-center gap-2 text-base font-bold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-805 pb-3">
                        <Users className="h-5 w-5 text-blue-500" />
                        Team Members ({uniqueCount})
                    </h4>
                    
                    <div className="space-y-4 max-h-[480px] overflow-y-auto pr-2 custom-scrollbar">
                        {groups.leadership.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-[10px] font-bold text-purple-500 dark:text-purple-400 uppercase tracking-widest pl-1">Leadership</div>
                                <div className="grid gap-2">
                                    {groups.leadership.map((m, idx) => (
                                        <MemberCard key={`lead-${idx}`} member={m} colorClass="border-purple-200 dark:border-purple-900/50 bg-purple-50/20 text-purple-700 dark:text-purple-300" avatarBg="bg-purple-100 text-purple-750 dark:bg-purple-950 dark:text-purple-300" />
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        {groups.engineering.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-[10px] font-bold text-blue-500 dark:text-blue-400 uppercase tracking-widest pl-1">Engineering</div>
                                <div className="grid gap-2">
                                    {groups.engineering.map((m, idx) => (
                                        <MemberCard key={`eng-${idx}`} member={m} colorClass="border-blue-200 dark:border-blue-900/50 bg-blue-50/20 text-blue-700 dark:text-blue-300" avatarBg="bg-blue-100 text-blue-750 dark:bg-blue-950 dark:text-blue-300" />
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        {groups.design.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-[10px] font-bold text-pink-500 dark:text-pink-400 uppercase tracking-widest pl-1">Design</div>
                                <div className="grid gap-2">
                                    {groups.design.map((m, idx) => (
                                        <MemberCard key={`des-${idx}`} member={m} colorClass="border-pink-200 dark:border-pink-900/50 bg-pink-50/20 text-pink-700 dark:text-pink-300" avatarBg="bg-pink-100 text-pink-750 dark:bg-pink-950 dark:text-pink-300" />
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        {groups.qa.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-[10px] font-bold text-amber-500 dark:text-amber-400 uppercase tracking-widest pl-1">Quality Assurance</div>
                                <div className="grid gap-2">
                                    {groups.qa.map((m, idx) => (
                                        <MemberCard key={`qa-${idx}`} member={m} colorClass="border-amber-200 dark:border-amber-900/50 bg-amber-50/20 text-amber-700 dark:text-amber-300" avatarBg="bg-amber-100 text-amber-750 dark:bg-amber-950 dark:text-amber-300" />
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        {groups.other.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest pl-1">Other Roles</div>
                                <div className="grid gap-2">
                                    {groups.other.map((m, idx) => (
                                        <MemberCard key={`oth-${idx}`} member={m} colorClass="border-slate-200 dark:border-slate-805 bg-slate-50/20 text-slate-700 dark:text-slate-350" avatarBg="bg-slate-100 text-slate-650 dark:bg-slate-800 dark:text-slate-300" />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                
                {/* Features Column */}
                <div className="bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800/60 shadow-md backdrop-blur-sm space-y-5">
                    <h4 className="flex items-center gap-2 text-base font-bold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-805 pb-3">
                        <Tag className="h-5 w-5 text-indigo-500" />
                        Owned Features ({domains.length})
                    </h4>
                    
                    <div className="space-y-3 max-h-[480px] overflow-y-auto pr-2 custom-scrollbar">
                        {domains.map((f, idx) => {
                            const isHighlighted = highlightedFeature && f.name.toLowerCase() === highlightedFeature.toLowerCase();
                            return (
                                <FeatureCard key={`feat-${idx}`} feature={f} isHighlighted={isHighlighted} />
                            );
                        })}
                        {domains.length === 0 && (
                            <div className="text-center text-sm text-slate-400 italic py-8">No features assigned to this team.</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default SmartMentionTool;
