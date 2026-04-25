import { useState, useEffect, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  RadialBarChart, RadialBar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, AreaChart, Area
} from "recharts";
import { logsAPI, alertsAPI } from "../lib/api";
import { useWebSocket } from "../lib/useWebSocket";
import { formatNumber } from "../lib/utils";

const COLORS = {
  critical: "#ef4444",
  warning: "#f59e0b",
  safe: "#22c55e",
  info: "#3b82f6",
  cyan: "#06b6d4",
  purple: "#8b5cf6",
  bg: "#030d1a",
  surface: "#071224",
  card: "rgba(6,20,45,0.85)",
  border: "rgba(56,139,255,0.12)",
  borderHover: "rgba(56,139,255,0.35)",
  text: "#e2e8f0",
  muted: "#64748b",
  dim: "#1e3a5f",
};

const eventTimeData = [
  { time: "00:00", events: 420, anomalies: 12 },
  { time: "02:00", events: 280, anomalies: 4 },
  { time: "04:00", events: 190, anomalies: 2 },
  { time: "06:00", events: 540, anomalies: 18 },
  { time: "08:00", events: 980, anomalies: 45 },
  { time: "10:00", events: 1240, anomalies: 67 },
  { time: "12:00", events: 1580, anomalies: 89 },
  { time: "14:00", events: 1320, anomalies: 54 },
  { time: "16:00", events: 1750, anomalies: 112 },
  { time: "18:00", events: 1430, anomalies: 78 },
  { time: "20:00", events: 890, anomalies: 33 },
  { time: "22:00", events: 610, anomalies: 21 },
];

const severityData = [
  { severity: "Critical", count: 247, fill: COLORS.critical },
  { severity: "High", count: 582, fill: "#f97316" },
  { severity: "Medium", count: 1243, fill: COLORS.warning },
  { severity: "Low", count: 3891, fill: COLORS.info },
  { severity: "Info", count: 5420, fill: COLORS.cyan },
];

const pieData = [
  { name: "Malware", value: 28, color: COLORS.critical },
  { name: "Intrusion", value: 22, color: "#f97316" },
  { name: "Auth Failure", value: 18, color: COLORS.warning },
  { name: "Data Exfil", value: 14, color: COLORS.purple },
  { name: "Recon", value: 11, color: COLORS.info },
  { name: "Other", value: 7, color: COLORS.muted },
];

const alertStatusData = [
  { period: "Mon", open: 45, resolved: 120, acknowledged: 34 },
  { period: "Tue", open: 67, resolved: 98, acknowledged: 45 },
  { period: "Wed", open: 89, resolved: 145, acknowledged: 23 },
  { period: "Thu", open: 34, resolved: 189, acknowledged: 67 },
  { period: "Fri", open: 112, resolved: 78, acknowledged: 89 },
  { period: "Sat", open: 23, resolved: 67, acknowledged: 12 },
  { period: "Sun", open: 18, resolved: 45, acknowledged: 9 },
];

const histogramData = [
  { hour: "0h", count: 234 },
  { hour: "1h", count: 178 },
  { hour: "2h", count: 312 },
  { hour: "3h", count: 456 },
  { hour: "4h", count: 389 },
  { hour: "5h", count: 567 },
  { hour: "6h", count: 723 },
  { hour: "7h", count: 891 },
  { hour: "8h", count: 1234 },
  { hour: "9h", count: 1567 },
  { hour: "10h", count: 1123 },
  { hour: "11h", count: 987 },
];

const riskGaugeData = [{ name: "Risk", value: 74, fill: COLORS.warning }];

const logSources = [
  { name: "Firewall-Primary", events: 45823, status: "critical", pct: 92 },
  { name: "AD-Controller-01", events: 38291, status: "warning", pct: 77 },
  { name: "EDR-Sensors", events: 29183, status: "safe", pct: 58 },
  { name: "Web-Proxy", events: 21847, status: "warning", pct: 44 },
  { name: "DHCP-Server", events: 14923, status: "safe", pct: 30 },
  { name: "VPN-Gateway", events: 9847, status: "critical", pct: 20 },
];

