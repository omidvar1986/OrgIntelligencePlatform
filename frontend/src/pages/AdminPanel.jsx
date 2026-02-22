import React, { useState, useEffect, useMemo } from 'react';
import { Briefcase, PlusCircle, XCircle, Users, User, Layers, AlertOctagon, Loader2 } from 'lucide-react';
import NodeForm from '../components/admin/NodeForm';
import NodeList from '../components/admin/NodeList';
import HierarchyManager from '../components/admin/HierarchyManager';
import RelationshipManager from '../components/admin/RelationshipManager';
import { fetchAdminNodes, fetchAdminOptions, clearAllData, seedDirectoryData } from '../services/adminApi';
import { API_BASE } from '../services/api';

const AdminPanel = () => {
    const [activeTab, setActiveTab] = useState('nodes');
    const [status, setStatus] = useState(null);

    const [jsonInput, setJsonInput] = useState('');
    const [seedJsonInput, setSeedJsonInput] = useState('');

    // Structured admin state (nodes + dropdown options)
    const [directories, setDirectories] = useState([]);
    const [teams, setTeams] = useState([]);
    const [people, setPeople] = useState([]);
    const [loading, setLoading] = useState(false);

    // Flat list of all nodes for the Linker
    const allNodes = useMemo(() => {
        return [
            ...directories.map(d => ({ ...d, type: 'Directory' })),
            ...teams.map(t => ({ ...t, type: 'Team' })),
            ...people.map(p => ({ ...p, type: 'Person', name: p.name || p.label }))
        ];
    }, [directories, teams, people]);

    const handleImportSubmit = async (e) => {
        e.preventDefault();
        try {
            const data = JSON.parse(jsonInput);
            if (!Array.isArray(data)) throw new Error("JSON must be an array of people objects.");

            const res = await fetch(`${API_BASE}/import/people/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (res.ok) {
                const result = await res.json();
                setStatus({ type: 'success', msg: `Successfully imported ${result.count} people.` });
                setJsonInput('');
            }
            else throw new Error('Failed to import data');
        } catch (err) {
            setStatus({ type: 'error', msg: err.message });
        }
    };

    const loadAdminData = async () => {
        setLoading(true);
        try {
            const opts = await fetchAdminOptions();
            const nodes = await fetchAdminNodes('all');

            setDirectories(opts.directories || []);
            setTeams(nodes.teams || opts.teams || []);
            setPeople(nodes.people || []);
        } catch (err) {
            setStatus({ type: 'error', msg: 'Failed to load admin data' });
        } finally {
            setLoading(false);
        }
    };

    const handleClearData = async () => {
        try {
            setLoading(true);
            await clearAllData();
            setStatus({ type: 'success', msg: 'Database wiped successfully.' });
            await loadAdminData();
        } catch (err) {
            setStatus({ type: 'error', msg: 'Failed to clear database' });
        } finally {
            setLoading(false);
        }
    };

    const handleSeedSubmit = async (e) => {
        e.preventDefault();
        try {
            const data = JSON.parse(seedJsonInput);
            if (!Array.isArray(data)) throw new Error('Seed JSON must be an array');
            setLoading(true);
            const res = await seedDirectoryData(data);
            setStatus({ type: 'success', msg: `Seed complete. Teams: ${res.teams}, People: ${res.people}` });
            await loadAdminData();
        } catch (err) {
            setStatus({ type: 'error', msg: err.message });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (activeTab === 'nodes' || activeTab === 'hierarchy' || activeTab === 'connect') {
            loadAdminData();
        }
    }, [activeTab]);

    return (
        <div className="p-6 max-w-6xl mx-auto pb-20">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Admin Control</h2>
                    <p className="text-slate-500 text-sm mt-1">Manage organizational nodes, relationships, and hierarchy.</p>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex flex-wrap gap-2 mb-8 bg-slate-100/50 dark:bg-slate-900/50 p-1.5 rounded-xl self-start max-w-fit border dark:border-slate-800">
                <button
                    onClick={() => setActiveTab('nodes')}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'nodes' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'}`}
                >
                    <Users className="h-4 w-4" /> Nodes
                </button>
                <button
                    onClick={() => setActiveTab('hierarchy')}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'hierarchy' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'}`}
                >
                    <Layers className="h-4 w-4" /> Org Chart
                </button>
                <button
                    onClick={() => setActiveTab('connect')}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'connect' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'}`}
                >
                    <Briefcase className="h-4 w-4" /> Connect
                </button>
                <button
                    onClick={() => setActiveTab('import')}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'import' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'}`}
                >
                    <PlusCircle className="h-4 w-4" /> Bulk Import (Legacy)
                </button>
                <button
                    onClick={() => setActiveTab('seed')}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'seed' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'}`}
                >
                    <PlusCircle className="h-4 w-4" /> Seed (New)
                </button>
                <button
                    onClick={() => setActiveTab('danger')}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all ${activeTab === 'danger' ? 'bg-red-50 dark:bg-red-900/20 shadow-sm text-red-600' : 'text-slate-500 hover:text-red-500'}`}
                >
                    <AlertOctagon className="h-4 w-4" /> Danger Zone
                </button>
            </div>

            {activeTab === 'nodes' && (
                <a
                    href="#active-nodes"
                    className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 mb-4 transition-colors"
                >
                    <Users className="h-4 w-4" /> Jump to members &amp; teams (view / delete)
                </a>
            )}

            {status && (
                <div className={`p-4 mb-6 rounded-xl flex items-center justify-between gap-3 border ${status.type === 'success' ? 'bg-green-50 text-green-800 border-green-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
                    <div className="flex items-center gap-2">
                        {status.type === 'success' ? <PlusCircle className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
                        <span className="font-medium">{status.msg}</span>
                    </div>
                    <button onClick={() => setStatus(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="h-4 w-4" /></button>
                </div>
            )}

            {activeTab === 'nodes' && (
                <div className="space-y-8 animate-in fade-in duration-300">
                    <div className="grid grid-cols-1 gap-8">
                        {loading && !teams.length ? (
                            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                                <Loader2 className="h-10 w-10 animate-spin mb-4" />
                                <p>Initializing Node Management...</p>
                            </div>
                        ) : (
                            <>
                                <NodeForm
                                    teams={teams}
                                    directories={directories}
                                    onCreated={() => loadAdminData()}
                                />
                                <div id="active-nodes" className="space-y-4 scroll-mt-24">
                                    <div className="flex items-center justify-between border-b pb-2 px-1">
                                        <h3 className="font-bold text-lg">Active Nodes</h3>
                                        <span className="text-xs font-medium text-slate-400 uppercase tracking-tighter">Verified Nodes Only</span>
                                    </div>
                                    <NodeList
                                        teams={teams}
                                        people={people}
                                        directories={directories}
                                        onRefresh={() => loadAdminData()}
                                    />
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {activeTab === 'hierarchy' && (
                <div className="animate-in slide-in-from-bottom-2 duration-300">
                    <HierarchyManager />
                </div>
            )}

            {activeTab === 'connect' && (
                <div className="max-w-4xl animate-in zoom-in-95 duration-200">
                    <RelationshipManager
                        directories={directories}
                        teams={teams}
                        people={people}
                        onUpdated={() => loadAdminData()}
                    />
                </div>
            )}

            {activeTab === 'import' && (
                <div className="max-w-3xl animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-slate-900 border rounded-xl p-6 shadow-sm">
                        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <Briefcase className="h-5 w-5 text-blue-600" />
                            Data Ingestion (JSON)
                        </h3>
                        <p className="text-sm text-slate-500 mb-2">
                            Legacy import (unchanged): expects <code className="font-mono">department</code> and creates legacy nodes/links.
                        </p>
                        <p className="text-xs text-slate-400 mb-6">
                            For the new Directory structure, use <strong>Seed (New)</strong>.
                        </p>

                        <form onSubmit={handleImportSubmit} className="space-y-4">
                            <textarea
                                className="flex min-h-[400px] w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                placeholder={`[
  {
    "name": "Arash Moshirnia",
    "team": "App",
    "role": "QA",
    "department": "Technology"
  }
]`}
                                value={jsonInput}
                                onChange={e => setJsonInput(e.target.value)}
                                required
                            />
                            <button type="submit" className="w-full bg-blue-600 text-white h-11 rounded-xl font-bold hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2">
                                <PlusCircle className="h-4 w-4" /> Start Bulk Import Process
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {activeTab === 'seed' && (
                <div className="max-w-4xl animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-slate-900 border rounded-xl p-6 shadow-sm">
                        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <Briefcase className="h-5 w-5 text-blue-600" />
                            Seed Directory Structure (Wipes DB)
                        </h3>
                        <p className="text-sm text-slate-500 mb-6">
                            This will <strong>wipe the database</strong> then seed <code className="font-mono">Organization → Directory → Team → Person</code>.
                            Use <code className="font-mono">directory</code> to avoid guessing.
                        </p>

                        <form onSubmit={handleSeedSubmit} className="space-y-4">
                            <textarea
                                className="flex min-h-[420px] w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                placeholder={`[
  { "name": "Jane Doe", "team": "Trade Core", "role": "Software Engineer", "directory": "Exchange", "telegram": "@jane_doe" },
  { "name": "Ali Rezaei", "team": "Trade Core", "role": "QA", "directory": "Exchange" },
  { "name": "Sara Mohammadi", "team": "Asset Flow", "role": "Tech Lead", "directory": "Blockchain" },
  { "name": "Mahdi Karimi", "team": "Payment", "role": "Product Manager", "directory": "Nobifi" }
]`}
                                value={seedJsonInput}
                                onChange={(e) => setSeedJsonInput(e.target.value)}
                                required
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-blue-600 text-white h-11 rounded-xl font-bold hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />} Run Seed (Wipe + Seed)
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {activeTab === 'danger' && (
                <div className="max-w-2xl animate-in zoom-in-95 duration-200">
                    <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-2xl p-8">
                        <h3 className="text-2xl font-black text-red-700 dark:text-red-500 mb-4 flex items-center gap-2">
                            <AlertOctagon className="h-7 w-7" />
                            Danger Zone
                        </h3>
                        <p className="text-red-700/80 dark:text-red-400 text-sm mb-8 leading-relaxed">
                            Clearing the database will permanently remove all <strong>Persons</strong>, <strong>Teams</strong>, <strong>Directories</strong>, and all their connecting relationships. This action is irreversible and will reset the entire graph visualization.
                        </p>

                        <div className="space-y-4">
                            <button
                                onClick={handleClearData}
                                disabled={loading}
                                className="bg-red-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-red-700 transition-all disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-red-500/30"
                            >
                                {loading ? <Loader2 className="animate-spin h-5 w-5" /> : 'Permanently WIPE All Data'}
                            </button>
                            <p className="text-xs text-red-500 font-bold italic">PROCEED WITH EXTREME CAUTION</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminPanel;
