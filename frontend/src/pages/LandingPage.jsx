import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

/* ─── DATA ─────────────────────────────────────────────────────────────── */
const features = [
  {
    title: "Real-Time Threat Monitoring",
    desc: "Continuously monitor logs and detect suspicious activities the instant they arise.",
    icon: "◈",
    accent: "#00d4ff",
    tag: "LIVE",
    image: " https://media.assettype.com/analyticsinsight%2F2025-11-17%2Fyai8f9ac%2F247-Threat-Monitoring-Made-Easy-with-Managed-Detection-and-Response.jpg?w=480&auto=format%2Ccompress&fit=max"
  },
  {
    title: "Predictive Engine",
    desc: "AI-driven forecasting surfaces threats before they materialize.",
    icon: "⬡",
    accent: "#7c3aed",
    tag: "AI",
    image: " https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRtanXKUcAw1U9KYcM8PTwPDX5PC_RjtwtOcw&s"
  },
  {
    title: "Attack Graph",
    desc: "Visualize attack paths, entity relationships, and lateral movement vectors.",
    icon: "◎",
    accent: "#10b981",
    tag: "VISUAL",
    image: "https://cdn.dribbble.com/userupload/3363467/file/original-b42e7d6fd44562f43de9b43921911465.png?format=webp&resize=400x300&vertical=center"
  },
  {
    title: "AI Security Copilot",
    desc: "Smart assistant delivering real-time threat insights and remediation steps.",
    icon: "✦",
    accent: "#f59e0b",
    tag: "COPILOT",
    image: " https://yourtechdiet.com/wp-content/uploads/2025/07/AI-Copilot.jpg"
  },
  {
    title: "Automated Reporting",
    desc: "Generate executive-ready risk reports instantly with one click.",
    icon: "▣",
    accent: "#ef4444",
    tag: "AUTO",
    image: " https://img.freepik.com/premium-vector/business-document-concept-documents-folder-financial-report-with-graphs-pen-vector-illustration-flat-style_165488-3162.jpg"
  },
  {
    title: "Defense Simulation",
    desc: "Run adversarial simulations to stress-test your defense posture.",
    icon: "◉",
    accent: "#06b6d4",
    tag: "SIM",
    image: " https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRO5Ios_60PPnajF-Ig5nByx9b_PZdCWKClmQ&s"
  }
];

const stats = [
  { value: 99.97, label: "Uptime SLA", suffix: "%" },
  { value: 2.4, label: "Avg Detection", suffix: "ms" },
  { value: 500, label: "Enterprise Clients", suffix: "+" },
  { value: 1.2, label: "Threats Blocked Daily", suffix: "B" }
];

const threatFeed = [
  { type: "BLOCKED", msg: "SQL injection attempt from 185.220.101.42", time: "0s ago", color: "#ef4444" },
  { type: "ALERT", msg: "Unusual login from IP 103.45.67.89 flagged", time: "3s ago", color: "#f59e0b" },
  { type: "BLOCKED", msg: "DDoS vector neutralized — 42k req/s", time: "7s ago", color: "#ef4444" },
  { type: "INFO", msg: "Threat model updated: CVE-2026-1337 patched", time: "12s ago", color: "#00d4ff" },
  { type: "BLOCKED", msg: "Brute-force attack stopped — 192.168.1.204", time: "18s ago", color: "#ef4444" },
];