const topSystems = [
  { system: "WORKSTATION-0482", dept: "Finance", events: 1247, risk: "critical" },
  { system: "SRV-EXCHANGE-01", dept: "IT Infra", events: 987, risk: "high" },
  { system: "LAPTOP-EXEC-CEO", dept: "Executive", events: 856, risk: "critical" },
  { system: "APP-SERVER-PROD", dept: "Engineering", events: 743, risk: "medium" },
  { system: "DB-ORACLE-PRIMARY", dept: "Database", events: 612, risk: "high" },
];

const recentAlerts = [
  { id: "ALT-9821", title: "Brute Force Attack Detected", source: "Firewall-Primary", time: "2m ago", severity: "critical" },
  { id: "ALT-9820", title: "Suspicious PowerShell Execution", source: "WORKSTATION-0482", time: "5m ago", severity: "critical" },
  { id: "ALT-9819", title: "Unusual Outbound Traffic Spike", source: "Web-Proxy", time: "12m ago", severity: "warning" },
  { id: "ALT-9818", title: "Failed Admin Login x47", source: "AD-Controller-01", time: "18m ago", severity: "warning" },
  { id: "ALT-9817", title: "Lateral Movement Indicators", source: "EDR-Sensors", time: "24m ago", severity: "critical" },
  { id: "ALT-9816", title: "Data Staging Activity", source: "DB-ORACLE-PRIMARY", time: "31m ago", severity: "high" },
  { id: "ALT-9815", title: "New Admin Account Created", source: "AD-Controller-01", time: "45m ago", severity: "warning" },
  { id: "ALT-9814", title: "C2 Beacon Pattern", source: "LAPTOP-EXEC-CEO", time: "1h ago", severity: "critical" },
];

const liveEvents = [
  { ts: "16:42:03", type: "AUTH", msg: "Failed login from KIOSK-07", sev: "info" },
  { ts: "16:42:01", type: "NET", msg: "Port scan detected on 192.168.x.x", sev: "warning" },
  { ts: "16:41:58", type: "EDR", msg: "Process injection on SRV-EXCHANGE-01", sev: "critical" },
  { ts: "16:41:55", type: "FW", msg: "Blocked outbound 443 to suspicious IP", sev: "info" },
  { ts: "16:41:52", type: "AUTH", msg: "Admin privilege escalation attempt", sev: "critical" },
  { ts: "16:41:49", type: "FILE", msg: "Bulk file access by svc_backup", sev: "warning" },
  { ts: "16:41:46", type: "NET", msg: "DNS query for C2 domain blocked", sev: "critical" },
  { ts: "16:41:43", type: "AUTH", msg: "Successful login WORKSTATION-0482", sev: "info" },
];

const riskByEntity = [
  { entity: "Finance", score: 87, fill: COLORS.critical },
  { entity: "Executive", score: 81, fill: COLORS.critical },
  { entity: "IT Infra", score: 68, fill: "#f97316" },
  { entity: "Engineering", score: 54, fill: COLORS.warning },
  { entity: "HR", score: 41, fill: COLORS.info },
  { entity: "Marketing", score: 28, fill: COLORS.safe },
];

const mitreData = [
  { tactic: "Recon", count: 12, color: COLORS.info },
  { tactic: "Initial Access", count: 8, color: "#8b5cf6" },
  { tactic: "Execution", count: 23, color: COLORS.warning },
  { tactic: "Persistence", count: 15, color: "#f97316" },
  { tactic: "Priv Escalation", count: 19, color: COLORS.critical },
  { tactic: "Defense Evasion", count: 31, color: COLORS.critical },
  { tactic: "Credential Access", count: 27, color: COLORS.critical },
  { tactic: "Lateral Movement", count: 11, color: COLORS.warning },
  { tactic: "Exfiltration", count: 6, color: "#8b5cf6" },
];

const kpiCards = [
  {
    label: "Total Events",
    value: "2.84M",
    trend: "+12.4%",
    up: true,
    icon: "▦",
    color: COLORS.info,
    sub: "Last 24 hours",
  },
  {
    label: "Critical Events",
    value: "247",
    trend: "+34.2%",
    up: true,
    icon: "⚡",
    color: COLORS.critical,
    sub: "Needs immediate action",
  },
  {
    label: "Open Alerts",
    value: "1,384",
    trend: "-8.1%",
    up: false,
    icon: "◉",
    color: COLORS.warning,
    sub: "Across all sources",
  },
  {
    label: "Anomalies Detected",
    value: "535",
    trend: "+21.7%",
    up: true,
    icon: "◈",
    color: COLORS.purple,
    sub: "ML-detected deviations",
  },
];

