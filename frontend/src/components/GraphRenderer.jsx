import React, { useEffect, useRef, useMemo, useCallback, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { resolveNodeColor, getRoleBorderColor, getPersonFillColor, COLOR_CONSTANTS } from '../utils/colorResolver';

const RoleLegend = ({ roles }) => {
    if (!roles || roles.length === 0) return null;

    return (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm rounded-lg shadow-lg px-4 py-2 flex gap-4 flex-wrap justify-center max-w-2xl border border-slate-200">
            {roles.map((role) => (
                <div key={role} className="flex items-center gap-2">
                    <div
                        className="w-3 h-3 rounded-full border-2"
                        style={{
                            backgroundColor: getPersonFillColor(),
                            borderColor: getRoleBorderColor(role)
                        }}
                    />
                    <span className="text-xs font-medium text-gray-700">{role}</span>
                </div>
            ))}
        </div>
    );
};

const GraphRenderer = ({
    graphData,
    onNodeClick,
    onLinkClick
}) => {
    const fgRef = useRef();
    const containerRef = useRef(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [hoverNode, setHoverNode] = useState(null);

    // Build directory lookup for teams (by id so resolution is deterministic)
    const directoryByTeamId = useMemo(() => {
        const lookup = new Map();
        graphData.links?.forEach(link => {
            if (link.type === 'HAS_TEAM') {
                const teamId = typeof link.target === 'object' && link.target != null ? link.target.id : link.target;
                const dirId = typeof link.source === 'object' && link.source != null ? link.source.id : link.source;
                if (teamId != null && dirId != null) lookup.set(teamId, dirId);
            }
        });
        return lookup;
    }, [graphData.links]);

    // Extract unique roles from graph data
    const uniqueRoles = useMemo(() => {
        const roles = new Set();
        graphData.nodes
            ?.filter(n => n.group === 'Person' && n.role)
            .forEach(n => roles.add(n.role));
        return Array.from(roles).sort();
    }, [graphData.nodes]);

    // Handle container resize
    useEffect(() => {
        if (!containerRef.current) return;

        const updateDimensions = () => {
            if (containerRef.current) {
                setDimensions({
                    width: containerRef.current.offsetWidth,
                    height: containerRef.current.offsetHeight
                });
            }
        };

        updateDimensions(); // Initial size

        if (typeof ResizeObserver !== 'undefined') {
            const resizeObserver = new ResizeObserver(() => {
                requestAnimationFrame(updateDimensions);
            });
            resizeObserver.observe(containerRef.current);
            return () => resizeObserver.disconnect();
        }

        window.addEventListener('resize', updateDimensions);
        const interval = window.setInterval(updateDimensions, 500);
        return () => {
            window.removeEventListener('resize', updateDimensions);
            window.clearInterval(interval);
        };
    }, []);

    // Memoize graph configuration (link color from central resolver)
    const graphConfig = useMemo(() => ({
        nodeLabel: "label",
        linkDirectionalArrowLength: 6,
        linkDirectionalArrowRelPos: 1,
        linkColor: () => COLOR_CONSTANTS.LINK_COLOR,
        linkWidth: 1.5,
    }), []);

    // Color context: same data used for layout so resolution is deterministic on re-render
    const colorContext = useMemo(() => ({
        directoryByTeamId,
        nodes: graphData.nodes ?? []
    }), [directoryByTeamId, graphData.nodes]);

    const NODE_RADIUS_BY_GROUP = { Organization: 4, Directory: 5, Team: 5.5, Person: 4 };
    const defaultRadius = 3.5;

    // Node painting: colors from colorResolver only
    const paintNode = useCallback((node, ctx, globalScale) => {
        const isHovered = hoverNode === node;
        const isMatchingSearch = graphData.query && node.label?.toLowerCase().includes(graphData.query.toLowerCase());

        const namePart = node.label || 'Unknown';
        const hasTag = node.group === 'Person' && node.tag;
        const separator = ' · ';
        const tagPart = hasTag ? node.tag : '';
        const displayLabel = hasTag ? `${namePart}${separator}${tagPart}` : namePart;
        const label = displayLabel;
        const fontSize = 12 / globalScale;
        ctx.font = `${isHovered ? 'bold' : '500'} ${fontSize}px "Inter", "Segoe UI", Sans-Serif`;
        const labelColor = isHovered ? '#000000' : '#334155';
        const tagColor = isHovered ? '#0369a1' : '#0ea5e9'; // blue-700 / blue-500 so tag stands out

        const { fill: baseColor, border: roleBorderColor } = resolveNodeColor(node, colorContext);
        const nodeRadius = NODE_RADIUS_BY_GROUP[node.group] ?? defaultRadius;

        const x = node.x;
        const y = node.y;

        if (Number.isFinite(x) && Number.isFinite(y)) {
            const finalRadius = isHovered ? nodeRadius * 1.2 : nodeRadius;

            // 1. Draw Outer Glow / Shadow
            ctx.beginPath();
            ctx.arc(x, y, finalRadius + 4, 0, 2 * Math.PI, false);
            const shadowGrad = ctx.createRadialGradient(x, y, finalRadius, x, y, finalRadius + 4);
            shadowGrad.addColorStop(0, isHovered ? `rgba(0,0,0,0.15)` : `rgba(0,0,0,0.05)`);
            shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = shadowGrad;
            ctx.fill();

            // 2. Pulse effect for search matches
            if (isMatchingSearch && !isHovered) {
                const pulse = (Math.sin(Date.now() / 300) + 1) / 2;
                ctx.beginPath();
                ctx.arc(x, y, finalRadius + (3 * pulse), 0, 2 * Math.PI, false);
                ctx.strokeStyle = baseColor;
                ctx.lineWidth = 1;
                ctx.stroke();
            }

            // 3. Draw Main Node with Radial Gradient for depth
            ctx.beginPath();
            ctx.arc(x, y, finalRadius, 0, 2 * Math.PI, false);

            const gradient = ctx.createRadialGradient(
                x - finalRadius / 3,
                y - finalRadius / 3,
                finalRadius / 4,
                x, y, finalRadius
            );
            gradient.addColorStop(0, '#FFFFFF');
            gradient.addColorStop(0.3, baseColor);
            gradient.addColorStop(1, baseColor);

            ctx.fillStyle = gradient;
            ctx.fill();

            // 4. Glassmorphic Stroke
            ctx.strokeStyle = isHovered ? '#FFFFFF' : 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // 5. Role-based accent border for Persons (from resolver)
            if (roleBorderColor != null) {
                ctx.beginPath();
                ctx.arc(x, y, finalRadius + 1.5, 0, 2 * Math.PI, false);
                ctx.strokeStyle = roleBorderColor;
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }

            // 6. Label with Pill Design (closer to node)
            const textY = y + finalRadius + 8;
            const metrics = ctx.measureText(label);
            const textWidth = metrics.width;
            const paddingX = 8 / globalScale;
            const paddingY = 4 / globalScale;

            const pillWidth = textWidth + (paddingX * 2);
            const pillHeight = fontSize + (paddingY * 2);
            const pillX = x - (pillWidth / 2);
            const pillY = textY - (pillHeight / 2);
            const borderRadius = pillHeight / 2;

            // Pill Background (Glassmorphic)
            ctx.beginPath();
            if (ctx.roundRect) {
                ctx.roundRect(pillX, pillY, pillWidth, pillHeight, borderRadius);
            } else {
                ctx.beginPath();
                ctx.moveTo(pillX + borderRadius, pillY);
                ctx.lineTo(pillX + pillWidth - borderRadius, pillY);
                ctx.arcTo(pillX + pillWidth, pillY, pillX + pillWidth, pillY + pillHeight, borderRadius);
                ctx.lineTo(pillX + pillWidth, pillY + pillHeight - borderRadius);
                ctx.arcTo(pillX + pillWidth, pillY + pillHeight, pillX + pillWidth - borderRadius, pillY + pillHeight, borderRadius);
                ctx.lineTo(pillX + borderRadius, pillY + pillHeight);
                ctx.arcTo(pillX, pillY + pillHeight, pillX, pillY + pillHeight - borderRadius, borderRadius);
                ctx.lineTo(pillX, pillY + borderRadius);
                ctx.arcTo(pillX, pillY, pillX + borderRadius, pillY, borderRadius);
                ctx.closePath();
            }
            ctx.fillStyle = isHovered ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.85)';
            ctx.shadowColor = 'rgba(0,0,0,0.1)';
            ctx.shadowBlur = 4;
            ctx.fill();

            // Pill Border
            ctx.strokeStyle = isHovered ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.1)';
            ctx.lineWidth = 0.5;
            ctx.stroke();

            ctx.shadowBlur = 0; // Clear shadow for text

            // Text: name and optional tag (tag in distinct color)
            ctx.textBaseline = 'middle';
            if (hasTag) {
                const wName = ctx.measureText(namePart).width;
                const wSep = ctx.measureText(separator).width;
                const wTag = ctx.measureText(tagPart).width;
                const totalWidth = wName + wSep + wTag;
                const startX = x - totalWidth / 2;
                ctx.textAlign = 'left';
                ctx.fillStyle = labelColor;
                ctx.fillText(namePart, startX, textY);
                ctx.fillText(separator, startX + wName, textY);
                ctx.fillStyle = tagColor;
                ctx.fillText(tagPart, startX + wName + wSep, textY);
            } else {
                ctx.textAlign = 'center';
                ctx.fillStyle = labelColor;
                ctx.fillText(label, x, textY);
            }
        }
    }, [colorContext, hoverNode, graphData.query]);

    // Center graph on significant updates
    useEffect(() => {
        if (graphData.nodes?.length > 0 && fgRef.current) {
            const isSmallGraph = graphData.nodes.length < 3;
            const timeout = setTimeout(() => {
                if (fgRef.current) {
                    if (isSmallGraph) {
                        fgRef.current.zoomToFit(400, 50);
                    } else {
                        fgRef.current.zoomToFit(400);
                    }
                    fgRef.current.d3ReheatSimulation();
                }
            }, 250);
            return () => clearTimeout(timeout);
        }
    }, [graphData.query, graphData.nodes?.length]);

    if (!graphData || !graphData.nodes) return null;

    return (
        <div ref={containerRef} className="absolute inset-0 overflow-hidden">
            {dimensions.width > 0 && dimensions.height > 0 && (
                <ForceGraph2D
                    key={graphData.query || 'main-graph'}
                    ref={fgRef}
                    width={dimensions.width}
                    height={dimensions.height}
                    graphData={graphData}
                    {...graphConfig}
                    onNodeClick={onNodeClick}
                    onLinkClick={onLinkClick}
                    onNodeHover={setHoverNode}
                    nodeCanvasObject={paintNode}
                    cooldownTicks={100}
                    d3AlphaDecay={0.02}
                    d3VelocityDecay={0.3}
                    enableNodeDrag={true}
                    pointerAreaPadding={10}
                />
            )}
            <RoleLegend roles={uniqueRoles} />
        </div>
    );
};

export default GraphRenderer;
