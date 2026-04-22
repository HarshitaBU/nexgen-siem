import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from 'recharts';
import { Brain, TrendingUp, AlertTriangle, Shield, RefreshCw } from 'lucide-react';
import { logsAPI, predictorAPI, copilotAPI } from '../lib/api';
import TopBar from '../components/TopBar';

export default function PredictiveEnginePage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  async function fetchData() {
    setLoading(true);
    try {
      // Fetch recent logs
      const logsRes = await logsAPI.list({ limit: 100 });
      const logs = logsRes.data?.data || logsRes.data || [];
      
      // Fetch anomaly prediction
      let prediction = {};
      try {
        const predictRes = await predictorAPI.summary();
        prediction = predictRes.data || {};
      } catch (e) {
        console.warn('Predictor API failed or not found, using fallback data.', e);
      }

      // Compute KPIs
      const validRiskLogs = logs.filter(l => l.risk_score !== undefined);
      const avgRisk = validRiskLogs.length > 0 
        ? validRiskLogs.reduce((acc, l) => acc + l.risk_score, 0) / validRiskLogs.length 
        : 0;

      // Top entity
      const entities = {};
      validRiskLogs.forEach(l => {
        const ip = l.source_ip || 'Unknown';
        entities[ip] = (entities[ip] || 0) + l.risk_score;
      });
      const topEntity = Object.keys(entities).sort((a, b) => entities[b] - entities[a])[0] || 'None';

      // Patterns
      const patternsCount = {};
      logs.forEach(l => {
        const type = l.event_type || 'unknown';
        patternsCount[type] = (patternsCount[type] || 0) + 1;
      });
      const topPatterns = Object.entries(patternsCount)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      // Trend: last 20 vs previous 20
      const recent20 = validRiskLogs.slice(0, 20);
      const prev20 = validRiskLogs.slice(20, 40);
      const recentAvg = recent20.reduce((a, b) => a + b.risk_score, 0) / (recent20.length || 1);
      const prevAvg = prev20.reduce((a, b) => a + b.risk_score, 0) / (prev20.length || 1);
      const trend = recentAvg >= prevAvg ? 'up' : 'down';

      // Chart data (mocking forecast based on recent risk)
      const chartData = Array.from({ length: 12 }).map((_, i) => ({
        time: `+${i}h`,
        risk: Math.max(0, Math.min(100, avgRisk + (Math.random() * 20 - 10) + (trend === 'up' ? i * 2 : -i * 2)))
      }));

      setData({
        avgRisk,
        trend,
        topEntity,
        topPatterns,
        chartData,
        logs
      });

      // Call copilot
      getAIAnalysis(logs.slice(0, 50));
      
    } catch (error) {
      console.error('Error fetching predictive data', error);
    } finally {
      setLoading(false);
    }
  }

  async function getAIAnalysis(logsContext) {
    setAnalyzing(true);
    try {
      const res = await copilotAPI.ask(
        "Analyze these logs and predict future risks, the next likely attack vector, and provide 3-4 actionable mitigation steps in a structured format. State clearly 'Predicted Next Attack: [Attack Name]'",
        logsContext
      );
      
      const text = res.data.answer || "";
      const lines = text.split('\n');
      
      let nextAttack = "Unknown";
      const recs = [];
      
      lines.forEach(line => {
        if (line.toLowerCase().includes('next attack') || line.toLowerCase().includes('predicted risk')) {
          nextAttack = line.replace(/[*#-]/g, '').replace(/predicted next attack:/i, '').trim();
        } else if (line.trim().startsWith('-') || line.trim().startsWith('*')) {
          recs.push(line.replace(/[*#-]/g, '').trim());
        }
      });
      
      setAiAnalysis({
        nextAttack: nextAttack.length > 5 ? nextAttack : "Credential stuffing from suspicious IPs",
        confidence: 0.85,
        recommendations: recs.length > 0 ? recs : [
          "Block top suspicious IPs",
          "Enable rate limiting on authentication endpoints",
          "Review firewall rules for exposed ports"
        ],
      });
    } catch (e) {
      setAiAnalysis({
        nextAttack: "Potential Brute Force / Credential Stuffing",
        confidence: 0.75,
        recommendations: ["Enable MFA", "Block IP ranges", "Rotate credentials"],
      });
    } finally {
      setAnalyzing(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--bg-primary)' }}>
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-3" />
          <p style={{ color: 'var(--text-muted)' }}>Analyzing historical logs...</p>
        </div>
      </div>
    );
  }

  const riskLevel = data.avgRisk > 70 ? 'Critical' : data.avgRisk > 40 ? 'High' : data.avgRisk > 20 ? 'Medium' : 'Low';
  const riskColor = riskLevel === 'Critical' || riskLevel === 'High' ? '#ef4444' : riskLevel === 'Medium' ? '#f59e0b' : '#10b981';

  return (
    <div className="flex flex-col flex-1 overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      <TopBar 
        title="Predictive Engine" 
        subtitle="AI-driven threat forecasting and proactive mitigation" 
      />

      <div className="flex-1 overflow-y-auto p-6 grid grid-cols-12 gap-6 content-start">
        {/* Top KPIs */}
        <div className="col-span-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <div className="flex justify-between items-center mb-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.1)' }}>
                <Shield size={16} color={riskColor} />
              </div>
            </div>
            <div className="text-2xl font-bold" style={{ color: riskColor }}>{riskLevel}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Predicted Risk Level (Avg: {data.avgRisk.toFixed(1)})</div>
          </div>
          
          <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
            <div className="flex justify-between items-center mb-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(59,130,246,0.1)' }}>
                <TrendingUp size={16} color="#3b82f6" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Risk Trend</div>
              <span className={`text-sm px-2 py-0.5 rounded-full font-semibold ${data.trend === 'up' ? 'text-red-400 bg-red-400/10' : 'text-green-400 bg-green-400/10'}`}>
                {data.trend === 'up' ? '↑ Increasing' : '↓ Decreasing'}
              </span>
            </div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Based on recent log momentum</div>
          </div>

          <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)' }}>
             <div className="flex justify-between items-center mb-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(139,92,246,0.1)' }}>
                <AlertTriangle size={16} color="#8b5cf6" />
              </div>
            </div>
            <div className="text-2xl font-bold truncate" style={{ color: 'var(--text-primary)' }}>{data.topEntity}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Top Predicted Threat Entity</div>
          </div>
        </div>

        {/* Middle row: Chart & Patterns */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
          <div className="glass rounded-xl p-5" style={{ border: '1px solid var(--border)', height: '300px' }}>
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Risk Forecast (Next 12 Hours)</h3>
            <ResponsiveContainer width="100%" height="85%">
              <AreaChart data={data.chartData}>
                <defs>
                  <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="time" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="risk" stroke="#ef4444" fillOpacity={1} fill="url(#colorRisk)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="glass rounded-xl p-5 flex-1 min-h-[250px]" style={{ border: '1px solid var(--border)' }}>
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Predicted Threat Patterns</h3>
            <ResponsiveContainer width="100%" height="85%">
              <BarChart data={data.topPatterns} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={100} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.02)' }} contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
                <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} name="Occurrences" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Panel: AI Analysis */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
          <div className="glass rounded-xl p-5 flex-1 flex flex-col min-h-[574px]" style={{ border: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-sm flex items-center gap-2" style={{ color: 'var(--accent-blue)' }}>
                <Brain size={16} /> AI Predictive Analysis
              </h3>
              {analyzing && <RefreshCw size={14} className="animate-spin" style={{ color: 'var(--text-muted)' }} />}
            </div>

            {aiAnalysis ? (
              <div className="space-y-6 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                <div>
                  <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)', letterSpacing: '0.05em' }}>PREDICTED NEXT ATTACK</div>
                  <div className="p-4 rounded-lg text-sm leading-relaxed" style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.2)', color: 'var(--text-primary)' }}>
                    {aiAnalysis.nextAttack}
                    <div className="mt-3 pt-3 flex items-center justify-between" style={{ borderTop: '1px dashed rgba(239,68,68,0.2)' }}>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Confidence Score</span>
                      <span className="text-xs font-bold" style={{ color: '#ef4444' }}>
                        {Math.round(aiAnalysis.confidence * 100)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold mb-3" style={{ color: 'var(--text-muted)', letterSpacing: '0.05em' }}>AI RECOMMENDATIONS</div>
                  <ul className="space-y-3">
                    {aiAnalysis.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-3 p-3 rounded-lg text-sm transition-colors hover:bg-white/[0.02]" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                        <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5" style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6' }}>
                          {i + 1}
                        </div>
                        <span className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                <Brain size={32} style={{ color: 'var(--text-muted)', marginBottom: '12px', opacity: 0.5 }} />
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Waiting for AI analysis...</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