const severityBadge = (s) => {
  const map = {
    critical: { bg: "rgba(239,68,68,0.15)", color: COLORS.critical, label: "CRITICAL" },
    high: { bg: "rgba(249,115,22,0.15)", color: "#f97316", label: "HIGH" },
    warning: { bg: "rgba(245,158,11,0.15)", color: COLORS.warning, label: "WARN" },
    medium: { bg: "rgba(245,158,11,0.15)", color: COLORS.warning, label: "MED" },
    info: { bg: "rgba(59,130,246,0.15)", color: COLORS.info, label: "INFO" },
    safe: { bg: "rgba(34,197,94,0.15)", color: COLORS.safe, label: "SAFE" },
  };
  const m = map[s] || map.info;
  return (
    <span style={{
      background: m.bg, color: m.color,
      fontSize: 9, fontWeight: 700, letterSpacing: "0.08em",
      padding: "2px 7px", borderRadius: 4,
      border: `1px solid ${m.color}33`,
      fontFamily: "monospace",
    }}>{m.label}</span>
  );
};

const statusColor = (s) => ({
  critical: COLORS.critical,
  warning: COLORS.warning,
  safe: COLORS.safe,
  info: COLORS.info,
}[s] || COLORS.muted);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "#0a1628", border: `1px solid ${COLORS.border}`,
      borderRadius: 8, padding: "10px 14px", fontSize: 12,
    }}>
      <p style={{ color: COLORS.muted, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || COLORS.text, margin: "2px 0" }}>
          {p.name}: <strong>{p.value?.toLocaleString()}</strong>
        </p>
      ))}
    </div>
  );
};

const GaugeChart = ({ value }) => {
  const r = 70, cx = 90, cy = 90;
  const startAngle = 220;
  const endAngle = -40;
  const span = startAngle - endAngle;
  const angle = startAngle - (value / 100) * span;
  const toRad = (a) => (a * Math.PI) / 180;
  const px = (a) => cx + r * Math.cos(toRad(a));
  const py = (a) => cy - r * Math.sin(toRad(a));

  const segments = [
    { from: 220, to: 160, color: COLORS.safe },
    { from: 160, to: 80, color: COLORS.warning },
    { from: 80, to: -40, color: COLORS.critical },
  ];

  const arcPath = (from, to, radius) => {
    const laf = Math.abs(from - to) > 180 ? 1 : 0;
    return `M ${px(from)} ${py(from)} A ${radius} ${radius} 0 ${laf} 1 ${px(to)} ${py(to)}`;
  };

  const needleX = px(angle);
  const needleY = py(angle);
  const riskColor = value > 70 ? COLORS.critical : value > 40 ? COLORS.warning : COLORS.safe;

  return (
    <svg viewBox="0 0 180 130" style={{ width: "100%", maxWidth: 200 }}>
      {segments.map((s, i) => (
        <path key={i} d={arcPath(s.from, s.to, r)} fill="none"
          stroke={s.color} strokeWidth={10} strokeLinecap="round" opacity={0.25} />
      ))}
      <path d={arcPath(220, angle, r)} fill="none"
        stroke={riskColor} strokeWidth={10} strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={needleX} y2={needleY}
        stroke={riskColor} strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill={riskColor} />
      <circle cx={cx} cy={cy} r={3} fill="#0a1628" />
      <text x={cx} y={cy + 22} textAnchor="middle"
        fill={riskColor} fontSize={22} fontWeight={700}>{value}</text>
      <text x={cx} y={cy + 36} textAnchor="middle"
        fill={COLORS.muted} fontSize={9}>RISK SCORE</text>
      <text x={40} y={cy + 18} textAnchor="middle" fill={COLORS.safe} fontSize={8}>LOW</text>
      <text x={90} y={32} textAnchor="middle" fill={COLORS.warning} fontSize={8}>MED</text>
      <text x={140} y={cy + 18} textAnchor="middle" fill={COLORS.critical} fontSize={8}>HIGH</text>
    </svg>
  );
};

