import React, { useState, useEffect, useRef } from 'react';
import { AtSign } from 'lucide-react';
import { API_BASE } from '../services/api';

const SmartMentionInput = ({ value, onChange, placeholder }) => {
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [query, setQuery] = useState('');
    const [suggestions, setSuggestions] = useState({ people: [], teams: [] });
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [cursorCoords, setCursorCoords] = useState({ top: 0, left: 0 });
    const textareaRef = useRef(null);
    // Hidden div to calculate cursor position
    const mirrorRef = useRef(null);

    const handleInput = (e) => {
        const val = e.target.value;
        const selStart = e.target.selectionStart;
        if (onChange) onChange(val);

        // Detect @mention trigger
        const textBeforeCursor = val.substring(0, selStart);
        const lastAt = textBeforeCursor.lastIndexOf('@');

        if (lastAt !== -1) {
            const charBeforeAt = lastAt > 0 ? textBeforeCursor[lastAt - 1] : ' ';
            if (charBeforeAt === ' ' || charBeforeAt === '\n') {
                const potentialQuery = textBeforeCursor.substring(lastAt + 1);
                // Allow simple name matching
                if (!potentialQuery.includes('\n')) {
                    setQuery(potentialQuery);
                    setShowSuggestions(true);
                    updateCursorCoords(selStart);
                    return;
                }
            }
        }
        setShowSuggestions(false);
    };

    const updateCursorCoords = (pos) => {
        // Very basic approximation or use a library normally
        // For now, we'll keep the dropdown relative to the textarea bottom or top
        // Implementing a true caret coordinate finder is complex without a library
    };

    useEffect(() => {
        if (showSuggestions && query.length >= 1) {
            const fetchSuggestions = async () => {
                try {
                    const res = await fetch(`${API_BASE}/search/suggestions/?q=${encodeURIComponent(query)}`);
                    if (res.ok) {
                        const data = await res.json();
                        setSuggestions(data);
                        setSelectedIndex(0);
                    }
                } catch (e) {
                    console.error(e);
                }
            };
            const timer = setTimeout(fetchSuggestions, 200);
            return () => clearTimeout(timer);
        } else {
            setSuggestions({ people: [], teams: [] });
        }
    }, [query, showSuggestions]);

    const insertMention = (item, type) => {
        const selStart = textareaRef.current.selectionStart;
        const textBeforeCursor = value.substring(0, selStart);
        const lastAt = textBeforeCursor.lastIndexOf('@');
        const textAfterCursor = value.substring(selStart);

        const mentionText = `@[${item.name}]`;
        const newText = value.substring(0, lastAt) + mentionText + " " + textAfterCursor;

        if (onChange) onChange(newText);
        setShowSuggestions(false);

        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                // We'd ideally place cursor after the mention
            }
        }, 10);
    };

    const handleKeyDown = (e) => {
        if (!showSuggestions) return;

        const allItems = [...suggestions.people, ...suggestions.teams];
        if (allItems.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => (prev + 1) % allItems.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => (prev - 1 + allItems.length) % allItems.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const item = allItems[selectedIndex];
            const isPerson = selectedIndex < suggestions.people.length;
            insertMention(item, isPerson ? 'person' : 'team');
        } else if (e.key === 'Escape') {
            setShowSuggestions(false);
        }
    };

    return (
        <div className="relative w-full">
            <textarea
                ref={textareaRef}
                className="w-full min-h-[120px] p-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-y font-sans text-sm leading-relaxed"
                placeholder={placeholder || "Type @name to mention someone..."}
                value={value}
                onChange={handleInput}
                onKeyDown={handleKeyDown}
            />

            {showSuggestions && (suggestions.people.length > 0 || suggestions.teams.length > 0) && (
                <div className="absolute left-0 mt-1 w-72 bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden max-h-60 overflow-y-auto">
                    {suggestions.people.length > 0 && (
                        <div>
                            <div className="px-3 py-1.5 text-xs font-bold text-slate-500 bg-slate-50 dark:bg-slate-900 uppercase tracking-wider">People</div>
                            {suggestions.people.map((p, i) => (
                                <div
                                    key={p.email || i}
                                    className={`px-4 py-2 text-sm cursor-pointer flex justify-between items-center transition-colors ${i === selectedIndex ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                                    onClick={() => insertMention(p, 'person')}
                                >
                                    <div className="flex flex-col">
                                        <span className="font-medium">{p.name}</span>
                                        <span className="text-[10px] text-slate-500">{p.role}</span>
                                    </div>
                                    <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 font-mono">@{p.telegram || 'user'}</span>
                                </div>
                            ))}
                        </div>
                    )}
                    {suggestions.teams.length > 0 && (
                        <div>
                            <div className="px-3 py-1.5 text-xs font-bold text-slate-500 bg-slate-50 dark:bg-slate-900 uppercase tracking-wider">Teams</div>
                            {suggestions.teams.map((t, i) => {
                                const realIndex = i + suggestions.people.length;
                                return (
                                    <div
                                        key={t.name}
                                        className={`px-4 py-2 text-sm cursor-pointer flex justify-between items-center transition-colors ${realIndex === selectedIndex ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                                        onClick={() => insertMention(t, 'team')}
                                    >
                                        <div className="flex flex-col">
                                            <span className="font-medium">{t.name}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            <div className="absolute bottom-3 right-3 text-slate-400">
                <AtSign className="h-4 w-4" />
            </div>
        </div>
    );
};

export default SmartMentionInput;