/* ─── HELPERS ───────────────────────────────────────────────────────────── */
function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r},${g},${b}`;
}

/* ─── PARTICLE CANVAS ───────────────────────────────────────────────────── */
function ParticleCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    let animId;
    const W = canvas.width = window.innerWidth;
    const H = canvas.height = window.innerHeight;
    const pts = Array.from({ length: 80 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 1.5 + 0.5
    }));
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      pts.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,212,255,0.5)";
        ctx.fill();
      });
      pts.forEach((a, i) => pts.slice(i + 1).forEach(b => {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 120) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(0,212,255,${0.15 * (1 - d / 120)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }));
      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animId);
  }, []);
  return <canvas ref={ref} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />;
}

/* ─── TYPEWRITER ────────────────────────────────────────────────────────── */
function Typewriter({ texts, speed = 60 }) {
  const [idx, setIdx] = useState(0);
  const [displayed, setDisplayed] = useState("");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    const target = texts[idx];
    let timeout;
    if (!deleting && displayed.length < target.length) {
      timeout = setTimeout(() => setDisplayed(target.slice(0, displayed.length + 1)), speed);
    } else if (!deleting && displayed.length === target.length) {
      timeout = setTimeout(() => setDeleting(true), 2200);
    } else if (deleting && displayed.length > 0) {
      timeout = setTimeout(() => setDisplayed(displayed.slice(0, -1)), speed / 2);
    } else if (deleting && displayed.length === 0) {
      setDeleting(false);
      setIdx((idx + 1) % texts.length);
    }
    return () => clearTimeout(timeout);
  }, [displayed, deleting, idx, texts, speed]);
  return (
    <span style={{ color: "#00d4ff" }}>
      {displayed}
      <span style={{ animation: "blink 1s step-end infinite", opacity: 1 }}>|</span>
    </span>
  );
}

/* ─── STAT COUNTER ──────────────────────────────────────────────────────── */
function StatCounter({ value, suffix }) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      let start = 0;
      const step = value / 60;
      const t = setInterval(() => {
        start = Math.min(start + step, value);
        setCount(start);
        if (start >= value) clearInterval(t);
      }, 16);
      obs.disconnect();
    }, { threshold: 0.5 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [value]);
  const display = value % 1 === 0 ? Math.round(count) : count.toFixed(1);
  return <span ref={ref}>{display}{suffix}</span>;
}

/* ─── THREAT FEED ───────────────────────────────────────────────────────── */
function ThreatFeed() {
  const [items, setItems] = useState(threatFeed);
  useEffect(() => {
    const t = setInterval(() => {
      setItems(prev => [
        { ...prev[Math.floor(Math.random() * prev.length)], time: "just now" },
        ...prev.slice(0, 4)
      ]);
    }, 3500);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{
      background: "rgba(0,10,20,0.85)", border: "1px solid rgba(0,212,255,0.2)",
      borderRadius: 12, padding: "16px", fontFamily: "'JetBrains Mono', monospace",
      fontSize: 11, backdropFilter: "blur(12px)"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444", animation: "pulse 1.5s infinite", display: "inline-block" }} />
        <span style={{ color: "#00d4ff", letterSpacing: 2, fontSize: 10 }}>LIVE THREAT FEED</span>
      </div>
      <AnimatePresence mode="popLayout">
        {items.map((item, i) => (
          <motion.div key={`${item.msg}-${i}`}
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
            style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "5px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
            <span style={{ color: item.color, minWidth: 52, fontSize: 9, fontWeight: 700, letterSpacing: 1, marginTop: 1 }}>[{item.type}]</span>
            <span style={{ color: "rgba(200,220,240,0.75)", flex: 1 }}>{item.msg}</span>
            <span style={{ color: "rgba(100,130,160,0.6)", minWidth: 50, textAlign: "right" }}>{item.time}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ─── FEATURE CARD ──────────────────────────────────────────────────────── */
function FeatureCard({ f, i }) {
  const [hovered, setHovered] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: i * 0.07, duration: 0.5 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "relative", borderRadius: 14, overflow: "hidden",
        background: hovered
          ? `linear-gradient(135deg, rgba(0,10,25,0.95) 0%, rgba(${hexToRgb(f.accent)},0.08) 100%)`
          : "rgba(4,14,30,0.7)",
        border: `1px solid ${hovered ? f.accent + "60" : "rgba(0,212,255,0.12)"}`,
        backdropFilter: "blur(16px)",
        cursor: "default",
        transition: "all 0.3s ease",
        boxShadow: hovered ? `0 0 30px ${f.accent}20, inset 0 0 30px ${f.accent}08` : "none"
      }}
    >
      {/* image with overlay */}
      <div style={{ position: "relative", height: 160, overflow: "hidden" }}>
        <img
          src={f.image}
          alt={f.title}
          style={{
            width: "100%", height: "100%", objectFit: "cover",
            transform: hovered ? "scale(1.1)" : "scale(1)",
            transition: "transform 0.6s cubic-bezier(0.33, 1, 0.68, 1)",
            opacity: 0.55
          }}
        />
        <div style={{
          position: "absolute", inset: 0,
          background: `linear-gradient(to bottom, transparent, rgba(4,14,30,1))`
        }} />
      </div>

      {/* top bar accent */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: hovered ? `linear-gradient(90deg, transparent, ${f.accent}, transparent)` : "transparent", transition: "all 0.3s" }} />

      <div style={{ padding: "0 24px 26px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, marginTop: -20, position: "relative", zIndex: 2 }}>
          <span style={{ fontSize: 28, color: f.accent, lineHeight: 1, textShadow: hovered ? `0 0 15px ${f.accent}` : "none" }}>{f.icon}</span>
          <span style={{
            fontSize: 9, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 2,
            color: f.accent, border: `1px solid ${f.accent}50`, padding: "2px 7px", borderRadius: 4,
            background: "rgba(2,11,24,0.9)"
          }}>{f.tag}</span>
        </div>

        <h3 style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 600, fontFamily: "'Syne', sans-serif", color: "rgba(230,240,255,0.95)", letterSpacing: 0.3 }}>
          {f.title}
        </h3>
        <p style={{ margin: 0, fontSize: 13, color: "rgba(140,170,200,0.75)", lineHeight: 1.65 }}>{f.desc}</p>

        <div style={{ marginTop: 20, display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 12, color: f.accent, fontFamily: "'JetBrains Mono', monospace" }}>EXPLORE</span>
          <span style={{ color: f.accent, fontSize: 14 }}>→</span>
        </div>
      </div>
    </motion.div>
  );
}

/* ─── MAIN COMPONENT ────────────────────────────────────────────────────── */
export default function LandingPage() {
  const navigate = useNavigate();
  const { scrollY } = useScroll();
  const heroY = useTransform(scrollY, [0, 400], [0, -80]);
  const heroOp = useTransform(scrollY, [0, 350], [1, 0]);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=JetBrains+Mono:wght@400;700&display=swap');
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.5;transform:scale(1.4)} }
        @keyframes scanline { 0% { top: -5% } 100% { top: 105% } }
        @keyframes gridPulse { 0%,100%{opacity:0.12} 50%{opacity:0.2} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #020b18; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #020b18; }
        ::-webkit-scrollbar-thumb { background: rgba(0,212,255,0.3); border-radius: 4px; }
      `}</style>

      <div style={{ minHeight: "100vh", background: "#020b18", color: "#fff", fontFamily: "'Syne', sans-serif", overflowX: "hidden", position: "relative" }}>

        <div style={{
          position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
          backgroundImage: `linear-gradient(rgba(0,212,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,212,255,0.06) 1px, transparent 1px)`,
          backgroundSize: "50px 50px", animation: "gridPulse 4s ease-in-out infinite"
        }} />

        <div style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}><ParticleCanvas /></div>

        <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 1, overflow: "hidden", opacity: 0.03 }}>
          <div style={{ position: "absolute", left: 0, right: 0, height: "15%", background: "linear-gradient(180deg, transparent, rgba(0,212,255,0.8), transparent)", animation: "scanline 8s linear infinite" }} />
        </div>

        {/* ── NAVBAR ── */}
        <motion.nav initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ position: "sticky", top: 0, zIndex: 100, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 48px", background: "rgba(2,11,24,0.8)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,212,255,0.12)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, border: "2px solid #00d4ff", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
              <div style={{ width: 10, height: 10, background: "#00d4ff", borderRadius: 2, boxShadow: "0 0 10px #00d4ff" }} />
            </div>
            <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1, color: "#fff" }}>AEGIS<span style={{ color: "#00d4ff" }}>CORE</span></span>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button onClick={() => navigate("/login")} style={{ background: "none", border: "none", color: "rgba(200,220,240,0.7)", fontSize: 14, cursor: "pointer", fontFamily: "'Syne', sans-serif", padding: "8px 16px", borderRadius: 8 }}>Sign In</button>
            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} onClick={() => navigate("/register")} style={{ padding: "9px 22px", background: "linear-gradient(135deg, #0891b2, #0e7490)", border: "1px solid rgba(0,212,255,0.4)", color: "#fff", fontSize: 14, cursor: "pointer", fontFamily: "'Syne', sans-serif", fontWeight: 600, borderRadius: 10, letterSpacing: 0.5, boxShadow: "0 0 20px rgba(0,212,255,0.2)" }}>Get Started →</motion.button>
          </div>
        </motion.nav>

        {/* ── HERO ── */}
        <motion.section style={{ y: heroY, opacity: heroOp }}>
          <div style={{ position: "relative", zIndex: 2, maxWidth: 900, margin: "0 auto", padding: "100px 24px 60px", textAlign: "center" }}>
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(0,212,255,0.08)", border: "1px solid rgba(0,212,255,0.25)", padding: "6px 16px", borderRadius: 20, marginBottom: 32 }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", boxShadow: "0 0 8px #10b981" }} />
              <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: "#00d4ff", letterSpacing: 2 }}>NEXT-GEN SECURITY PLATFORM</span>
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.7 }} style={{ fontSize: "clamp(44px, 7vw, 80px)", fontWeight: 800, lineHeight: 1.08, letterSpacing: -1, marginBottom: 20 }}>
              Defend Against <span style={{ display: "block", minHeight: "1.1em" }}><Typewriter texts={["Zero-Day Threats", "Advanced Persistent Threats", "Insider Attacks", "Supply Chain Risks"]} speed={55} /></span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} style={{ fontSize: 17, color: "rgba(140,170,200,0.8)", maxWidth: 560, margin: "0 auto 40px", lineHeight: 1.7 }}>AI-powered security event monitoring and threat intelligence — detect, predict, and neutralize attacks before they breach your perimeter.</motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }} style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }} onClick={() => navigate("/register")} style={{ padding: "14px 32px", background: "linear-gradient(135deg, #0891b2 0%, #7c3aed 100%)", border: "none", color: "#fff", fontSize: 15, cursor: "pointer", fontFamily: "'Syne', sans-serif", fontWeight: 700, borderRadius: 12, boxShadow: "0 0 40px rgba(0,212,255,0.25)" }}>Start Free Trial →</motion.button>
              <motion.button whileHover={{ scale: 1.05, borderColor: "rgba(0,212,255,0.6)" }} whileTap={{ scale: 0.97 }} onClick={() => navigate("/login")} style={{ padding: "14px 32px", background: "rgba(0,212,255,0.06)", border: "1px solid rgba(0,212,255,0.25)", color: "rgba(200,225,255,0.9)", fontSize: 15, cursor: "pointer", fontFamily: "'Syne', sans-serif", fontWeight: 600, borderRadius: 12 }}>View Demo</motion.button>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.7 }} style={{ maxWidth: 720, margin: "0 auto 100px", padding: "0 24px", position: "relative", zIndex: 2 }}>
            <ThreatFeed />
          </motion.div>
        </motion.section>

        {/* ── STATS ── */}
        <section style={{ padding: "60px 24px", position: "relative", zIndex: 2 }}>
          <div style={{ maxWidth: 1000, margin: "0 auto", background: "rgba(0,8,20,0.6)", border: "1px solid rgba(0,212,255,0.12)", borderRadius: 20, padding: "48px", backdropFilter: "blur(20px)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 32 }}>
              {stats.map((s, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 42, fontWeight: 800, color: "#00d4ff", letterSpacing: -1, lineHeight: 1, textShadow: "0 0 30px rgba(0,212,255,0.5)" }}>
                    <StatCounter value={s.value} suffix={s.suffix} />
                  </div>
                  <div style={{ marginTop: 8, fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: "rgba(120,150,180,0.7)", letterSpacing: 2, textTransform: "uppercase" }}>{s.label}</div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section style={{ padding: "80px 24px 100px", maxWidth: 1200, margin: "0 auto", position: "relative", zIndex: 2 }}>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} style={{ textAlign: "center", marginBottom: 64 }}>
            <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono', monospace", color: "#00d4ff", letterSpacing: 3, display: "block", marginBottom: 16 }}>// PLATFORM CAPABILITIES</span>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 46px)", fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.1 }}>Every weapon you need<br /><span style={{ color: "rgba(120,150,200,0.6)" }}>in one arsenal</span></h2>
          </motion.div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 18 }}>
            {features.map((f, i) => <FeatureCard key={i} f={f} i={i} />)}
          </div>
        </section>

        {/* ── CTA ── */}
        <section style={{ padding: "80px 24px 100px", position: "relative", zIndex: 2 }}>
          <motion.div initial={{ opacity: 0, scale: 0.97 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} style={{ maxWidth: 780, margin: "0 auto", textAlign: "center", background: "linear-gradient(135deg, rgba(0,30,60,0.8) 0%, rgba(20,5,50,0.8) 100%)", border: "1px solid rgba(0,212,255,0.2)", borderRadius: 24, padding: "64px 48px", backdropFilter: "blur(20px)", boxShadow: "0 0 80px rgba(0,212,255,0.08)" }}>
            <h2 style={{ fontSize: "clamp(24px, 3.5vw, 40px)", fontWeight: 800, marginBottom: 16, lineHeight: 1.15 }}>Your first line of defense<br /><span style={{ color: "#00d4ff" }}>starts here</span></h2>
            <p style={{ fontSize: 16, color: "rgba(140,170,200,0.75)", marginBottom: 36 }}>Join 500+ enterprise security teams using AegisCore to stay ahead of adversaries — not chase them.</p>
            <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }} onClick={() => navigate("/register")} style={{ padding: "15px 40px", background: "linear-gradient(135deg, #0891b2 0%, #7c3aed 100%)", border: "none", color: "#fff", fontSize: 16, fontWeight: 700, borderRadius: 12, boxShadow: "0 0 40px rgba(0,212,255,0.3)" }}>Create Free Account →</motion.button>
          </motion.div>
        </section>

        {/* ── FOOTER ── */}
        <footer style={{ borderTop: "1px solid rgba(0,212,255,0.1)", padding: "32px 48px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, position: "relative", zIndex: 2 }}>
          <span style={{ fontSize: 13, fontFamily: "'JetBrains Mono', monospace", color: "rgba(80,110,140,0.6)" }}>© 2026 AEGISCORE · AI-POWERED THREAT DETECTION</span>
          <div style={{ display: "flex", gap: 24 }}>
            {["Privacy", "Terms", "Security", "Docs"].map(l => <span key={l} style={{ fontSize: 13, color: "rgba(100,140,180,0.5)", cursor: "pointer", fontFamily: "'JetBrains Mono', monospace" }}>{l}</span>)}
          </div>
        </footer>
      </div>
    </>
  );
}