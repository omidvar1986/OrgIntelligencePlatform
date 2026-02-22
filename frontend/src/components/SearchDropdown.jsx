import React, { useState, useEffect, useRef } from 'react';
import { Search, X, User, Users } from 'lucide-react';
import { API_BASE } from '../services/api';

const SearchDropdown = ({ onSelect, onSearch, initialValue = '', onClear }) => {
    const [query, setQuery] = useState(initialValue);
    const [suggestions, setSuggestions] = useState({ people: [], teams: [], directories: [] });
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const dropdownRef = useRef(null);
    const inputRef = useRef(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Sync internal state if initialValue changes externally (e.g. clear filter)
    useEffect(() => {
        if (initialValue !== query) {
            setQuery(initialValue);
        }
    }, [initialValue]);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(async () => {
            if (query.length < 2) {
                setSuggestions({ people: [], teams: [], directories: [] });
                setIsOpen(false);
                return;
            }

            // Don't search if we just selected (optional optimization, but hard to know)
            // Ideally we'd have a flag `isSelection` but for now let's just search
            setIsLoading(true);
            try {
                const res = await fetch(`${API_BASE}/search/suggestions/?q=${encodeURIComponent(query)}`);
                if (res.ok) {
                    const data = await res.json();
                    setSuggestions(data);
                    setIsOpen(true);
                }
            } catch (error) {
                console.error("Search error:", error);
            } finally {
                setIsLoading(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [query]);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            setIsOpen(false);
            onSearch(query); // Trigger broad search
        } else if (e.key === 'Escape') {
            setIsOpen(false);
            inputRef.current?.blur();
        }
    };

    const handleSelect = (item, type) => {
        setQuery(item.name);
        setIsOpen(false);
        onSelect(item, type);
    };

    const clearSearch = () => {
        setQuery('');
        setSuggestions({ people: [], teams: [], directories: [] });
        setIsOpen(false);
        inputRef.current?.focus();

        if (onClear) {
            onClear();
        }
    };

    const hasSuggestions = suggestions.people.length > 0 || suggestions.teams.length > 0 || suggestions.directories?.length > 0;

    return (
        <div className="relative w-full max-w-md" ref={dropdownRef}>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                    ref={inputRef}
                    type="text"
                    placeholder="Search people, teams..."
                    className="flex h-10 w-full rounded-md border border-input bg-background pl-10 pr-8 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={() => { if (query.length >= 2) setIsOpen(true); }}
                />
                {query && (
                    <button
                        onClick={clearSearch}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground rounded-full hover:bg-slate-100"
                    >
                        <X className="h-3 w-3" />
                    </button>
                )}
            </div>

            {isOpen && (hasSuggestions || isLoading) && (
                <div className="absolute top-full left-0 w-full mt-1 bg-white dark:bg-slate-900 rounded-md shadow-lg border border-slate-200 dark:border-slate-800 z-50 overflow-hidden max-h-[80vh] overflow-y-auto">
                    {isLoading && <div className="p-3 text-xs text-center text-muted-foreground">Searching...</div>}

                    {!isLoading && suggestions.teams.length > 0 && (
                        <div className="py-2">
                            <div className="px-3 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Teams</div>
                            {suggestions.teams.map((team, idx) => (
                                <button
                                    key={`team-${idx}`}
                                    className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-3 transition-colors"
                                    onClick={() => handleSelect(team, 'team')}
                                >
                                    <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                                        <Users className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium">{team.name}</div>
                                        <div className="text-xs text-muted-foreground">{team.directory || team.type || 'Team'}</div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}

                    {!isLoading && suggestions.directories?.length > 0 && (
                        <div className="py-2 border-t border-slate-100 dark:border-slate-800">
                            <div className="px-3 pb-1 pt-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Directories</div>
                            {suggestions.directories.map((dir, idx) => (
                                <button
                                    key={`dir-${idx}`}
                                    className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-3 transition-colors"
                                    onClick={() => handleSelect(dir, 'directory')}
                                >
                                    <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center">
                                        <Users className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium">{dir.name}</div>
                                        <div className="text-xs text-muted-foreground">Directory</div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}

                    {!isLoading && suggestions.people.length > 0 && (
                        <div className="py-2 border-t border-slate-100 dark:border-slate-800">
                            <div className="px-3 pb-1 pt-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">People</div>
                            {suggestions.people.map((person, idx) => (
                                <button
                                    key={`person-${idx}`}
                                    className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-3 transition-colors"
                                    onClick={() => handleSelect(person, 'person')}
                                >
                                    <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                        <User className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium">{person.name}</div>
                                        <div className="text-xs text-muted-foreground">{person.role} • {person.team}</div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default SearchDropdown;
