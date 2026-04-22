import { useState, useEffect } from 'react';
import { Play, Square, Activity, ShieldAlert, Bot, CheckCircle, Crosshair, FileText, Shield, Wifi, Lock, Server } from 'lucide-react';
import { simulatorAPI, logsAPI, copilotAPI } from '../lib/api';
import TopBar from '../components/TopBar';

// Action definitions grouped by category
const ACTION_GROUPS = [
  {
    label: 'NETWORK ACTIONS',
    color: '#3b82f6',
    actions: [
      { id: 'Block IP', icon: Wifi, reduction: 40, color: '#ef4444', bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.25)' },
      { id: 'Rate Limit', icon: Activity, reduction: 20, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.25)' },
    ],
  },
  {
    label: 'IDENTITY ACTIONS',
    color: '#8b5cf6',
    actions: [
      { id: 'Enable MFA', icon: Lock, reduction: 50, color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.25)' },
    ],
  },
  {
    label: 'SYSTEM ACTIONS',
    color: '#10b981',
    actions: [
      { id: 'Quarantine', icon: Server, reduction: 50, color: '#ec4899', bg: 'rgba(236,72,153,0.08)', border: 'rgba(236,72,153,0.25)' },
      { id: 'False Positive', icon: Shield, reduction: 15, color: '#6b7280', bg: 'rgba(107,114,128,0.08)', border: 'rgba(107,114,128,0.25)' },
    ],
  },
];

