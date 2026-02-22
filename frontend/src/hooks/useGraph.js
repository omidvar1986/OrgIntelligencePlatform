import { useState, useEffect, useCallback } from 'react';
import { fetchGraphData, fetchHealth, fetchFocusedGraph, deleteNode } from '../services/api';

export const useGraph = () => {
    const [graphData, setGraphData] = useState({ nodes: [], links: [] });
    const [fullGraphData, setFullGraphData] = useState({ nodes: [], links: [] });
    const [isConnected, setIsConnected] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [notification, setNotification] = useState(null);

    // Search & Filter State
    const [searchTerm, setSearchTerm] = useState('');
    const [isFiltered, setIsFiltered] = useState(false);
    const [scope, setScope] = useState('team');

    // Selection State
    const [selectedNode, setSelectedNode] = useState(null);
    const [selectedLink, setSelectedLink] = useState(null);

    // Initial Load
    useEffect(() => {
        const init = async () => {
            setIsLoading(true);
            try {
                const health = await fetchHealth();
                setIsConnected(health);
                const data = await fetchGraphData();
                setGraphData(data);
                setFullGraphData(data);
            } catch (err) {
                console.error("Graph load failed", err);
                setError(err);
            } finally {
                setIsLoading(false);
            }
        };
        init();
    }, []);

    const executeSearch = useCallback(async (query, searchScope) => {
        setIsLoading(true);
        setSelectedNode(null);
        setSelectedLink(null);
        setError(null);
        try {
            const result = await fetchFocusedGraph(query, searchScope);

            // Validate result structure
            if (!result || !result.nodes) {
                throw new Error("Invalid search result format");
            }

            setGraphData({
                nodes: result.nodes || [],
                links: result.links || [],
                query: query
            });
            setIsFiltered(true);
            setScope(searchScope);
            setSearchTerm(query);
            return result;
        } catch (err) {
            console.error("Search failed", err);
            setError(err.message || "Search failed");
            // If search fails, keep previous data or reset?
            // User likely expects UI feedback, but not a crash.
            // Let's not wipe graphData on error, but ensure loading stops.
            return null;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleManualSearch = useCallback(async (rawQuery) => {
        let query = (rawQuery || '').trim();
        if (!query) return;

        // If user types "Team X", strip the leading keyword for better matching
        if (/^team\s+/i.test(query)) {
            query = query.replace(/^team\s+/i, '').trim();
            if (!query) return;
        }

        // 1) Try team-focused search first (team + members + directory)
        let result = await executeSearch(query, 'team');

        // 2) If nothing was found, fall back to person-focused search
        if (!result || !Array.isArray(result.nodes) || result.nodes.length === 0) {
            await executeSearch(query, 'person');
        }
    }, [executeSearch]);

    const handleSuggestionSelect = useCallback(async (item, type) => {
        await executeSearch(item.name, type);
    }, [executeSearch]);

    const clearFilter = useCallback(() => {
        setIsLoading(true); // Briefly toggle to force re-render/cleanup if needed
        // Reset to full graph
        setGraphData({
            nodes: [...fullGraphData.nodes],
            links: [...fullGraphData.links],
            query: '' // Reset query to force key update in GraphRenderer if used
        });
        setIsFiltered(false);
        setSearchTerm('');
        setSelectedNode(null);
        setSelectedLink(null);
        setError(null); // Clear any previous search errors

        // Small timeout to allow UI to catch up
        setTimeout(() => setIsLoading(false), 50);
    }, [fullGraphData]);

    const refreshGraph = useCallback(async () => {
        setSelectedLink(null);
        if (isFiltered) {
            await executeSearch(searchTerm, scope);
        } else {
            setIsLoading(true);
            try {
                const data = await fetchGraphData();
                setGraphData(data);
                setFullGraphData(data);
            } catch (err) {
                console.error("Refresh failed", err);
            } finally {
                setIsLoading(false);
            }
        }
    }, [isFiltered, searchTerm, scope, executeSearch]);

    const notify = useCallback((type, message) => {
        setNotification({ type, message });
        window.setTimeout(() => setNotification(null), 4000);
    }, []);

    const onNodeClick = useCallback((node) => {
        const validGroups = ['Person', 'Team', 'Directory', 'Organization', 'Department', 'Role'];
        if (validGroups.includes(node.group)) {
            setSelectedLink(null);
            setSelectedNode(node);
        }
        console.log("Node clicked:", node);
    }, []);

    const onLinkClick = useCallback((link) => {
        if (!link) return;
        setSelectedNode(null);
        setSelectedLink(link);
        console.log("Link clicked:", link);
    }, []);

    const deselectNode = useCallback(() => {
        setSelectedNode(null);
    }, []);

    const deselectLink = useCallback(() => {
        setSelectedLink(null);
    }, []);

    const handleDeleteNode = useCallback(async (nodeId) => {
        const getEndpointId = (v) => (typeof v === 'object' && v !== null ? v.id : v);
        const removeFromGraph = (prev) => ({
            ...prev,
            nodes: (prev.nodes || []).filter((n) => n.id !== nodeId),
            links: (prev.links || []).filter((l) => {
                const s = getEndpointId(l.source);
                const t = getEndpointId(l.target);
                return s !== nodeId && t !== nodeId;
            })
        });

        setIsLoading(true);
        try {
            console.log(`[useGraph] Initiating deletion for node: ${nodeId}`);
            // Optimistic UI update (no reload)
            setGraphData(removeFromGraph);
            setFullGraphData(removeFromGraph);

            await deleteNode(nodeId);
            console.log(`[useGraph] Deletion successful for node: ${nodeId}`);
            setSelectedNode(null);
            setSelectedLink(null);
            await refreshGraph();
            notify('success', 'Node deleted successfully.');
        } catch (err) {
            console.error("[useGraph] Delete failed", err);
            notify('error', `Failed to delete node: ${err.message}`);
            await refreshGraph(); // restore consistent state
        } finally {
            setIsLoading(false);
        }
    }, [refreshGraph]);

    return {
        // State
        graphData,
        isConnected,
        isLoading,
        error,
        searchTerm,
        isFiltered,
        selectedNode,
        selectedLink,
        notification,

        // Actions
        executeSearch,
        handleManualSearch,
        handleSuggestionSelect,
        clearFilter,
        refreshGraph,
        onNodeClick,
        onLinkClick,
        deselectNode,
        deselectLink,
        handleDeleteNode,
        notify
    };
};
