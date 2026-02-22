import { useRef } from 'react'
import { Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom'
import { Share2, Loader2 } from 'lucide-react'
import { useGraph } from './hooks/useGraph'
import SearchDropdown from './components/SearchDropdown'
import NodeDetailsPanel from './components/NodeDetailsPanel'
import RelationshipDetailsPanel from './components/RelationshipDetailsPanel'
import SmartMentionTool from './components/SmartMentionTool'
import GraphRenderer from './components/GraphRenderer'
import AdminPanel from './pages/AdminPanel'
import PersonProfile from './pages/PersonProfile'
import TeamPage from './pages/TeamPage'

import { useEffect } from 'react'

function App() {
    const {
        graphData,
        isLoading,
        error,
        searchTerm,
        isFiltered,
        selectedNode,
        selectedLink,
        notification,
        handleManualSearch,
        handleSuggestionSelect,
        clearFilter,
        refreshGraph,
        onNodeClick,
        onLinkClick,
        deselectNode,
        deselectLink,
        handleDeleteNode
    } = useGraph();

    const navigate = useNavigate();
    const location = useLocation();

    // Navigation logic when search happens
    useEffect(() => {
        if (isFiltered && location.pathname !== '/') {
            navigate('/');
        }
    }, [isFiltered, location.pathname, navigate]);

    // Ensure Graph Explorer always reflects latest data when we land on '/'
    useEffect(() => {
        if (location.pathname === '/') {
            // Soft refresh; if already up-to-date it will be cheap
            refreshGraph();
        }
    }, [location.pathname, refreshGraph]);

    return (
        <div className="flex h-screen bg-background text-foreground font-sans">
            {/* Sidebar */}
            <aside className="w-64 border-r border-slate-200 dark:border-slate-800 p-6 space-y-8 flex flex-col bg-white dark:bg-slate-950 z-20 shadow-sm">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight mb-2 text-slate-900 dark:text-white flex items-center gap-2">
                        <Share2 className="h-6 w-6 text-blue-600" />
                        OrgIntel
                    </h1>
                </div>
                <nav className="space-y-1 flex-1">
                    <Link to="/" className="flex items-center gap-3 w-full px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-900 rounded-md">Graph Explorer</Link>
                    <Link to="/mention" className="flex items-center gap-3 w-full px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-900 rounded-md">Smart Mention</Link>
                    <Link to="/admin" className="flex items-center gap-3 w-full px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-900 rounded-md text-slate-600 dark:text-slate-400">Admin Panel</Link>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 relative">
                <header className="h-16 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between bg-white dark:bg-slate-950 z-10 shadow-sm relative">
                    <SearchDropdown
                        onSelect={handleSuggestionSelect}
                        onSearch={handleManualSearch}
                        initialValue={searchTerm}
                        onClear={clearFilter}
                    />
                </header>
                <div className={`flex-1 min-h-0 relative ${location.pathname === '/' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
                    {notification && (
                        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40">
                            <div
                                className={`px-4 py-2 rounded-md shadow-lg border text-sm font-medium ${notification.type === 'success'
                                        ? 'bg-green-50 text-green-800 border-green-200'
                                        : 'bg-red-50 text-red-800 border-red-200'
                                    }`}
                            >
                                {notification.message}
                            </div>
                        </div>
                    )}
                    {error && (
                        <div className="absolute top-4 left-4 z-40 max-w-xl">
                            <div className="px-4 py-2 rounded-md shadow-lg border text-sm font-medium bg-red-50 text-red-800 border-red-200">
                                Graph load error: {String(error?.message || error)}
                            </div>
                        </div>
                    )}
                    <Routes>
                        <Route path="/" element={
                            <div className="h-full w-full relative">
                                {isLoading && graphData.nodes.length === 0 && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 z-20">
                                        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                                    </div>
                                )}

                                <GraphRenderer
                                    graphData={graphData}
                                    onNodeClick={onNodeClick}
                                    onLinkClick={onLinkClick}
                                />

                                {selectedNode && (
                                    <NodeDetailsPanel
                                        node={selectedNode}
                                        onClose={deselectNode}
                                        onUpdate={() => {
                                            refreshGraph();
                                            // deselectNode(); // Don't necessarily deselect on update if we want to see changes
                                        }}
                                        onDelete={() => handleDeleteNode(selectedNode.id)}
                                    />
                                )}

                                {selectedLink && (
                                    <RelationshipDetailsPanel
                                        link={selectedLink}
                                        onClose={deselectLink}
                                        onUpdate={() => refreshGraph()}
                                    />
                                )}
                            </div>
                        } />
                        <Route path="/mention" element={<SmartMentionTool />} />
                        <Route path="/admin" element={<AdminPanel />} />
                        <Route path="/people/:email" element={<PersonProfile />} />
                        <Route path="/teams/:name" element={<TeamPage />} />
                    </Routes>
                </div>
            </main>
        </div>
    )
}

export default App
