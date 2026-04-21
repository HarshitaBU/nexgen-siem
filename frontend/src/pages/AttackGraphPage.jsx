import { useState, useEffect, useCallback, useRef } from 'react';
import { graphAPI } from '../lib/api';
import { riskColor } from '../lib/utils';
import TopBar from '../components/TopBar';
import { GitBranch, Info, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

// Node colors by type
const NODE_COLORS = {
  attacker: '#ef4444',
  victim: '#3b82f6',
  pivot: '#8b5cf6',
  target: '#f59e0b',
  firewall: '#10b981',
  server: '#06b6d4',
  default: '#64748b',
};

function getNodeColor(node) {
  return NODE_COLORS[node.node_type] || NODE_COLORS.default;
}

// Simple force-directed  layout using positions from API or computed
function CanvasGraph({ nodes, edges, width, height }) {
  const canvasRef = useRef(null);
  const [hovered, setHovered] = useState(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const dragStart = useRef(null);

  // Compute simple layout if no positions
  const computedNodes = nodes.map((n, i) => {
    if (n.x !== undefined) return n;
    const angle = (2 * Math.PI * i) / nodes.length;
    const r = Math.min(width, height) * 0.35;
    return {
      ...n,
      x: width / 2 + r * Math.cos(angle),
      y: height / 2 + r * Math.sin(angle),
    };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    // Draw edges
    edges.forEach(edge => {
      const src = computedNodes.find(n => n.id === edge.source || n.node_id === edge.source);
      const tgt = computedNodes.find(n => n.id === edge.target || n.node_id === edge.target);
      if (!src || !tgt) return;

      const risk = edge.risk_score || 0;
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(tgt.x, tgt.y);
      ctx.strokeStyle = `${riskColor(risk)}60`;
      ctx.lineWidth = Math.max(1, risk / 25);
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrow
      const ang = Math.atan2(tgt.y - src.y, tgt.x - src.x);
      const arLen = 8;
      const ax = tgt.x - arLen * Math.cos(ang);
      const ay = tgt.y - arLen * Math.sin(ang);
      ctx.beginPath();
      ctx.moveTo(tgt.x, tgt.y);
      ctx.lineTo(ax - 4 * Math.sin(ang), ay + 4 * Math.cos(ang));
      ctx.lineTo(ax + 4 * Math.sin(ang), ay - 4 * Math.cos(ang));
      ctx.closePath();
      ctx.fillStyle = `${riskColor(risk)}90`;
      ctx.fill();
    });

    // Draw nodes
    computedNodes.forEach(node => {
      const color = getNodeColor(node);
      const r = node === hovered ? 22 : 18;
      const risk = node.risk_score || 0;

      // Glow
      if (risk > 60) {
        ctx.beginPath();
        const grd = ctx.createRadialGradient(node.x, node.y, r, node.x, node.y, r + 16);
        grd.addColorStop(0, `${riskColor(risk)}40`);
        grd.addColorStop(1, 'transparent');
        ctx.arc(node.x, node.y, r + 16, 0, 2 * Math.PI);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      // Circle
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = `${color}20`;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Risk inner circle
      ctx.beginPath();
      ctx.arc(node.x, node.y, r * (risk / 100), 0, 2 * Math.PI);
      ctx.fillStyle = `${riskColor(risk)}30`;
      ctx.fill();

      // Label
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        (node.label || node.node_id || node.id || '').slice(0, 12),
        node.x,
        node.y + r + 14
      );

      // Type badge
      ctx.fillStyle = color;
      ctx.font = 'bold 9px Inter, sans-serif';
      ctx.fillText(
        (node.node_type || 'node').toUpperCase().slice(0, 4),
        node.x,
        node.y + 3.5
      );
    });

    ctx.restore();
  }, [computedNodes, edges, hovered, scale, offset, width, height]);

  function getNodeAt(ex, ey) {
    const cx = (ex - offset.x) / scale;
    const cy = (ey - offset.y) / scale;
    return computedNodes.find(n => Math.hypot(n.x - cx, n.y - cy) < 22);
  }

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ cursor: dragging.current ? 'grabbing' : 'grab', display: 'block' }}
        onMouseMove={e => {
          const rect = canvasRef.current.getBoundingClientRect();
          const ex = e.clientX - rect.left;
          const ey = e.clientY - rect.top;
          setHovered(getNodeAt(ex, ey));
          if (dragging.current) {
            setOffset(o => ({
              x: o.x + e.movementX,
              y: o.y + e.movementY,
            }));
          }
        }}
        onMouseDown={() => { dragging.current = true; }}
        onMouseUp={() => { dragging.current = false; }}
        onMouseLeave={() => { dragging.current = false; setHovered(null); }}
        onWheel={e => {
          e.preventDefault();
          setScale(s => Math.max(0.3, Math.min(3, s - e.deltaY * 0.001)));
        }}
      />

      {/* Hovered tooltip */}
      {hovered && (
        <div className="absolute top-3 right-3 glass rounded-xl p-4 animate-fade-in-up"
          style={{ border: '1px solid var(--border-bright)', minWidth: 200, zIndex: 10 }}>
          <p className="text-xs font-bold mb-2" style={{ color: getNodeColor(hovered) }}>
            {hovered.label || hovered.node_id}
          </p>
          {[
            ['Type', hovered.node_type],
            ['IP', hovered.source_ip],
            ['Risk', hovered.risk_score?.toFixed(1)],
            ['Events', hovered.event_count],
          ].filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => (
            <div key={k} className="flex justify-between text-xs mb-1">
              <span style={{ color: 'var(--text-muted)' }}>{k}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{String(v)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Zoom controls */}
      <div className="absolute bottom-3 right-3 flex flex-col gap-1">
        <button className="btn btn-ghost" style={{ padding: '6px 8px' }}
          onClick={() => setScale(s => Math.min(3, s + 0.2))}>
          <ZoomIn size={14} />
        </button>
        <button className="btn btn-ghost" style={{ padding: '6px 8px' }}
          onClick={() => setScale(s => Math.max(0.3, s - 0.2))}>
          <ZoomOut size={14} />
        </button>
        <button className="btn btn-ghost" style={{ padding: '6px 8px' }}
          onClick={() => { setScale(1); setOffset({ x: 0, y: 0 }); }}>
          <RefreshCw size={14} />
        </button>
      </div>
    </div>
  );
}

export default function AttackGraphPage() {
  const [graphData, setGraphData] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 520 });
  const containerRef = useRef(null);

  const fetchGraph = useCallback(async () => {
    setLoading(true);
    try {
      const [gr, sr] = await Promise.all([graphAPI.get(), graphAPI.stats()]);
      setGraphData(gr.data);
      setStats(sr.data);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load attack graph');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchGraph(); }, [fetchGraph]);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: Math.max(450, entry.contentRect.height),
        });
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const nodes = graphData?.nodes || [];
  const edges = graphData?.edges || [];

  const nodeTypes = Object.entries(
    nodes.reduce((acc, n) => {
      const t = n.node_type || 'default';
      acc[t] = (acc[t] || 0) + 1;
      return acc;
    }, {})
  );

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <TopBar
        title="Temporal Attack Graph"
        subtitle="Time-aware attack chain visualization"
        onRefresh={fetchGraph}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Nodes', value: nodes.length, color: '#3b82f6' },
            { label: 'Edges', value: edges.length, color: '#8b5cf6' },
            { label: 'Attackers', value: nodes.filter(n => n.node_type === 'attacker').length, color: '#ef4444' },
            { label: 'Avg Risk', value: nodes.length ? (nodes.reduce((a, n) => a + (n.risk_score || 0), 0) / nodes.length).toFixed(1) : 0, color: '#f59e0b' },
          ].map(({ label, value, color }) => (
            <div key={label} className="glass rounded-xl p-4 flex items-center gap-3"
              style={{ border: '1px solid var(--border)' }}>
              <div className="w-2 h-8 rounded-full flex-shrink-0" style={{ background: color }} />
              <div>
                <div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{value}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Graph + legend */}
        <div className="flex gap-4">
          {/* Canvas */}
          <div ref={containerRef} className="glass rounded-xl flex-1 overflow-hidden"
            style={{ border: '1px solid var(--border)', minHeight: 500 }}>
            {loading ? (
              <div className="flex items-center justify-center h-96">
                <div className="text-center">
                  <div className="w-10 h-10 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mx-auto mb-3" />
                  <p style={{ color: 'var(--text-muted)' }}>Building attack graph…</p>
                </div>
              </div>
            ) : nodes.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-96 gap-3">
                <GitBranch size={40} style={{ color: 'var(--text-muted)' }} />
                <p style={{ color: 'var(--text-muted)' }}>No graph data yet — logs will populate this</p>
              </div>
            ) : (
              <CanvasGraph
                nodes={nodes}
                edges={edges}
                width={dimensions.width}
                height={dimensions.height}
              />
            )}
          </div>

          {/* Legend & node list */}
          <div className="glass rounded-xl p-4 flex flex-col gap-4" style={{ width: 220, border: '1px solid var(--border)', flexShrink: 0 }}>
            <div>
              <p className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>NODE TYPES</p>
              {Object.entries(NODE_COLORS).filter(([k]) => k !== 'default').map(([type, color]) => (
                <div key={type} className="flex items-center gap-2 mb-2">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
                  <span className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>{type}</span>
                  <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
                    {nodes.filter(n => n.node_type === type).length}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <p className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.08em' }}>TOP RISK NODES</p>
              {[...nodes].sort((a, b) => (b.risk_score || 0) - (a.risk_score || 0)).slice(0, 6).map((n) => (
                <div key={n.id || n.node_id} className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: riskColor(n.risk_score || 0) }} />
                  <span className="text-xs font-mono truncate flex-1" style={{ color: 'var(--text-secondary)', maxWidth: 110 }}>
                    {n.label || n.source_ip || n.node_id || '—'}
                  </span>
                  <span className="text-xs font-bold flex-shrink-0" style={{ color: riskColor(n.risk_score || 0) }}>
                    {Math.round(n.risk_score || 0)}
                  </span>
                </div>
              ))}
            </div>

            <div className="text-xs p-3 rounded-lg" style={{
              background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)', color: 'var(--text-muted)'
            }}>
              <Info size={12} className="mb-1" style={{ color: 'var(--accent-blue)' }} />
              Drag to pan · Scroll to zoom · Hover nodes for details
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