export default function SimulationPage() {
  const [simulatorStatus, setSimulatorStatus] = useState(false);
  const [entities, setEntities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState(null);
  const [planning, setPlanning] = useState(false);
  const [actionLog, setActionLog] = useState([]);

  async function fetchStatus() {
    try {
      const res = await simulatorAPI.status();
      setSimulatorStatus(res.data.running);
      
      // Fetch risky entities from recent logs
      const logsRes = await logsAPI.list({ limit: 50 });
      const logs = logsRes.data?.data || logsRes.data || [];

      // Build entities with user + event_type info
      const ipData = {};
      logs.forEach(l => {
        if (l.source_ip && l.risk_score) {
          if (!ipData[l.source_ip] || l.risk_score > ipData[l.source_ip].score) {
            ipData[l.source_ip] = {
              score: l.risk_score,
              user: l.user || null,
              event_type: l.event_type || 'unknown',
            };
          }
        }
      });

      const topEntities = Object.entries(ipData)
        .map(([ip, data]) => ({
          ip,
          score: data.score,
          user: data.user,
          event_type: data.event_type,
          type: (data.event_type === 'authentication' || data.user) ? 'user' : 'network',
          status: 'active',
          mfa_enabled: false,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
        
      setEntities(topEntities);
    } catch (e) {
      console.warn('Status fetch failed. Make sure simulator API is running.', e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  async function toggleSimulator() {
    try {
      if (simulatorStatus) {
        await simulatorAPI.stop();
        setSimulatorStatus(false);
      } else {
        await simulatorAPI.start();
        setSimulatorStatus(true);
      }
    } catch (e) {
      console.error('Failed to toggle simulator', e);
    }
  }

  async function getMitigationPlan() {
    setPlanning(true);
    try {
      const res = await copilotAPI.ask(
        "Given these high-risk entities, provide exactly 4 specific, single-sentence mitigation actions to execute in a simulation to reduce risk. Include MFA recommendations for user-based threats.",
        { topEntities: entities }
      );
      
      const text = res.data.answer || "";
      const lines = text.split('\n').filter(l => l.trim().length > 10 && (l.includes('-') || l.includes('*') || /^\d/.test(l)));
      
      const actions = lines.map(l => l.replace(/^[^a-zA-Z]+/, '').trim()).slice(0, 4);
      
      setPlan(actions.length > 0 ? actions : [
        "Block the top suspicious IPs on the external firewall",
        "Enable MFA for users exhibiting authentication anomalies",
        "Quarantine endpoints exhibiting lateral movement",
        "Implement rate limiting for repeated authentication failures"
      ]);
    } catch (e) {
      setPlan([
        "Block the most active suspicious IP",
        "Enable MFA for compromised user accounts",
        "Quarantine compromised Host",
        "Enable Aggressive Rate Limiting"
      ]);
    } finally {
      setPlanning(false);
    }
  }

  function handleAction(actionType, target) {
    const actionDef = ACTION_GROUPS.flatMap(g => g.actions).find(a => a.id === actionType);
    const reduction = actionDef?.reduction || 20;

    if (actionType === 'Enable MFA') {
      // MFA-specific: mark as mfa_enabled and reduce risk
      setEntities(prev => prev.map(e => {
        if (e.ip === target || target === 'All') {
          return {
            ...e,
            score: Math.max(0, e.score - reduction),
            status: 'mitigated',
            mfa_enabled: true,
          };
        }
        return e;
      }));

      const targetEntity = entities.find(e => e.ip === target);
      const targetLabel = targetEntity?.user || target;

      const newLog = {
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        action: 'Enable MFA',
        target: targetLabel,
        result: `MFA enabled → Risk reduced by ${reduction}%`,
      };
      setActionLog(prev => [newLog, ...prev].slice(0, 15));
    } else {
      // Standard action
      setEntities(prev => prev.map(e => {
        if (e.ip === target || target === 'All') {
          return { ...e, score: Math.max(0, e.score - reduction), status: 'mitigated' };
        }
        return e;
      }));

      const newLog = {
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        action: actionType,
        target: target,
        result: `Risk reduced by ${reduction}%`,
      };
      setActionLog(prev => [newLog, ...prev].slice(0, 15));
    }
  }

  // Helper: should show MFA button for this entity?
  function shouldShowMFA(entity) {
    return entity.type === 'user' || entity.event_type === 'authentication' || entity.user;
  }

  if (loading && entities.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-3" />
          <p style={{ color: 'var(--text-muted)' }}>Loading simulator...</p>
        </div>
      </div>
    );
  }

  const activeTarget = entities.find(e => e.status !== 'mitigated');
  const allMitigated = entities.length === 0 || entities.every(e => e.status === 'mitigated');
  const hasUserEntity = entities.some(e => shouldShowMFA(e));

  return (
    <div className="flex flex-col flex-1 overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      <TopBar 
        title="Simulation & Mitigation" 
        subtitle="AI-driven interactive threat mitigation environment" 
      />

      <div className="flex-1 overflow-y-auto p-6 grid grid-cols-12 gap-6 content-start">
        {/* Left Column: Controls & Entities */}
        <div className="col-span-12 lg:col-span-6 flex flex-col gap-6">
          
          <div className="glass rounded-xl p-6 shadow-sm" style={{ border: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Activity size={18} /> Simulator Control
              </h2>
              <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2 ${simulatorStatus ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                <div className={`w-2 h-2 rounded-full ${simulatorStatus ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                {simulatorStatus ? 'RUNNING' : 'STOPPED'}
              </div>
            </div>
            
            <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Controls the background generation of logs and anomalies. Turn this on to simulate live traffic and test your mitigation strategies.
            </p>
            
            <button onClick={toggleSimulator} className={`btn w-full py-3 justify-center shadow-sm transition-all ${simulatorStatus ? 'btn-ghost text-red-400 hover:bg-red-500/10' : 'btn-primary'}`} style={simulatorStatus ? { border: '1px solid rgba(239,68,68,0.3)' } : {}}>
              {simulatorStatus ? <><Square size={16} className="mr-2" /> Stop Simulation</> : <><Play size={16} className="mr-2" /> Start Simulation</>}
            </button>
          </div>

          <div className="glass rounded-xl p-6 flex-1 shadow-sm min-h-[300px]" style={{ border: '1px solid var(--border)' }}>
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <ShieldAlert size={18} className="text-red-400" /> Current High-Risk Entities
            </h3>
            <div className="space-y-3">
              {entities.length === 0 ? (
                <div className="text-center py-10" style={{ border: '1px dashed var(--border)', borderRadius: '8px' }}>
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No high-risk entities detected.</p>
                </div>
              ) : (
                entities.map((ent, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 rounded-lg transition-colors hover:bg-white/[0.02]" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="font-mono text-sm font-semibold truncate" style={{ color: ent.status === 'mitigated' ? 'var(--text-muted)' : 'var(--accent-cyan)' }}>{ent.ip}</div>
                        {/* Type badge */}
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide"
                          style={{
                            background: ent.type === 'user' ? 'rgba(139,92,246,0.1)' : 'rgba(59,130,246,0.1)',
                            color: ent.type === 'user' ? '#8b5cf6' : '#3b82f6',
                            border: `1px solid ${ent.type === 'user' ? 'rgba(139,92,246,0.2)' : 'rgba(59,130,246,0.2)'}`,
                          }}>
                          {ent.type === 'user' ? 'User' : 'Network'}
                        </span>
                        {ent.mfa_enabled && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-green-500/10 text-green-500 border border-green-500/20">
                            MFA ✓
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-semibold capitalize" style={{ color: ent.status === 'mitigated' ? '#10b981' : 'var(--text-secondary)' }}>
                          {ent.status === 'mitigated' ? '✓ Mitigated' : 'Active Threat'}
                        </span>
                        {ent.user && (
                          <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                            · {ent.user}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end ml-3">
                      <span className="text-xl font-bold" style={{ color: ent.score > 70 ? '#ef4444' : ent.score > 40 ? '#f59e0b' : '#10b981' }}>
                        {Math.round(ent.score)}
                      </span>
                      <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Risk Score</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* Right Column: AI Mitigation & Action Simulator */}
        <div className="col-span-12 lg:col-span-6 flex flex-col gap-6">
          
          <div className="glass rounded-xl p-6 shadow-sm" style={{ border: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--accent-blue)' }}>
                <Bot size={18} /> AI Mitigation Planner
              </h3>
              <button onClick={getMitigationPlan} disabled={planning || entities.length === 0} className="btn btn-primary py-1.5 px-4 text-xs font-semibold shadow-sm">
                {planning ? (
                  <span className="flex items-center gap-2"><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Planning...</span>
                ) : 'Get Plan'}
              </button>
            </div>
            
            {plan ? (
              <div className="space-y-3 mt-5">
                {plan.map((step, i) => (
                  <div key={i} className="flex gap-3 p-3.5 rounded-lg transition-colors hover:bg-blue-500/10" style={{ background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.15)' }}>
                    <div className="w-5 h-5 rounded flex items-center justify-center font-bold text-xs flex-shrink-0" style={{ background: '#3b82f6', color: 'white' }}>{i + 1}</div>
                    <p className="text-sm font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>{step}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center" style={{ border: '1px dashed var(--border)', borderRadius: '8px' }}>
                <Bot size={24} className="mx-auto mb-2 opacity-50" style={{ color: 'var(--text-muted)' }} />
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Click "Get Plan" to generate AI-driven mitigation steps.</p>
              </div>
            )}
          </div>

          {/* Action Simulator — Grouped */}
          <div className="glass rounded-xl p-6 flex-1 shadow-sm min-h-[280px]" style={{ border: '1px solid var(--border)' }}>
            <h3 className="text-lg font-bold mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Crosshair size={18} className="text-purple-400" /> Action Simulator
            </h3>
            <p className="text-sm mb-5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Execute simulated actions against active threats. Actions are grouped by category.
            </p>
            
            <div className="space-y-4">
              {ACTION_GROUPS.map((group) => {
                // Filter: only show Identity actions if there's a user-type entity
                const showGroup = group.label === 'IDENTITY ACTIONS' ? hasUserEntity : true;
                if (!showGroup) return null;

                return (
                  <div key={group.label}>
                    <p className="text-[10px] font-bold mb-2 tracking-widest" style={{ color: group.color }}>
                      {group.label}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {group.actions.map((actionDef) => {
                        const Icon = actionDef.icon;
                        const target = activeTarget?.ip || 'All';
                        const disabled = allMitigated;

                        // For MFA: disable if the target already has MFA
                        const mfaDisabled = actionDef.id === 'Enable MFA' && activeTarget?.mfa_enabled;

                        return (
                          <button key={actionDef.id}
                            onClick={() => handleAction(actionDef.id, target)}
                            disabled={disabled || mfaDisabled}
                            className="flex items-center justify-center gap-2 py-3 px-3 rounded-lg text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
                            style={{
                              background: actionDef.bg,
                              border: `1px solid ${actionDef.border}`,
                              color: actionDef.color,
                              opacity: disabled || mfaDisabled ? 0.4 : 1,
                            }}>
                            <Icon size={14} />
                            {actionDef.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Bottom Row: Simulation Log */}
        <div className="col-span-12 glass rounded-xl p-6 shadow-sm mb-6" style={{ border: '1px solid var(--border)' }}>
          <h3 className="text-lg font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <FileText size={18} /> Simulation Log
          </h3>
          
          <div className="overflow-x-auto rounded-lg" style={{ border: '1px solid var(--border)' }}>
            <table className="w-full text-left text-sm" style={{ color: 'var(--text-secondary)' }}>
              <thead style={{ background: 'var(--bg-secondary)' }}>
                <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                  <th className="py-3 px-4 font-semibold text-xs tracking-wider uppercase">Time</th>
                  <th className="py-3 px-4 font-semibold text-xs tracking-wider uppercase">Action Taken</th>
                  <th className="py-3 px-4 font-semibold text-xs tracking-wider uppercase">Target</th>
                  <th className="py-3 px-4 font-semibold text-xs tracking-wider uppercase">Result</th>
                </tr>
              </thead>
              <tbody>
                {actionLog.length === 0 ? (
                  <tr><td colSpan="4" className="py-6 text-center" style={{ color: 'var(--text-muted)' }}>No simulation actions taken yet.</td></tr>
                ) : (
                  actionLog.map((log) => {
                    const isMFA = log.action === 'Enable MFA';
                    return (
                      <tr key={log.id} className="transition-colors hover:bg-white/[0.01]" style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">{log.timestamp}</td>
                        <td className="py-3 px-4 font-semibold">
                          <span className="inline-flex items-center gap-1.5" style={{ color: isMFA ? '#8b5cf6' : 'var(--text-primary)' }}>
                            {isMFA && <Lock size={12} />}
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs" style={{ color: 'var(--accent-cyan)' }}>{log.target}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${
                            isMFA 
                              ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' 
                              : 'bg-green-500/10 text-green-400 border-green-500/20'
                          }`}>
                            <CheckCircle size={12} /> {log.result}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
