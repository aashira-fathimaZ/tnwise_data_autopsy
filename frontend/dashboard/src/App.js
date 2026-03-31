import { useState, useEffect, useCallback, useRef } from "react";

const API = "http://localhost:5000/api";

const BUG_LABELS = {
  unit_mismatch: "Unit Mismatch",
  schema_drift: "Schema Drift",
  null_flood: "Null Flood",
  distribution_drift: "Distribution Drift",
};

const BUG_DESCRIPTIONS = {
  unit_mismatch: "Sensors report °C instead of °F",
  schema_drift: "Unexpected fields in sensor payload",
  null_flood: "Sensors go offline, send null values",
  distribution_drift: "Values spike outside normal range",
};

const SENSOR_NAMES = [
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
  "HVAC","BOILER","GRID","COOL","PRESS",
];

export default function App() {
  const [dark, setDark] = useState(true);
  const [status, setStatus] = useState({ status: "idle", bug_type: null });
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [batchCount, setBatchCount] = useState(0);
  const [clock, setClock] = useState(new Date());
  const [sensorStates, setSensorStates] = useState(Array(50).fill("idle"));
  const [voiceActive, setVoiceActive] = useState(false);
  const [newReport, setNewReport] = useState(false);
  const prevReportId = useRef(null);

  // ── Theme ────────────────────────────────────────────────────
  const t = dark ? {
    bg: "#060d1a",
    surface: "#0d1f35",
    surfaceAlt: "#0a1628",
    border: "#1a3a5c",
    borderAccent: "#2563eb",
    text: "#e2eeff",
    textMuted: "#4a7ab5",
    textDim: "#1e4a7a",
    accent: "#3b82f6",
    accentGlow: "#3b82f633",
    green: "#10b981",
    greenGlow: "#10b98133",
    red: "#ef4444",
    redGlow: "#ef444433",
    yellow: "#f59e0b",
    cardShadow: "0 4px 24px #00000066",
  } : {
    bg: "#f0f4ff",
    surface: "#ffffff",
    surfaceAlt: "#f8faff",
    border: "#dde8ff",
    borderAccent: "#3b82f6",
    text: "#0f1f3d",
    textMuted: "#4a6fa5",
    textDim: "#a0b4d6",
    accent: "#2563eb",
    accentGlow: "#2563eb22",
    green: "#059669",
    greenGlow: "#05966922",
    red: "#dc2626",
    redGlow: "#dc262622",
    yellow: "#d97706",
    cardShadow: "0 4px 24px #00000011",
  };

  // ── Live clock ───────────────────────────────────────────────
  useEffect(() => {
    const i = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(i);
  }, []);

  // ── Poll API ─────────────────────────────────────────────────
  const poll = useCallback(async () => {
    try {
      const [s, r, all] = await Promise.all([
        fetch(`${API}/status`).then(x => x.json()),
        fetch(`${API}/report`).then(x => x.json()),
        fetch(`${API}/reports`).then(x => x.json()),
      ]);
      setStatus(s);
      setReport(r);
      setHistory(all || []);
    } catch (e) {}
  }, []);

  useEffect(() => {
    poll();
    const i = setInterval(poll, 2000);
    return () => clearInterval(i);
  }, [poll]);

  // ── Detect new report ────────────────────────────────────────
  useEffect(() => {
    if (report && report.case_id !== prevReportId.current) {
      prevReportId.current = report.case_id;
      setNewReport(true);
      setTimeout(() => setNewReport(false), 3000);
    }
  }, [report?.case_id]);

  // ── Countdown ────────────────────────────────────────────────
  useEffect(() => {
    if (status.status === "running") {
      setCountdown(10);
      setBatchCount(c => c + 1);
      const t = setInterval(() => setCountdown(c => c > 0 ? c - 1 : 0), 1000);
      return () => clearInterval(t);
    }
  }, [status.status]);

  // ── Sensor grid animation ────────────────────────────────────
  useEffect(() => {
    if (status.status === "running") {
      setSensorStates(Array(50).fill("scanning"));
      return;
    }
    if (status.status === "healthy") {
      setSensorStates(Array(50).fill("healthy"));
      return;
    }
    if (status.status === "failed") {
      setSensorStates(Array(50).fill("failed"));
      return;
    }
    setSensorStates(Array(50).fill("idle"));
  }, [status.status]);

  // ── Voice readout ────────────────────────────────────────────
  useEffect(() => {
    if (report && status.status === "failed" && newReport) {
      const text = `Alert. Critical pipeline failure detected at Tamil Nadu Smart Manufacturing Plant Unit 3. ${report.executive_summary} Recommended action: ${report.recommendation}`;
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.88; u.pitch = 0.95;
      u.onstart = () => setVoiceActive(true);
      u.onend = () => setVoiceActive(false);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  }, [newReport]);

  // ── Actions ──────────────────────────────────────────────────
  const runHealthy = async () => {
    setLoading(true);
    await fetch(`${API}/run`, { method: "POST" });
    setLoading(false);
  };

  const injectBug = async (bug) => {
    setLoading(true);
    await fetch(`${API}/inject/${bug}`, { method: "POST" });
    setLoading(false);
  };

  const isRunning = status.status === "running";
  const isFailed = status.status === "failed";
  const isHealthy = status.status === "healthy";

  const statusConfig = {
    idle:    { label: "SYSTEM IDLE",       color: t.textMuted,  dot: t.textMuted },
    running: { label: `ANALYZING — ${countdown}s`, color: t.accent, dot: t.accent },
    healthy: { label: "ALL SYSTEMS NORMAL", color: t.green,    dot: t.green },
    failed:  { label: "PIPELINE FAILURE",   color: t.red,      dot: t.red },
  }[status.status] || { label: "UNKNOWN", color: t.textMuted, dot: t.textMuted };

  // ── Styles ───────────────────────────────────────────────────
  const s = {
    app: {
      minHeight: "100vh",
      background: t.bg,
      color: t.text,
      fontFamily: "'Courier New', 'Lucida Console', monospace",
      padding: "20px",
      transition: "all 0.3s ease",
    },
    card: {
      background: t.surface,
      border: `1px solid ${t.border}`,
      borderRadius: "10px",
      padding: "20px",
      boxShadow: t.cardShadow,
      transition: "all 0.3s ease",
    },
    label: {
      fontSize: "10px",
      color: t.textMuted,
      letterSpacing: "2px",
      marginBottom: "8px",
      textTransform: "uppercase",
    },
  };

  return (
    <div style={s.app}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes ping { 0%{transform:scale(1);opacity:1} 100%{transform:scale(2.5);opacity:0} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes scanline { 0%{background-position:0 0} 100%{background-position:0 100px} }
        @keyframes glow { 0%,100%{box-shadow:0 0 8px currentColor} 50%{box-shadow:0 0 20px currentColor} }
        .sensor-idle   { background: ${t.textDim}; }
        .sensor-scanning { background: ${t.accent}; animation: pulse 0.6s ease infinite; }
        .sensor-healthy  { background: ${t.green}; }
        .sensor-failed   { background: ${t.red}; animation: pulse 1s ease infinite; }
        .pulse-dot::after { content:''; position:absolute; inset:0; border-radius:50%; background:currentColor; animation: ping 1.5s ease infinite; }
        .new-report { animation: fadeIn 0.5s ease forwards; }
        .btn { transition: all 0.2s ease; cursor: pointer; font-family: inherit; }
        .btn:hover:not(:disabled) { filter: brightness(1.15); transform: translateY(-1px); }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .voice-wave span { display:inline-block; width:3px; height:12px; background:${t.accent}; border-radius:2px; margin:0 1px; animation: pulse ${Math.random()*0.3+0.4}s ease infinite; animation-delay: calc(var(--i) * 0.1s); }
      `}</style>

      {/* ── HEADER ─────────────────────────────────────────── */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"24px", paddingBottom:"16px", borderBottom:`1px solid ${t.border}` }}>
        <div style={{ display:"flex", alignItems:"center", gap:"16px" }}>
          <div style={{ position:"relative", width:"44px", height:"44px", background:`linear-gradient(135deg, ${t.accent}, ${t.red})`, borderRadius:"10px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"22px" }}>
            🔬
          </div>
          <div>
            <div style={{ fontSize:"22px", fontWeight:"900", letterSpacing:"4px", lineHeight:1 }}>
              <span style={{ color: t.text }}>DATA</span>
              <span style={{ color: t.red }}>AUTOPSY</span>
              <span style={{ fontSize:"10px", color: t.textMuted, marginLeft:"8px", letterSpacing:"2px", verticalAlign:"middle" }}>v1.0</span>
            </div>
            <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px", marginTop:"2px" }}>
              AI PIPELINE FAILURE ANALYSIS SYSTEM — TNSMP-U3
            </div>
          </div>
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:"20px" }}>
          {/* Voice indicator */}
          {voiceActive && (
            <div style={{ display:"flex", alignItems:"center", gap:"6px", color: t.accent, fontSize:"10px", letterSpacing:"1px" }}>
              <span>🔊</span>
              <div style={{ display:"flex", gap:"2px", alignItems:"center" }}>
                {[...Array(5)].map((_,i) => (
                  <div key={i} style={{ width:"3px", borderRadius:"2px", background:t.accent, animation:`pulse ${0.3+i*0.1}s ease infinite`, height:`${6+i*3}px` }} />
                ))}
              </div>
              <span>SPEAKING</span>
            </div>
          )}

          {/* Clock */}
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:"18px", fontWeight:"bold", color: t.accent, letterSpacing:"2px" }}>
              {clock.toLocaleTimeString("en-IN", { hour12:false })}
            </div>
            <div style={{ fontSize:"10px", color: t.textMuted }}>
              {clock.toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" })}
            </div>
          </div>

          {/* Theme toggle */}
          <div
            onClick={() => setDark(!dark)}
            style={{ width:"52px", height:"28px", borderRadius:"14px", background: dark ? t.accent : t.border, border:`1px solid ${t.border}`, cursor:"pointer", position:"relative", transition:"all 0.3s ease" }}
          >
            <div style={{ position:"absolute", top:"3px", left: dark ? "26px":"3px", width:"20px", height:"20px", borderRadius:"50%", background:"white", transition:"all 0.3s ease", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"11px" }}>
              {dark ? "🌙" : "☀️"}
            </div>
          </div>
        </div>
      </div>

      {/* ── STATUS BAR ─────────────────────────────────────── */}
      <div style={{ ...s.card, marginBottom:"20px", background: isFailed ? `${t.red}11` : isHealthy ? `${t.green}11` : isRunning ? `${t.accent}11` : t.surface, borderColor: statusConfig.color + "44" }}>
        <div style={{ display:"flex", alignItems:"center", gap:"16px" }}>
          {/* Pulsing dot */}
          <div style={{ position:"relative", flexShrink:0 }}>
            <div style={{ width:"16px", height:"16px", borderRadius:"50%", background: statusConfig.dot, color: statusConfig.dot, position:"relative" }} className={isRunning || isFailed ? "pulse-dot" : ""} />
          </div>

          <div style={{ flex:1 }}>
            <div style={{ fontSize:"11px", color: t.textMuted, letterSpacing:"2px", marginBottom:"2px" }}>PIPELINE STATUS</div>
            <div style={{ fontSize:"20px", fontWeight:"900", color: statusConfig.color, letterSpacing:"3px" }}>
              {statusConfig.label}
            </div>
          </div>

          <div style={{ display:"flex", gap:"20px" }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:"22px", fontWeight:"bold", color: t.accent }}>{batchCount}</div>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px" }}>BATCHES RUN</div>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:"22px", fontWeight:"bold", color: t.green }}>50</div>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px" }}>SENSORS</div>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:"22px", fontWeight:"bold", color: t.red }}>{history.length}</div>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px" }}>FAILURES</div>
            </div>
          </div>

          {/* Severity badge */}
          {isFailed && report && (
            <div style={{ background: t.red, color:"white", padding:"6px 16px", borderRadius:"6px", fontSize:"12px", fontWeight:"bold", letterSpacing:"2px", animation:"pulse 1.5s ease infinite", boxShadow:`0 0 20px ${t.red}` }}>
              {report.severity}
            </div>
          )}
        </div>

        {/* Progress bar */}
        {isRunning && (
          <div style={{ marginTop:"14px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:"4px" }}>
              <span style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px" }}>PROCESSING</span>
              <span style={{ fontSize:"10px", color: t.accent }}>{Math.round((10-countdown)*10)}%</span>
            </div>
            <div style={{ background: t.surfaceAlt, borderRadius:"4px", height:"6px", overflow:"hidden", border:`1px solid ${t.border}` }}>
              <div style={{ height:"100%", background:`linear-gradient(90deg, ${t.accent}, ${t.green})`, width:`${(10-countdown)*10}%`, transition:"width 1s ease", borderRadius:"4px" }} />
            </div>
          </div>
        )}
      </div>

      {/* ── MAIN GRID ──────────────────────────────────────── */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:"20px", marginBottom:"20px" }}>

        {/* Sensor Grid */}
        <div style={{ ...s.card }}>
          <div style={s.label}>SENSOR GRID — TNSMP-U3</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(10,1fr)", gap:"4px", marginBottom:"12px" }}>
            {sensorStates.map((state, i) => (
              <div
                key={i}
                title={`${SENSOR_NAMES[i]}-${String(i+1).padStart(2,"0")}`}
                className={`sensor-${state}`}
                style={{ height:"16px", borderRadius:"2px", cursor:"pointer", transition:"background 0.3s ease" }}
              />
            ))}
          </div>
          <div style={{ display:"flex", gap:"12px", flexWrap:"wrap" }}>
            {[
              { color: t.textDim, label:"IDLE" },
              { color: t.accent,  label:"SCANNING" },
              { color: t.green,   label:"HEALTHY" },
              { color: t.red,     label:"FAILED" },
            ].map(({ color, label }) => (
              <div key={label} style={{ display:"flex", alignItems:"center", gap:"4px" }}>
                <div style={{ width:"8px", height:"8px", borderRadius:"2px", background:color }} />
                <span style={{ fontSize:"9px", color: t.textMuted, letterSpacing:"1px" }}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pipeline Stages */}
        <div style={{ ...s.card }}>
          <div style={s.label}>PIPELINE STAGES</div>
          {[
            { name:"GENERATOR",  icon:"📡", desc:"Sensor data simulation",  stage:"generator" },
            { name:"INGEST",     icon:"📥", desc:"Structure validation",     stage:"ingest" },
            { name:"NORMALIZE",  icon:"🔍", desc:"Schema & unit checks",     stage:"normalize" },
            { name:"AGGREGATE",  icon:"📊", desc:"Data summarization",       stage:"aggregate" },
          ].map((item, i) => {
            const stageColor = isHealthy ? t.green : isFailed && item.stage === "normalize" ? t.red : isFailed && item.stage === "aggregate" ? t.yellow : isRunning ? t.accent : t.textMuted;
            const stageLabel = isHealthy ? "PASS" : isFailed && item.stage === "normalize" ? "FAIL" : isFailed && item.stage === "aggregate" ? "SKIP" : isRunning ? "···" : "—";
            return (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:"10px", padding:"8px 0", borderBottom: i<3 ? `1px solid ${t.border}` : "none" }}>
                <span style={{ fontSize:"16px", width:"24px" }}>{item.icon}</span>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:"11px", fontWeight:"bold", color: t.text, letterSpacing:"1px" }}>{item.name}</div>
                  <div style={{ fontSize:"10px", color: t.textMuted }}>{item.desc}</div>
                </div>
                <div style={{ fontSize:"10px", fontWeight:"bold", color: stageColor, letterSpacing:"1px" }}>
                  {stageLabel}
                </div>
                <div style={{ width:"8px", height:"8px", borderRadius:"50%", background: stageColor }} />
              </div>
            );
          })}
        </div>

        {/* Control Panel */}
        <div style={{ ...s.card }}>
          <div style={s.label}>DEMO CONTROL PANEL</div>

          <button
            className="btn"
            onClick={runHealthy}
            disabled={loading || isRunning}
            style={{ width:"100%", padding:"10px", marginBottom:"14px", background:`${t.green}22`, border:`1px solid ${t.green}`, borderRadius:"6px", color: t.green, fontSize:"11px", fontFamily:"inherit", letterSpacing:"1px" }}
          >
            ▶ RUN HEALTHY PIPELINE
          </button>

          <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px", marginBottom:"8px" }}>INJECT FAILURE TYPE:</div>

          {Object.entries(BUG_LABELS).map(([key, label]) => (
            <button
              key={key}
              className="btn"
              onClick={() => injectBug(key)}
              disabled={loading || isRunning}
              style={{ width:"100%", padding:"8px 10px", marginBottom:"6px", background:`${t.red}11`, border:`1px solid ${t.red}33`, borderRadius:"6px", color: t.red, fontSize:"10px", fontFamily:"inherit", textAlign:"left", letterSpacing:"1px", display:"flex", justifyContent:"space-between", alignItems:"center" }}
            >
              <span>⚠ {label.toUpperCase()}</span>
              <span style={{ color: t.textMuted, fontSize:"9px" }}>{BUG_DESCRIPTIONS[key]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── AUTOPSY REPORT ─────────────────────────────────── */}
      {report ? (
        <div className={newReport ? "new-report" : ""} style={{ ...s.card, border:`1px solid ${t.red}44`, marginBottom:"20px" }}>

          {/* Report header — medical file style */}
          <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:"20px", paddingBottom:"16px", borderBottom:`1px solid ${t.border}` }}>
            <div style={{ display:"flex", gap:"16px", alignItems:"flex-start" }}>
              <div style={{ fontSize:"32px" }}>📋</div>
              <div>
                <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"2px", marginBottom:"4px" }}>AUTOPSY REPORT — CASE FILE</div>
                <div style={{ fontSize:"18px", fontWeight:"900", color: t.text, letterSpacing:"2px" }}>{report.case_id}</div>
                <div style={{ fontSize:"10px", color: t.textMuted, marginTop:"2px" }}>
                  {report.timestamp ? new Date(report.timestamp).toLocaleString("en-IN") : "—"} &nbsp;|&nbsp; Tamil Nadu Smart Manufacturing Plant — Unit 3
                </div>
              </div>
            </div>
            <div style={{ textAlign:"right", display:"flex", flexDirection:"column", gap:"8px", alignItems:"flex-end" }}>
              <div style={{ background: t.red, color:"white", padding:"6px 16px", borderRadius:"6px", fontSize:"13px", fontWeight:"bold", letterSpacing:"3px", boxShadow:`0 0 16px ${t.red}66` }}>
                {report.severity}
              </div>
              <div style={{ background:`${t.red}22`, border:`1px solid ${t.red}44`, color: t.red, padding:"4px 12px", borderRadius:"4px", fontSize:"10px", letterSpacing:"1px" }}>
                {report.failure_type?.toUpperCase()}
              </div>
            </div>
          </div>

          {/* Executive Summary */}
          <div style={{ background:`${t.red}0d`, borderLeft:`3px solid ${t.red}`, padding:"16px", borderRadius:"0 8px 8px 0", marginBottom:"16px" }}>
            <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"2px", marginBottom:"8px" }}>EXECUTIVE SUMMARY</div>
            <div style={{ fontSize:"13px", color: t.text, lineHeight:"1.7" }}>{report.executive_summary}</div>
          </div>

          {/* Stats row */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:"12px", marginBottom:"16px" }}>
            {[
              { label:"FAILURE TYPE",       value: report.failure_type,          color: t.red },
              { label:"AFFECTED SENSORS",   value: `${report.affected_sensor_count} / 50`, color: t.red },
              { label:"AFFECTED COMPONENTS",value: (report.affected_components || []).join(", ") || "—", color: t.yellow },
            ].map(({ label, value, color }) => (
              <div key={label} style={{ background: t.surfaceAlt, border:`1px solid ${t.border}`, borderRadius:"8px", padding:"14px" }}>
                <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"1px", marginBottom:"6px" }}>{label}</div>
                <div style={{ fontSize:"13px", fontWeight:"bold", color }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Root cause + Timeline */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginBottom:"16px" }}>
            <div style={{ background: t.surfaceAlt, border:`1px solid ${t.border}`, borderRadius:"8px", padding:"16px" }}>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"2px", marginBottom:"10px" }}>ROOT CAUSE ANALYSIS</div>
              <div style={{ fontSize:"12px", color: t.text, lineHeight:"1.7" }}>{report.root_cause}</div>
            </div>

            <div style={{ background: t.surfaceAlt, border:`1px solid ${t.border}`, borderRadius:"8px", padding:"16px" }}>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"2px", marginBottom:"10px" }}>FAILURE TIMELINE</div>
              {(report.failure_timeline || []).map((step, i) => (
                <div key={i} style={{ display:"flex", gap:"10px", marginBottom:"8px", alignItems:"flex-start" }}>
                  <div style={{ width:"18px", height:"18px", borderRadius:"50%", background:`${t.red}22`, border:`1px solid ${t.red}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"9px", color: t.red, flexShrink:0, marginTop:"1px" }}>{i+1}</div>
                  <div style={{ fontSize:"11px", color: t.text, lineHeight:"1.5" }}>{step}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Recommendation + Prevention */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px" }}>
            <div style={{ background:`${t.green}0d`, border:`1px solid ${t.green}33`, borderRadius:"8px", padding:"16px" }}>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"2px", marginBottom:"8px" }}>RECOMMENDED ACTION</div>
              <div style={{ fontSize:"12px", color: t.green, lineHeight:"1.7" }}>{report.recommendation}</div>
            </div>
            <div style={{ background:`${t.accent}0d`, border:`1px solid ${t.accent}33`, borderRadius:"8px", padding:"16px" }}>
              <div style={{ fontSize:"10px", color: t.textMuted, letterSpacing:"2px", marginBottom:"8px" }}>PREVENTION STRATEGY</div>
              <div style={{ fontSize:"12px", color: t.accent, lineHeight:"1.7" }}>{report.prevention || "Monitor pipeline logs continuously for early anomaly detection."}</div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ ...s.card, textAlign:"center", padding:"48px", marginBottom:"20px" }}>
          <div style={{ fontSize:"48px", marginBottom:"12px" }}>🔬</div>
          <div style={{ fontSize:"14px", color: t.textMuted, letterSpacing:"1px" }}>NO ACTIVE CASE FILE</div>
          <div style={{ fontSize:"11px", color: t.textDim, marginTop:"6px" }}>Inject a failure to generate an AI-powered autopsy report</div>
        </div>
      )}

      {/* ── FAILURE HISTORY ────────────────────────────────── */}
      {history.length > 0 && (
        <div style={{ ...s.card }}>
          <div style={s.label}>FAILURE HISTORY — {history.length} CASE{history.length > 1 ? "S" : ""}</div>
          <div style={{ display:"flex", flexDirection:"column", gap:"8px" }}>
            {[...history].reverse().slice(0, 5).map((h, i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:"12px", padding:"10px 14px", background: t.surfaceAlt, border:`1px solid ${t.border}`, borderRadius:"6px" }}>
                <div style={{ width:"8px", height:"8px", borderRadius:"50%", background: t.red, flexShrink:0 }} />
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:"11px", fontWeight:"bold", color: t.text, letterSpacing:"1px" }}>{h.case_id}</div>
                  <div style={{ fontSize:"10px", color: t.textMuted }}>{h.failure_type}</div>
                </div>
                <div style={{ fontSize:"10px", color: t.textMuted }}>{h.timestamp ? new Date(h.timestamp).toLocaleTimeString("en-IN") : "—"}</div>
                <div style={{ background:`${t.red}22`, border:`1px solid ${t.red}44`, color: t.red, padding:"2px 8px", borderRadius:"4px", fontSize:"10px", letterSpacing:"1px" }}>{h.severity}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── FOOTER ─────────────────────────────────────────── */}
      <div style={{ textAlign:"center", marginTop:"24px", paddingTop:"16px", borderTop:`1px solid ${t.border}` }}>
        <div style={{ fontSize:"10px", color: t.textDim, letterSpacing:"2px" }}>
          DATAAUTOPSY v1.0 — TNWISE 2026 — ENGINEERING DATA PLATFORMS & DECISION SYSTEMS
        </div>
        <div style={{ fontSize:"10px", color: t.textDim, marginTop:"4px", letterSpacing:"1px" }}>
          POWERED BY GROQ LLAMA 3.3 70B — TAMIL NADU SMART MANUFACTURING PLANT UNIT 3
        </div>
      </div>
    </div>
  );
}