function useLiveEvents() {
  const [events, setEvents] = useState(liveEvents);
  const types = ["AUTH", "NET", "EDR", "FW", "FILE", "DNS", "SIEM"];
  const sevs = ["info", "info", "info", "warning", "warning", "critical"];
  const msgs = [
    "Login attempt on WORKSTATION-0491",
    "Unusual port activity on DMZ",
    "Registry modification detected",
    "Firewall rule triggered on ingress",
    "Encoded PowerShell execution",
    "DNS tunneling pattern identified",
    "New process tree spawned",
    "Memory injection attempt blocked",
  ];
  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      const ts = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      const newEv = {
        ts, type: types[Math.floor(Math.random() * types.length)],
        msg: msgs[Math.floor(Math.random() * msgs.length)],
        sev: sevs[Math.floor(Math.random() * sevs.length)],
      };
      setEvents(prev => [newEv, ...prev.slice(0, 7)]);
    }, 2000);
    return () => clearInterval(id);
  }, []);
  return events;
}

const Card = ({ children, style = {}, className = "" }) => (
  <div className={className} style={{
    background: "rgba(6,20,45,0.7)",
    border: `1px solid ${COLORS.border}`,
    borderRadius: 16,
    backdropFilter: "blur(12px)",
    transition: "border-color 0.25s, box-shadow 0.25s",
    ...style,
  }}
    onMouseEnter={e => {
      e.currentTarget.style.borderColor = COLORS.borderHover;
      e.currentTarget.style.boxShadow = `0 0 24px rgba(56,139,255,0.08)`;
    }}
    onMouseLeave={e => {
      e.currentTarget.style.borderColor = COLORS.border;
      e.currentTarget.style.boxShadow = "none";
    }}
  >{children}</div>
);

const SectionTitle = ({ children, accent }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
    <div style={{ width: 3, height: 18, background: accent || COLORS.info, borderRadius: 2 }} />
    <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.06em", color: COLORS.text, textTransform: "uppercase" }}>
      {children}
    </span>
  </div>
);

