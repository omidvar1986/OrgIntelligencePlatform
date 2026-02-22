import React, { useState } from 'react';
import { fetchSmartMentions } from '../services/api';
import { User, HelpCircle, AtSign, Send } from 'lucide-react';
import SmartMentionInput from './SmartMentionInput';

const SmartMentionTool = () => {
    const [domain, setDomain] = useState('');
    const [issueType, setIssueType] = useState('Bug');
    const [suggestions, setSuggestions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);

    // State for the "Live Mention Editor"
    const [message, setMessage] = useState('');

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!domain) return;

        setLoading(true);
        try {
            const data = await fetchSmartMentions(domain, issueType);
            setSuggestions(data.suggestions || []);
        } catch (error) {
            console.error("Error fetching suggestions", error);
        } finally {
            setLoading(false);
            setSearched(true);
        }
    };

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-12">
            {/* Original Graph-Based Finder */}
            <section>
                <div className="mb-6">
                    <h2 className="text-3xl font-bold tracking-tight mb-2 flex items-center gap-3">
                        <User className="h-8 w-8 text-blue-600" />
                        Smart Mention Engine
                    </h2>
                    <p className="text-muted-foreground text-lg">
                        Find the right experts to tag based on ownership and responsibility.
                    </p>
                </div>

                <div className="bg-card border rounded-xl p-6 shadow-sm mb-8">
                    <form onSubmit={handleSearch} className="grid md:grid-cols-3 gap-4 items-end">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Domain / Component</label>
                            <input
                                type="text"
                                placeholder="e.g. Wallet System"
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                value={domain}
                                onChange={(e) => setDomain(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">Issue Type</label>
                            <select
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                value={issueType}
                                onChange={(e) => setIssueType(e.target.value)}
                            >
                                <option value="Bug">Bug Report</option>
                                <option value="Feature">Feature Request</option>
                                <option value="Incident">Production Incident</option>
                                <option value="Question">General Question</option>
                            </select>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-blue-600 text-white hover:bg-blue-700 h-10 px-4 py-2"
                        >
                            {loading ? 'Analyzing Graph...' : 'Find Experts'}
                        </button>
                    </form>
                </div>

                {searched && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <h3 className="text-xl font-semibold">Recommended Mentions</h3>

                        {suggestions.length === 0 ? (
                            <div className="p-8 text-center text-muted-foreground border rounded-lg border-dashed bg-slate-50">
                                No suggestions found for this domain. Try "Wallet System", "Matching Engine", or "User Management".
                            </div>
                        ) : (
                            <div className="grid md:grid-cols-2 gap-4">
                                {suggestions.map((person) => (
                                    <div key={person.email} className="flex items-start gap-4 p-4 border rounded-lg bg-white shadow-sm hover:shadow-md transition-shadow">
                                        <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">
                                            {person.name.charAt(0)}
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-semibold">{person.name}</h4>
                                                <span className="text-xs px-2 py-1 rounded-full bg-slate-100 text-slate-700">
                                                    {person.role}
                                                </span>
                                            </div>
                                            <p className="text-sm text-muted-foreground">{person.team}</p>
                                            <p className="text-xs text-muted-foreground mt-1">@{person.telegram || person.email}</p>

                                            <div className="mt-3 flex items-center gap-2 text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-100">
                                                <HelpCircle className="h-3 w-3" />
                                                Reason: {person.reason}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </section>

            <hr className="border-slate-200" />

            {/* Smart Editor Section */}
            <section className="space-y-4">
                <div className="mb-4">
                    <h2 className="text-2xl font-bold tracking-tight mb-2 flex items-center gap-3">
                        <AtSign className="h-6 w-6 text-purple-600" />
                        Live Mention Editor
                    </h2>
                    <p className="text-muted-foreground">
                        Draft your message and use <strong>@name</strong> to instantly search and link people or teams.
                    </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Compose Message</label>
                        <SmartMentionInput
                            value={message}
                            onChange={setMessage}
                        />
                        <div className="flex justify-end">
                            <button
                                onClick={() => { alert(`Message sent: ${message}`); setMessage(''); }}
                                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 text-sm font-medium"
                            >
                                <Send className="h-4 w-4" /> Send Update
                            </button>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-lg border border-dashed border-slate-300">
                        <h4 className="font-semibold text-slate-900 mb-2">How it works:</h4>
                        <ul className="space-y-2 text-sm text-slate-600 list-disc list-inside">
                            <li>Type <strong>@</strong> followed by a name to searching.</li>
                            <li>Use <strong>Arrow Keys</strong> to navigate suggestions.</li>
                            <li>Press <strong>Enter</strong> to insert the mention.</li>
                            <li>Works for both <strong>People</strong> and <strong>Teams</strong>.</li>
                        </ul>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default SmartMentionTool;
