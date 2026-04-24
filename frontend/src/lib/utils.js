// Severity → CSS class
export function severityClass(severity) {
  const map = {
    critical: 'badge-critical',
    high: 'badge-high',
    medium: 'badge-medium',
    low: 'badge-low',
    info: 'badge-info',
  };
  return map[severity?.toLowerCase()] || 'badge-info';
}

// Risk score → color
export function riskColor(score) {
  if (score > 85) return '#ef4444'; // Critical (Red)
  if (score > 70) return '#f97316'; // High (Orange)
  if (score >= 35) return '#f59e0b'; // Medium (Amber)
  return '#10b981'; // Low (Green)
}

// Risk score → label
export function riskLabel(score) {
  if (score > 85) return 'CRITICAL';
  if (score > 70) return 'HIGH';
  if (score >= 35) return 'MEDIUM';
  return 'LOW';
}

// Format timestamp
export function formatTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleString('en-US', {
    month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  });
}

// Format relative time
export function timeAgo(ts) {
  if (!ts) return '—';
  const diff = Date.now() - new Date(ts).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// Format number with K/M suffix
export function formatNumber(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

// Truncate string
export function truncate(str, len = 60) {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '…' : str;
}

// Event type → icon char (lucide handled in components)
export function eventTypeLabel(t) {
  const map = {
    authentication: 'Auth',
    network: 'Net',
    file_access: 'File',
    process: 'Proc',
    dns: 'DNS',
    web: 'Web',
    database: 'DB',
    system: 'Sys',
    unknown: '???',
  };
  return map[t] || t;
}

// Status → CSS
export function statusClass(status) {
  const map = {
    open: 'text-red-400',
    acknowledged: 'text-yellow-400',
    resolved: 'text-green-400',
    blocked: 'text-red-500 font-black',
    closed: 'text-gray-400',
  };
  return map[status] || 'text-gray-400';
}

// Generate random gradient for chart colors
export const CHART_COLORS = [
  '#3b82f6', '#8b5cf6', '#06b6d4', '#10b981',
  '#f59e0b', '#ef4444', '#ec4899', '#6366f1',
];

// Geolocation Cache (Persists for session)
const geoCache = new Map();

// Geolocation from IP (Multi-API Failover)
export async function getLocationFromIP(ip) {
  if (!ip) return "Regional Node";
  if (geoCache.has(ip)) return geoCache.get(ip);

  // Check for private IP ranges with segment mapping
  if (ip.startsWith("10.")) {
    let segment = "Core";
    if (ip.startsWith("10.10.")) segment = "Database";
    else if (ip.startsWith("10.0.")) segment = "User Device";
    const loc = `Data Center (${segment})`;
    geoCache.set(ip, loc);
    return loc;
  }
  
  if (ip.startsWith("192.168.")) {
    let segment = "Default";
    if (ip.startsWith("192.168.100.")) segment = "Gateway";
    const loc = `Corporate Network (${segment})`;
    geoCache.set(ip, loc);
    return loc;
  }
  
  if (ip.startsWith("172.")) {
    let segment = "Cloud Instance";
    if (ip.startsWith("172.16.")) segment = "Server Network";
    const loc = `Private Cloud (${segment})`;
    geoCache.set(ip, loc);
    return loc;
  }

  // Helper to format response
  const formatLoc = (city, country) => (city && country ? `${city}, ${country}` : country || null);

  // Primary API: ipapi.co
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`);
    if (res.ok) {
      const data = await res.json();
      if (!data.error) {
        const loc = formatLoc(data.city, data.country_name);
        if (loc) {
          geoCache.set(ip, loc);
          return loc;
        }
      }
    }
  } catch (e) {
    console.warn("Primary Geolocation API failed, trying fallback...");
  }

  // Fallback API: ipwho.is
  try {
    const res = await fetch(`https://ipwho.is/${ip}`);
    if (res.ok) {
      const data = await res.json();
      if (data.success) {
        const loc = formatLoc(data.city, data.country);
        if (loc) {
          geoCache.set(ip, loc);
          return loc;
        }
      }
    }
  } catch (e) {
    console.error("All Geolocation APIs failed:", e);
  }

  return "Regional Node";
}

// Alert Formatter Utility
export function formatAlertRow(alert) {
  if (!alert) return {};

  const sourceIP = alert.source_ip || "Public Origin";
  
  // IP range detection for location fallback
  let locationFallback = "External Network";
  if (sourceIP.startsWith("10.")) locationFallback = "Data Center";
  else if (sourceIP.startsWith("192.168.")) locationFallback = "Corporate Network";
  else if (sourceIP.startsWith("172.")) locationFallback = "Private Cloud";

  return {
    type: alert.type && alert.type !== "Unclassified Activity" ? alert.type : "Security Event",
    message: alert.message && alert.message !== "No message available" 
      ? alert.message 
      : `Suspicious activity detected from ${sourceIP}`,
    source_ip: sourceIP,
    location: alert.location || alert.geolocation?.country || locationFallback,
    username: alert.username || alert.user || "General System",
    status: alert.status || (
      (alert.severity?.toLowerCase() === 'high' || alert.severity?.toLowerCase() === 'critical') ? "BLOCKED" :
      (alert.severity?.toLowerCase() === 'medium') ? "OPEN" : "ALLOWED"
    ),
    time: alert.timestamp ? timeAgo(alert.timestamp) : "Real-time",
    risk: alert.risk_score !== undefined && alert.risk_score !== null ? alert.risk_score : 50,
  };
}