export default function SIEMDashboard() {
  const [logStats, setLogStats] = useState(null);
  const [alertStats, setAlertStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const { messages } = useWebSocket(['logs', 'alerts']);
  const [threatLevel, setThreatLevel] = useState("NORMAL");
  const [secScore, setSecScore] = useState(100);
  const [pulseOn, setPulseOn] = useState(true);

  const fetchData = async () => {
    try {
      const [ls, as, lRes] = await Promise.all([
        logsAPI.stats(),
        alertsAPI.stats(),
        logsAPI.list({ limit: 50 })
      ]);
      setLogStats(ls.data);
      setAlertStats(as.data);
      setLogs(lRes.data.data || []);
      
      // Dynamic Threat Level & Score
      const highRisk = (lRes.data.data || []).filter(l => l.risk_score > 70).length;
      if (highRisk > 10) setThreatLevel("CRITICAL");
      else if (highRisk > 3) setThreatLevel("HIGH");
      else if (highRisk > 0) setThreatLevel("ELEVATED");
      else setThreatLevel("NORMAL");

      setSecScore(Math.max(30, 100 - (as.data.critical_open * 10) - (as.data.high_open * 5)));
    } catch (e) {
      console.error("Dashboard Fetch Error:", e);
    }
  };

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 30000); // Poll every 30s as fallback
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setPulseOn(p => !p), 800);
    return () => clearInterval(id);
  }, []);

  // Update logs in real-time from WebSocket
  useEffect(() => {
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.type === 'log') {
        setLogs(prev => [lastMsg.data, ...prev.slice(0, 49)]);
      }
    }
  }, [messages]);

  const threatColor = threatLevel === "CRITICAL" ? COLORS.critical : threatLevel === "HIGH" ? COLORS.warning : threatLevel === "NORMAL" ? COLORS.safe : COLORS.warning;

  // Derive dynamic KPI cards from real data
  const dynamicKpiCards = [
    {
      label: "Total Events",
      value: formatNumber(logStats?.total_logs || 0),
      trend: "+12.4%", // Mock trends for now
      up: true,
      icon: "▦",
      color: COLORS.info,
      sub: "Historical database",
    },
    {
      label: "Critical Alerts",
      value: String(alertStats?.critical_open || 0),
      trend: "+34.2%",
      up: true,
      icon: "⚡",
      color: COLORS.critical,
      sub: "Needs immediate action",
    },
    {
      label: "Open Alerts",
      value: formatNumber(alertStats?.total_alerts || 0),
      trend: "-8.1%",
      up: false,
      icon: "◉",
      color: COLORS.warning,
      sub: "Total active signals",
    },
    {
      label: "Anomalies Detected",
      value: String(logs.filter(l => l.risk_score > 75).length),
      trend: "+21.7%",
      up: true,
      icon: "◈",
      color: COLORS.purple,
      sub: "High-risk deviations",
    },
  ];

  // Derive Pie Data from severity distribution
  const dynamicSeverityPie = (logStats?.severity_distribution || []).map(s => ({
    name: s.severity.toUpperCase(),
    value: s.count,
    color: s.severity.toLowerCase() === 'critical' ? COLORS.critical : 
           s.severity.toLowerCase() === 'high' ? "#f97316" : 
           s.severity.toLowerCase() === 'medium' ? COLORS.warning : COLORS.info
  }));

  const displayPieData = dynamicSeverityPie.length > 0 ? dynamicSeverityPie : pieData;
  const displayEvents = logs.length > 0 ? logs.slice(0, 8).map(l => ({
    ts: new Date(l.timestamp).toLocaleTimeString([], { hour12: false }),
    type: (l.event_type || 'SYS').toUpperCase(),
    msg: l.message || l.log_message,
    sev: l.severity?.toLowerCase() || 'info'
  })) : liveEvents;

  return (
    <div style={{
      minHeight: "100vh",
      background: `linear-gradient(135deg, #020b18 0%, #030e1f 50%, #050d1c 100%)`,
      fontFamily: "'Inter', 'DM Sans', system-ui, sans-serif",
      color: COLORS.text,
      padding: "0",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Grid overlay */}
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        backgroundImage: `
          linear-gradient(rgba(56,139,255,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(56,139,255,0.03) 1px, transparent 1px)
        `,
        backgroundSize: "40px 40px",
      }} />

      {/* Radial glow */}
      <div style={{
        position: "fixed", top: "-20%", left: "50%", transform: "translateX(-50%)",
        width: 800, height: 500, borderRadius: "50%",
        background: "radial-gradient(ellipse, rgba(56,139,255,0.06) 0%, transparent 70%)",
        pointerEvents: "none", zIndex: 0,
      }} />

      <div style={{ position: "relative", zIndex: 1, padding: "20px 28px" }}>

        {/* ── HEADER ── */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 24, paddingBottom: 16,
          borderBottom: `1px solid ${COLORS.border}`,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: `linear-gradient(135deg, ${COLORS.info}, #1d4ed8)`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 18, boxShadow: `0 0 20px rgba(59,130,246,0.4)`,
            }}>⬡</div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>
                AEGIS<span style={{ color: COLORS.info }}>CORE</span>
              </div>
              <div style={{ fontSize: 10, color: COLORS.muted, letterSpacing: "0.12em", textTransform: "uppercase" }}>
                Security Intelligence & Event Management
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* Threat Level */}
            <div style={{
              display: "flex", alignItems: "center", gap: 8, padding: "6px 14px",
              background: `${threatColor}15`, border: `1px solid ${threatColor}40`,
              borderRadius: 8,
            }}>
              <div style={{
                width: 8, height: 8, borderRadius: "50%", background: threatColor,
                boxShadow: pulseOn ? `0 0 8px ${threatColor}` : "none",
                transition: "box-shadow 0.3s",
              }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", color: threatColor }}>
                THREAT: {threatLevel}
              </span>
            </div>

            {/* Security Score */}
            <div style={{
              display: "flex", alignItems: "center", gap: 8, padding: "6px 14px",
              background: "rgba(139,92,246,0.1)", border: "1px solid rgba(139,92,246,0.25)",
              borderRadius: 8,
            }}>
              <span style={{ fontSize: 10, color: COLORS.muted, letterSpacing: "0.08em" }}>SEC SCORE</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: COLORS.warning }}>{secScore}</span>
              <span style={{ fontSize: 10, color: COLORS.muted }}>/100</span>
            </div>

            <div style={{ fontSize: 11, color: COLORS.muted, fontFamily: "monospace" }}>
              {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}<br />
              <span style={{ color: COLORS.cyan, fontSize: 13, fontWeight: 600 }}>
                {new Date().toLocaleTimeString("en-US", { hour12: false })}
              </span>
            </div>
          </div>
        </div>

        {/* ── KPI CARDS ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
          {dynamicKpiCards.map((k, i) => (
            <Card key={i} style={{ padding: "18px 20px", cursor: "default" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 10,
                  background: `${k.color}18`, border: `1px solid ${k.color}30`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 18, color: k.color,
                }}>{k.icon}</div>
                <span style={{
                  fontSize: 11, fontWeight: 600,
                  color: k.up ? "#4ade80" : "#f87171",
                  background: k.up ? "rgba(74,222,128,0.1)" : "rgba(248,113,113,0.1)",
                  padding: "3px 8px", borderRadius: 6,
                }}>
                  {k.up ? "↑" : "↓"} {k.trend}
                </span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", color: k.color, lineHeight: 1 }}>
                {k.value}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: COLORS.text, marginTop: 4 }}>{k.label}</div>
              <div style={{ fontSize: 11, color: COLORS.muted, marginTop: 2 }}>{k.sub}</div>
            </Card>
          ))}
        </div>

        {/* ── CHARTS ROW 1 ── */}
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>

          {/* Events Over Time */}
          <Card style={{ padding: "20px 20px 12px" }}>
            <SectionTitle accent={COLORS.cyan}>Events Over Time</SectionTitle>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={eventTimeData} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                <defs>
                  <linearGradient id="evGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.info} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={COLORS.info} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="anGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.critical} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={COLORS.critical} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,139,255,0.07)" />
                <XAxis dataKey="time" tick={{ fill: COLORS.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: COLORS.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="events" name="Events" stroke={COLORS.info} strokeWidth={2}
                  fill="url(#evGrad)" dot={false} activeDot={{ r: 4, fill: COLORS.info }} />
                <Area type="monotone" dataKey="anomalies" name="Anomalies" stroke={COLORS.critical} strokeWidth={2}
                  fill="url(#anGrad)" dot={false} activeDot={{ r: 4, fill: COLORS.critical }} />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          {/* Risk Score Gauge */}
          <Card style={{ padding: "20px", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <SectionTitle accent={COLORS.warning}>Global Risk Score</SectionTitle>
            <GaugeChart value={74} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, width: "100%", marginTop: 8 }}>
              {[["Low", "0–40", COLORS.safe], ["Med", "41–70", COLORS.warning], ["High", "71+", COLORS.critical]].map(([l, r, c]) => (
                <div key={l} style={{ textAlign: "center", padding: "6px 4px", background: `${c}10`, borderRadius: 6, border: `1px solid ${c}25` }}>
                  <div style={{ fontSize: 10, color: c, fontWeight: 700 }}>{l}</div>
                  <div style={{ fontSize: 9, color: COLORS.muted }}>{r}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* ── CHARTS ROW 2 ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>

          {/* Severity Distribution */}
          <Card style={{ padding: "20px 20px 12px" }}>
            <SectionTitle accent={COLORS.critical}>Severity Distribution</SectionTitle>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={severityData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barSize={22}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,139,255,0.07)" />
                <XAxis dataKey="severity" tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" name="Events" radius={[4, 4, 0, 0]}>
                  {severityData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>

          {/* Event Distribution Pie */}
          <Card style={{ padding: "20px" }}>
            <SectionTitle accent={COLORS.purple}>Event Distribution</SectionTitle>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <ResponsiveContainer width="60%" height={170}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={42} outerRadius={70}
                    dataKey="value" strokeWidth={0} paddingAngle={2}>
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} fillOpacity={0.85} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ flex: 1 }}>
                {displayPieData.map((d, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: d.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 10, color: COLORS.muted, flex: 1 }}>{d.name}</span>
                    <span style={{ fontSize: 10, color: COLORS.text, fontWeight: 600 }}>{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Alert Status Stacked Bar */}
          <Card style={{ padding: "20px 20px 12px" }}>
            <SectionTitle accent={COLORS.safe}>Alert Status by Day</SectionTitle>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={alertStatusData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,139,255,0.07)" />
                <XAxis dataKey="period" tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="resolved" name="Resolved" stackId="a" fill={COLORS.safe} fillOpacity={0.8} radius={[0, 0, 0, 0]} />
                <Bar dataKey="acknowledged" name="Ack'd" stackId="a" fill={COLORS.warning} fillOpacity={0.8} />
                <Bar dataKey="open" name="Open" stackId="a" fill={COLORS.critical} fillOpacity={0.8} radius={[3, 3, 0, 0]} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* ── EVENT FREQUENCY HISTOGRAM ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>

          <Card style={{ padding: "20px 20px 12px" }}>
            <SectionTitle accent={COLORS.cyan}>Event Frequency (Hourly)</SectionTitle>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={histogramData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,139,255,0.07)" />
                <XAxis dataKey="hour" tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" name="Events" fill={COLORS.cyan} fillOpacity={0.7} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          {/* Risk by Entity */}
          <Card style={{ padding: "20px 20px 12px" }}>
            <SectionTitle accent="#f97316">Risk Score by Department</SectionTitle>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={riskByEntity} layout="vertical" margin={{ top: 4, right: 30, bottom: 0, left: 60 }} barSize={12}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,139,255,0.07)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: COLORS.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="entity" tick={{ fill: COLORS.text, fontSize: 10 }} axisLine={false} tickLine={false} width={55} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="score" name="Risk Score" radius={[0, 4, 4, 0]}>
                  {riskByEntity.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* ── INTELLIGENCE PANELS ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>

          {/* Top Log Sources */}
          <Card style={{ padding: "20px" }}>
            <SectionTitle accent={COLORS.info}>Top Log Sources</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {logSources.map((src, i) => (
                <div key={i}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: statusColor(src.status) }} />
                      <span style={{ fontSize: 11, color: COLORS.text }}>{src.name}</span>
                    </div>
                    <span style={{ fontSize: 10, color: COLORS.muted, fontFamily: "monospace" }}>
                      {src.events.toLocaleString()}
                    </span>
                  </div>
                  <div style={{ height: 3, background: "rgba(255,255,255,0.06)", borderRadius: 2 }}>
                    <div style={{
                      height: "100%", borderRadius: 2, width: `${src.pct}%`,
                      background: statusColor(src.status),
                      transition: "width 0.5s ease",
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Source Systems */}
          <Card style={{ padding: "20px" }}>
            <SectionTitle accent={COLORS.warning}>Top Source Systems</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {topSystems.map((s, i) => (
                <div key={i} style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "8px 10px", borderRadius: 8,
                  background: i === 0 ? "rgba(239,68,68,0.07)" : "rgba(255,255,255,0.02)",
                  border: `1px solid ${i < 2 ? "rgba(239,68,68,0.15)" : "transparent"}`,
                }}>
                  <div>
                    <div style={{ fontSize: 11, fontFamily: "monospace", color: COLORS.text }}>{s.system}</div>
                    <div style={{ fontSize: 9, color: COLORS.muted }}>{s.dept}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10, color: COLORS.muted, fontFamily: "monospace" }}>
                      {s.events.toLocaleString()}
                    </span>
                    {severityBadge(s.risk)}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* MITRE ATT&CK */}
          <Card style={{ padding: "20px" }}>
            <SectionTitle accent={COLORS.critical}>MITRE ATT&CK Coverage</SectionTitle>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
              {mitreData.map((m, i) => (
                <div key={i} style={{
                  padding: "8px 6px", borderRadius: 7, textAlign: "center",
                  background: `${m.color}12`, border: `1px solid ${m.color}25`,
                  cursor: "pointer", transition: "all 0.2s",
                }}
                  onMouseEnter={e => { e.currentTarget.style.background = `${m.color}25`; e.currentTarget.style.transform = "scale(1.03)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = `${m.color}12`; e.currentTarget.style.transform = "scale(1)"; }}
                >
                  <div style={{ fontSize: 15, fontWeight: 700, color: m.color }}>{m.count}</div>
                  <div style={{ fontSize: 8, color: COLORS.muted, marginTop: 2, lineHeight: 1.2 }}>{m.tactic}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* ── ALERTS + LIVE STREAM ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

          {/* Recent Alerts Feed */}
          <Card style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <SectionTitle accent={COLORS.critical}>Recent Alerts Feed</SectionTitle>
              <span style={{
                fontSize: 10, color: COLORS.critical, fontWeight: 600,
                background: "rgba(239,68,68,0.1)", padding: "3px 10px", borderRadius: 20,
                border: "1px solid rgba(239,68,68,0.25)",
              }}>
                {recentAlerts.filter(a => a.severity === "critical").length} CRITICAL
              </span>
            </div>
            <div style={{
              maxHeight: 280, overflowY: "auto",
              scrollbarWidth: "thin", scrollbarColor: `${COLORS.dim} transparent`,
            }}>
              {recentAlerts.map((a, i) => (
                <div key={i} style={{
                  display: "flex", alignItems: "flex-start", gap: 10,
                  padding: "10px 0",
                  borderBottom: `1px solid ${COLORS.border}`,
                }}>
                  <div style={{
                    width: 3, alignSelf: "stretch", borderRadius: 2, flexShrink: 0,
                    background: statusColor(a.severity),
                  }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {a.title}
                      </span>
                      {severityBadge(a.severity)}
                    </div>
                    <div style={{ display: "flex", gap: 10, marginTop: 3 }}>
                      <span style={{ fontSize: 10, color: COLORS.muted, fontFamily: "monospace" }}>{a.id}</span>
                      <span style={{ fontSize: 10, color: COLORS.muted }}>·</span>
                      <span style={{ fontSize: 10, color: COLORS.cyan }}>{a.source}</span>
                      <span style={{ fontSize: 10, color: COLORS.muted }}>· {a.time}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Live Events Stream */}
          <Card style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <SectionTitle accent={COLORS.safe}>Live Event Stream</SectionTitle>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{
                  width: 7, height: 7, borderRadius: "50%", background: COLORS.safe,
                  boxShadow: pulseOn ? `0 0 8px ${COLORS.safe}` : "none",
                  transition: "box-shadow 0.3s",
                }} />
                <span style={{ fontSize: 10, color: COLORS.safe, fontWeight: 600, letterSpacing: "0.08em" }}>LIVE</span>
              </div>
            </div>
            <div style={{
              maxHeight: 280, overflowY: "auto",
              scrollbarWidth: "thin", scrollbarColor: `${COLORS.dim} transparent`,
              fontFamily: "monospace",
            }}>
              {displayEvents.map((ev, i) => (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "7px 8px", borderRadius: 6, marginBottom: 4,
                  background: i === 0 ? "rgba(56,139,255,0.06)" : "rgba(255,255,255,0.01)",
                  border: `1px solid ${i === 0 ? COLORS.border : "transparent"}`,
                  transition: "background 0.3s",
                }}>
                  <span style={{ fontSize: 10, color: COLORS.muted, flexShrink: 0 }}>{ev.ts}</span>
                  <span style={{
                    fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 4, flexShrink: 0,
                    background: `${statusColor(ev.sev)}18`, color: statusColor(ev.sev),
                    border: `1px solid ${statusColor(ev.sev)}30`,
                  }}>{ev.type}</span>
                  <span style={{ fontSize: 11, color: ev.sev === "critical" ? COLORS.critical : COLORS.text, flex: 1 }}>
                    {ev.msg}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: 20, paddingTop: 16, borderTop: `1px solid ${COLORS.border}`,
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <span style={{ fontSize: 10, color: COLORS.muted, fontFamily: "monospace" }}>
            AEGISCORE v5.0.0 · Advanced SOC Platform · Data refreshed every 30s
          </span>
          <div style={{ display: "flex", gap: 16 }}>
            {["All Sources", "Network", "Endpoints", "Identity", "Cloud"].map((tab, i) => (
              <span key={i} style={{
                fontSize: 11, color: i === 0 ? COLORS.info : COLORS.muted,
                cursor: "pointer", paddingBottom: 2,
                borderBottom: i === 0 ? `1px solid ${COLORS.info}` : "1px solid transparent",
                transition: "color 0.2s",
              }}
                onMouseEnter={e => e.currentTarget.style.color = COLORS.text}
                onMouseLeave={e => e.currentTarget.style.color = i === 0 ? COLORS.info : COLORS.muted}
              >{tab}</span>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}