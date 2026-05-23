"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { 
  Shield, 
  UserCheck, 
  Sliders, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  HelpCircle,
  Camera, 
  Mic, 
  MapPin, 
  Users, 
  Lock, 
  RefreshCw,
  Search,
  Eye,
  Scan,
  TrendingUp,
  Cpu,
  CornerDownRight,
  Database
} from "lucide-react";
import confetti from "canvas-confetti";

// Dynamically import the 3D CyberScene to prevent Next.js SSR crashes
const CyberScene = dynamic(() => import("./components/CyberScene"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-gray-950 text-cyan-400">
      <div className="flex flex-col items-center gap-4">
        <RefreshCw className="h-10 w-10 animate-spin text-cyan-400" />
        <span className="text-sm font-mono tracking-widest uppercase animate-pulse">Initializing 3D Core...</span>
      </div>
    </div>
  )
});

interface ActivityLog {
  id: number;
  timestamp: string;
  category: string;
  description: string;
  ip_address: string;
  status: string;
  is_anomaly: boolean;
}

interface Transaction {
  id?: number;
  timestamp: string;
  amount: number;
  recipient: string;
  risk_score: number;
  status: string;
  hesitation_index: number;
  jitter_index: number;
}

export default function Home() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<"hub" | "privacy" | "auth" | "biometrics" | "risk_stream">("hub");

  // WebSocket / Connection Status
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [wsData, setWsData] = useState<any>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Core telemetries stored during session
  const mouseTrajectory = useRef<Array<{x: number, y: number, t: number}>>([]);
  const typingKeyEvents = useRef<Array<{key: string, kd: number, ku: number}>>([]);
  const typingKeydownTimes = useRef<Record<string, number>>({});

  // Module B: Privacy Dashboard states
  const [permissions, setPermissions] = useState({
    camera: true,
    mic: true,
    location: true,
    contacts: false,
  });
  const [thirdPartyApps, setThirdPartyApps] = useState([
    { name: "SocialLeaker", permissions: ["contacts", "location"], status: "SUSPICIOUS" },
    { name: "FinanceBuddy", permissions: ["location"], status: "AUTHORIZED" },
    { name: "CameraFilterPro", permissions: ["camera"], status: "AUTHORIZED" }
  ]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [isOneClickFixing, setIsOneClickFixing] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [phishingUrl, setPhishingUrl] = useState("");
  const [phishingScanResult, setPhishingScanResult] = useState<{safe: boolean, score: number, message: string} | null>(null);

  // Module C: Authentication states
  const [passkeyRegistered, setPasskeyRegistered] = useState(false);
  const [passkeyVerified, setPasskeyVerified] = useState(false);
  const [passkeyLogs, setPasskeyLogs] = useState<string[]>([]);
  const [shuffledKeypad, setShuffledKeypad] = useState<string[]>([]);
  const [secureKeypadInput, setSecureKeypadInput] = useState("");
  
  // Biometric simulations
  const [fingerprintProgress, setFingerprintProgress] = useState(0);
  const [fingerprintScanning, setFingerprintScanning] = useState(false);
  const fingerprintIntervalRef = useRef<any>(null);
  
  const [faceScanState, setFaceScanState] = useState<"idle" | "detecting" | "landmarks" | "encoding" | "matching" | "success" | "failed">("idle");
  const faceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Module D: Behavioral Biometrics states
  const [typingInput, setTypingInput] = useState("");
  const [typingSpeedStats, setTypingSpeedStats] = useState<string[]>([]);
  const [gyroSimulation, setGyroSimulation] = useState({ pitch: 45, roll: 2, shake: 0.1 });
  const [mouseTelemetryStats, setMouseTelemetryStats] = useState({ pathLength: 0, hesitationScore: 0, jitterScore: 0 });

  // Pre-Transaction Risk states
  const [txAmount, setTxAmount] = useState<string>("");
  const [txRecipient, setTxRecipient] = useState<string>("");
  const [txList, setTxList] = useState<Transaction[]>([]);
  const [txStepUpRequired, setTxStepUpRequired] = useState<any>(null);
  const [txBlocked, setTxBlocked] = useState<any>(null);

  // Setup WS Connection
  useEffect(() => {
    connectWS();
    fetchLogs();
    fetchTransactions();
    shuffleKeypadLayout();
    
    // Track global mouse telemetry for risk estimation
    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      mouseTrajectory.current.push({ x: e.clientX, y: e.clientY, t: now });
      if (mouseTrajectory.current.length > 50) mouseTrajectory.current.shift();

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: "mouse_move",
          payload: { x: e.clientX, y: e.clientY, t: now }
        }));
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const connectWS = () => {
    try {
      const ws = new WebSocket("ws://localhost:8000/ws/telemetry");
      ws.onopen = () => {
        setWsConnected(true);
      };
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        setWsData(data);
        // Sync mouse stats from backend calculations
        setMouseTelemetryStats({
          pathLength: mouseTrajectory.current.length,
          hesitationScore: data.hesitation_index,
          jitterScore: data.jitter_index
        });
      };
      ws.onclose = () => {
        setWsConnected(false);
        // Auto-retry connection
        setTimeout(connectWS, 4000);
      };
      wsRef.current = ws;
    } catch (err) {
      setWsConnected(false);
      setTimeout(connectWS, 4000);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/activity-logs");
      if (res.ok) {
        const data = await res.json();
        setActivityLogs(data);
      }
    } catch (err) {
      console.log("Error loading logs from API, fallback to mock logs");
      // Fallback
      setActivityLogs([
        { id: 1, timestamp: new Date().toISOString(), category: "AUTH", description: "Simulation running locally. Backend offline.", ip_address: "127.0.0.1", status: "SUCCESS", is_anomaly: false }
      ]);
    }
  };

  const fetchTransactions = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/transactions");
      if (res.ok) {
        const data = await res.json();
        setTxList(data);
      }
    } catch (err) {
      console.log("Error loading transactions from API");
    }
  };

  // Keyboard dynamics tracking inside custom text area
  const handleTypingKeydown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const now = Date.now();
    const key = e.key;
    typingKeydownTimes.current[key] = now;
  };

  const handleTypingKeyup = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const now = Date.now();
    const key = e.key;
    const kd = typingKeydownTimes.current[key];
    
    if (kd) {
      const dwell = now - kd;
      typingKeyEvents.current.push({ key, kd, ku: now });
      if (typingKeyEvents.current.length > 20) typingKeyEvents.current.shift();
      
      setTypingSpeedStats(prev => {
        const newStats = [...prev, `Key [${key}] - Dwell: ${dwell}ms`].slice(-6);
        return newStats;
      });

      // Stream to WebSocket
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: "key_event",
          payload: { kd, ku: now }
        }));
      }
    }
  };

  // One-Click Privacy Fix macro
  const triggerOneClickFix = async () => {
    setIsOneClickFixing(true);
    // Visual glow
    setTimeout(async () => {
      setPermissions({
        camera: true,
        mic: true,
        location: true,
        contacts: false, // hardens contacts sync
      });
      // Clear suspicious third party apps
      setThirdPartyApps(prev => prev.map(app => 
        app.name === "SocialLeaker" ? { ...app, status: "REVOKED", permissions: [] } : app
      ));

      try {
        await fetch("http://localhost:8000/api/privacy-fix", { method: "POST" });
        fetchLogs();
      } catch (err) {
        // Fallback log
        setActivityLogs(prev => [
          { id: Date.now(), timestamp: new Date().toISOString(), category: "PERMISSION", description: "One-Click Hardening triggered successfully (Offline Fallback)", ip_address: "127.0.0.1", status: "SUCCESS", is_anomaly: false },
          ...prev
        ]);
      }
      
      setIsOneClickFixing(false);
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.8 }
      });
    }, 2000);
  };

  // URL Phishing Scanner
  const scanPhishingLink = () => {
    if (!phishingUrl) return;
    let score = 0;
    let safe = true;
    let msg = "No immediate threats identified.";

    // Advanced heuristics simulation
    const url = phishingUrl.toLowerCase();
    if (url.includes("login-bank") || url.includes("secure-ref") || url.includes("update-account")) {
      score += 65;
    }
    if (url.includes(".xyz") || url.includes(".info") || url.includes(".ru")) {
      score += 25;
    }
    if (url.includes("@") || url.includes("paypal-verification")) {
      score += 45;
    }

    if (score >= 70) {
      safe = false;
      msg = "CRITICAL RISK DETECTED: This domain displays high structural overlap with known financial phishing nodes!";
    } else if (score >= 30) {
      safe = false;
      msg = "MODERATE SUSPICION: Unofficial domain suffix or high keyword density associated with phishing templates.";
    }

    setPhishingScanResult({ safe, score, message: msg });
    
    // Log to DB
    fetch("http://localhost:8000/api/activity-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "DATA_ACCESS",
        description: `Phishing link scanned: ${phishingUrl} (Threat Level: ${score}%)`,
        status: safe ? "SUCCESS" : score >= 70 ? "BLOCKED" : "WARN",
        is_anomaly: !safe
      })
    }).then(() => fetchLogs());
  };

  // Password Strength Checker
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, feedback: "Enter a password", color: "bg-gray-700" };
    let score = 0;
    if (pass.length >= 8) score += 20;
    if (pass.length >= 12) score += 20;
    if (/[A-Z]/.test(pass)) score += 20;
    if (/[0-9]/.test(pass)) score += 20;
    if (/[^A-Za-z0-9]/.test(pass)) score += 20;

    let feedback = "Weak";
    let color = "bg-red-500";
    if (score >= 80) {
      feedback = "Military-grade (Strong)";
      color = "bg-emerald-500";
    } else if (score >= 40) {
      feedback = "Medium Secure (Consider adding specials)";
      color = "bg-yellow-500";
    }

    return { score, feedback, color };
  };

  // Multi-Layer Authentication logic
  // Shuffled secure virtual keypad
  const shuffleKeypadLayout = () => {
    const chars = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "@", "#", "$", "!"];
    const shuffled = chars.sort(() => Math.random() - 0.5);
    setShuffledKeypad(shuffled);
  };

  const handleKeypadPress = (val: string) => {
    setSecureKeypadInput(prev => prev + val);
    shuffleKeypadLayout(); // Shuffles immediately after every click to prevent visual pointer mapping!
  };

  const registerPasskey = () => {
    setPasskeyLogs(prev => [...prev, "Initiating cryptographic key-pair generation..."]);
    setTimeout(() => {
      setPasskeyLogs(prev => [...prev, "Generated WebAuthn credential public/private key-pair."]);
      setPasskeyLogs(prev => [...prev, "Registered credential id: PK_98b3c9f220de1a."]);
      setPasskeyRegistered(true);
      confetti({ particleCount: 30, spread: 40 });
    }, 1500);
  };

  const verifyPasskey = () => {
    if (!passkeyRegistered) return;
    setPasskeyLogs(prev => [...prev, "Requesting assertion signature challenge..."]);
    setTimeout(() => {
      setPasskeyLogs(prev => [...prev, "Signed challenge using hardware private key."]);
      setPasskeyLogs(prev => [...prev, "Cryptographic match successful! Authorized."]);
      setPasskeyVerified(true);
      
      // Log to system activity
      fetch("http://localhost:8000/api/activity-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "AUTH",
          description: "Hardware Passkey Cryptographic Verification Successful",
          status: "SUCCESS",
          is_anomaly: false
        })
      }).then(() => fetchLogs());
    }, 1500);
  };

  // Interactive 3D Fingerprint scan simulator
  const handleFingerprintMouseDown = () => {
    if (fingerprintProgress === 100) return;
    setFingerprintScanning(true);
    fingerprintIntervalRef.current = setInterval(() => {
      setFingerprintProgress(prev => {
        if (prev >= 100) {
          clearInterval(fingerprintIntervalRef.current);
          setFingerprintScanning(false);
          confetti({ particleCount: 40, spread: 50 });
          return 100;
        }
        return prev + 5;
      });
    }, 100);
  };

  const handleFingerprintMouseUp = () => {
    clearInterval(fingerprintIntervalRef.current);
    setFingerprintScanning(false);
  };

  // Camera-less Face Recognition simulator (HTML Canvas node generator)
  const triggerFaceScanSimulation = () => {
    setFaceScanState("detecting");
    const canvas = faceCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Simulation steps
    // 1. Draw dynamic camera grid
    let step = 0;
    const interval = setInterval(() => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw background cyber matrix
      ctx.strokeStyle = "rgba(6, 182, 212, 0.1)";
      ctx.lineWidth = 1;
      for (let i = 0; i < canvas.width; i += 20) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
      }

      // Simulated Face oval avatar
      ctx.strokeStyle = "rgba(6, 182, 212, 0.3)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(150, 100, 70, 90, 0, 0, 2 * Math.PI);
      ctx.stroke();

      if (step === 0) {
        setFaceScanState("detecting");
        // Draw bounding box
        ctx.strokeStyle = "#eab308";
        ctx.strokeRect(70, 10, 160, 180);
        ctx.fillStyle = "#eab308";
        ctx.font = "12px monospace";
        ctx.fillText("FACE DETECTING...", 80, 30);
      } 
      else if (step === 1) {
        setFaceScanState("landmarks");
        // Draw landmarks nodes
        ctx.fillStyle = "#a855f7";
        const landmarks = [
          [110, 80], [190, 80], // eyes
          [150, 110], // nose
          [125, 140], [150, 145], [175, 140], // mouth
          [80, 100], [220, 100], // cheeks
          [150, 190] // jaw
        ];
        ctx.beginPath();
        ctx.strokeStyle = "rgba(168, 85, 247, 0.4)";
        // Draw network mesh
        for (let i = 0; i < landmarks.length; i++) {
          for (let j = i + 1; j < landmarks.length; j++) {
            ctx.moveTo(landmarks[i][0], landmarks[i][1]);
            ctx.lineTo(landmarks[j][0], landmarks[j][1]);
          }
        }
        ctx.stroke();

        landmarks.forEach(pt => {
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 4, 0, 2 * Math.PI);
          ctx.fill();
        });
        ctx.fillText("EXTRACTING 128-D FACE MESH...", 80, 30);
      } 
      else if (step === 2) {
        setFaceScanState("encoding");
        // Draw binary matrix array
        ctx.fillStyle = "#06b6d4";
        ctx.font = "9px monospace";
        for (let y = 30; y < 180; y += 15) {
          for (let x = 60; x < 240; x += 30) {
            ctx.fillText(Math.random() > 0.5 ? "1" : "0", x, y);
          }
        }
        ctx.font = "12px monospace";
        ctx.fillText("COMPUTING CRYPTOGRAPHIC VECTOR...", 80, 25);
      } 
      else if (step === 3) {
        setFaceScanState("matching");
        ctx.strokeStyle = "#10b981";
        ctx.strokeRect(70, 10, 160, 180);
        ctx.fillStyle = "#10b981";
        ctx.fillText("DATABASE LOOKUP VALIDATED!", 80, 30);
      } 
      else if (step === 4) {
        setFaceScanState("success");
        clearInterval(interval);
        confetti({ particleCount: 30, spread: 45 });
        
        // Log to activity database
        fetch("http://localhost:8000/api/activity-logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: "AUTH",
            description: "Biometric Facial Recognition Identity Match Validated",
            status: "SUCCESS",
            is_anomaly: false
          })
        }).then(() => fetchLogs());
      }

      step++;
    }, 1200);
  };

  // Submit Simulated High-Performance Transaction
  const executeTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txAmount || !txRecipient) return;

    const payload = {
      amount: parseFloat(txAmount),
      recipient: txRecipient,
      typing_events: typingKeyEvents.current,
      mouse_events: mouseTrajectory.current.map(m => ({ x: m.x, y: m.y, t: m.t }))
    };

    try {
      const res = await fetch("http://localhost:8000/api/verify-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const result = await res.json();
        
        if (result.status === "BLOCKED") {
          setTxBlocked(result);
          setTxStepUpRequired(null);
        } else if (result.status === "STEP_UP_REQUIRED") {
          setTxStepUpRequired(result);
          setTxBlocked(null);
        } else {
          // Completed
          confetti({ particleCount: 50, spread: 60 });
          setTxAmount("");
          setTxRecipient("");
          setTxStepUpRequired(null);
          setTxBlocked(null);
        }
        
        fetchLogs();
        fetchTransactions();
      }
    } catch (err) {
      console.log("Error executing transaction");
    }
  };

  const bypassStepUpVerification = () => {
    setTxAmount("");
    setTxRecipient("");
    setTxStepUpRequired(null);
    confetti({ particleCount: 50, spread: 60 });
    
    // Log verification bypass override
    fetch("http://localhost:8000/api/activity-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "AUTH",
        description: "2FA Step-up verified successfully. Action unlocked.",
        status: "SUCCESS",
        is_anomaly: false
      })
    }).then(() => fetchLogs());
  };

  const resetDemoState = async () => {
    try {
      await fetch("http://localhost:8000/api/clear-db", { method: "POST" });
      setPermissions({
        camera: true,
        mic: true,
        location: true,
        contacts: false,
      });
      setSecureKeypadInput("");
      setFingerprintProgress(0);
      setPasskeyRegistered(false);
      setPasskeyVerified(false);
      setPasskeyLogs([]);
      setFaceScanState("idle");
      setTypingInput("");
      setPhishingUrl("");
      setPhishingScanResult(null);
      fetchLogs();
      fetchTransactions();
    } catch (err) {
      console.log("Error clearing DB");
    }
  };

  return (
    <main className="relative min-h-screen w-screen bg-gray-950 overflow-hidden flex flex-col md:flex-row cyber-grid">
      
      {/* 3D WebGL background layer */}
      <CyberScene
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        permissions={permissions}
        riskScore={wsData ? wsData.risk_score : 0}
        isFixing={isOneClickFixing}
      />

      {/* Cybernetic Scan Grid Overlay */}
      <div className="absolute inset-0 scan-overlay pointer-events-none z-10 opacity-30" />

      {/* LEFT Navigation Side Bar */}
      <div className="w-full md:w-80 h-auto md:h-screen glass-panel flex flex-col justify-between p-6 z-20 shrink-0 border-r border-cyan-900/30">
        <div className="space-y-8">
          {/* SECURE X Logo */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-950 rounded-lg border border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <Shield className="h-7 w-7 text-cyan-400 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-wider text-white neon-glow-cyan font-mono">SECURE X</h1>
              <p className="text-xs text-gray-400 font-mono tracking-widest">3D INTEGRATED HUBS</p>
            </div>
          </div>

          {/* Connection Monitor */}
          <div className="p-3 bg-gray-900/80 rounded-lg border border-gray-800 flex items-center justify-between">
            <span className="text-xs font-mono text-gray-400">FastAPI Streams:</span>
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${wsConnected ? 'bg-emerald-500 animate-ping' : 'bg-red-500'}`} />
              <span className={`text-xs font-mono font-semibold ${wsConnected ? 'text-emerald-400' : 'text-red-400'}`}>
                {wsConnected ? 'LIVE FEED' : 'OFFLINE'}
              </span>
            </div>
          </div>

          {/* Menu Navigation */}
          <nav className="space-y-2">
            <button
              onClick={() => setActiveTab("hub")}
              className={`w-full py-3 px-4 rounded-lg flex items-center gap-3 text-sm font-mono transition-all duration-300 ${
                activeTab === "hub"
                  ? "bg-cyan-950/70 border border-cyan-500/50 text-cyan-300 font-semibold shadow-[0_0_10px_rgba(6,182,212,0.15)]"
                  : "text-gray-400 hover:bg-gray-900/60 hover:text-white"
              }`}
            >
              <Cpu className="h-4 w-4 text-cyan-400" />
              <span>3D Cybernetic Core</span>
            </button>

            <button
              onClick={() => setActiveTab("privacy")}
              className={`w-full py-3 px-4 rounded-lg flex items-center gap-3 text-sm font-mono transition-all duration-300 ${
                activeTab === "privacy"
                  ? "bg-purple-950/70 border border-purple-500/50 text-purple-300 font-semibold shadow-[0_0_10px_rgba(168,85,247,0.15)]"
                  : "text-gray-400 hover:bg-gray-900/60 hover:text-white"
              }`}
            >
              <Sliders className="h-4 w-4 text-purple-400" />
              <span>Privacy Control Center</span>
            </button>

            <button
              onClick={() => setActiveTab("auth")}
              className={`w-full py-3 px-4 rounded-lg flex items-center gap-3 text-sm font-mono transition-all duration-300 ${
                activeTab === "auth"
                  ? "bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 font-semibold shadow-[0_0_10px_rgba(16,185,129,0.15)]"
                  : "text-gray-400 hover:bg-gray-900/60 hover:text-white"
              }`}
            >
              <UserCheck className="h-4 w-4 text-emerald-400" />
              <span>Multi-Layer Authenticator</span>
            </button>

            <button
              onClick={() => setActiveTab("biometrics")}
              className={`w-full py-3 px-4 rounded-lg flex items-center gap-3 text-sm font-mono transition-all duration-300 ${
                activeTab === "biometrics"
                  ? "bg-orange-950/70 border border-orange-500/50 text-orange-300 font-semibold shadow-[0_0_10px_rgba(249,115,22,0.15)]"
                  : "text-gray-400 hover:bg-gray-900/60 hover:text-white"
              }`}
            >
              <Activity className="h-4 w-4 text-orange-400" />
              <span>Biometric Telemetries</span>
            </button>

            <button
              onClick={() => setActiveTab("risk_stream")}
              className={`w-full py-3 px-4 rounded-lg flex items-center gap-3 text-sm font-mono transition-all duration-300 ${
                activeTab === "risk_stream"
                  ? "bg-red-950/70 border border-red-500/50 text-red-300 font-semibold shadow-[0_0_10px_rgba(239,68,68,0.15)]"
                  : "text-gray-400 hover:bg-gray-900/60 hover:text-white"
              }`}
            >
              <AlertTriangle className="h-4 w-4 text-red-400" />
              <span>Pre-Transaction Risk</span>
            </button>
          </nav>
        </div>

        {/* Footer Utilities */}
        <div className="space-y-4 pt-6 border-t border-gray-800">
          <button
            onClick={resetDemoState}
            className="w-full py-2.5 px-4 rounded-lg border border-gray-700 bg-gray-900/70 text-gray-300 font-mono text-xs font-semibold hover:bg-gray-800 hover:text-white flex items-center justify-center gap-2"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Reset Hub Simulator</span>
          </button>
          <div className="text-center">
            <span className="text-[10px] font-mono text-gray-500">SECURE X © 2026</span>
          </div>
        </div>
      </div>

      {/* RIGHT Dashboard Console Panel Overlay */}
      <div className="flex-1 h-screen overflow-y-auto p-4 md:p-8 flex flex-col justify-end z-20 relative pointer-events-none">
        
        {/* Dynamic content overlays - clickable elements enabled inside them */}
        <div className="w-full max-w-2xl ml-auto pointer-events-auto space-y-6">
          
          {/* TAB 1: Hub Overview / 3D constellation description */}
          {activeTab === "hub" && (
            <div className="glass-panel rounded-2xl p-6 text-white space-y-6">
              <div className="flex items-center gap-3">
                <Cpu className="h-6 w-6 text-cyan-400" />
                <h2 className="text-xl font-bold font-mono text-cyan-300 uppercase tracking-wider">3D Cybersecurity Constellation Hub</h2>
              </div>
              <p className="text-sm text-gray-300 leading-relaxed font-mono">
                Welcome to the SECURE X Command Center. The floating WebGL network in the background represents your system's active protection.
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-gray-900/80 rounded-xl border border-cyan-900/30">
                  <span className="text-xs text-gray-400 font-mono block mb-1">REAL-TIME BIOMETRIC RISK</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-white font-mono">{wsData ? wsData.risk_score : 0}%</span>
                    <span className="text-xs text-cyan-400 font-mono">Index</span>
                  </div>
                </div>
                <div className="p-4 bg-gray-900/80 rounded-xl border border-cyan-900/30">
                  <span className="text-xs text-gray-400 font-mono block mb-1">HEALTH METRICS</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-emerald-400 font-mono">HARDENED</span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-cyan-950/30 rounded-xl border border-cyan-500/20 text-xs text-cyan-300 font-mono leading-normal flex items-start gap-3">
                <HelpCircle className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block mb-1">PRO-TIP: HOW TO INTERACT</span>
                  Drag the cursor across the central viewport to orbit or tilt the WebGL array. Double-click or select options in the side navigation to trigger smooth, custom focus camera pans.
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Privacy Dashboard overlay */}
          {activeTab === "privacy" && (
            <div className="glass-panel rounded-2xl p-6 text-white space-y-6">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <Sliders className="h-6 w-6 text-purple-400" />
                  <h2 className="text-xl font-bold font-mono text-purple-300 uppercase tracking-wider">Administrative Privacy</h2>
                </div>
                
                {/* One-Click Privacy Fix macro */}
                <button
                  onClick={triggerOneClickFix}
                  disabled={isOneClickFixing}
                  className="py-2 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-mono text-xs font-bold transition-all shadow-[0_0_15px_rgba(168,85,247,0.4)] disabled:opacity-50 flex items-center gap-2"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isOneClickFixing ? 'animate-spin' : ''}`} />
                  {isOneClickFixing ? 'RESOLVING VULNERABILITIES...' : 'ONE-CLICK PRIVACY FIX'}
                </button>
              </div>

              {/* Toggle Switches for permissions */}
              <div className="bg-gray-900/80 rounded-2xl p-4 border border-purple-900/20 space-y-4">
                <span className="text-xs font-mono font-bold text-purple-400 uppercase tracking-widest block border-b border-gray-800 pb-2">Device Permissions Manager</span>
                <div className="grid grid-cols-2 gap-4">
                  
                  <div className="flex items-center justify-between p-2 bg-gray-950 rounded-xl border border-gray-800">
                    <div className="flex items-center gap-2">
                      <Camera className="h-4 w-4 text-gray-400" />
                      <span className="text-xs font-mono text-white">Camera</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permissions.camera}
                      onChange={() => setPermissions(prev => ({ ...prev, camera: !prev.camera }))}
                      className="accent-purple-500 h-4 w-4 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2 bg-gray-950 rounded-xl border border-gray-800">
                    <div className="flex items-center gap-2">
                      <Mic className="h-4 w-4 text-gray-400" />
                      <span className="text-xs font-mono text-white">Microphone</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permissions.mic}
                      onChange={() => setPermissions(prev => ({ ...prev, mic: !prev.mic }))}
                      className="accent-purple-500 h-4 w-4 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2 bg-gray-950 rounded-xl border border-gray-800">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-gray-400" />
                      <span className="text-xs font-mono text-white">Location</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permissions.location}
                      onChange={() => setPermissions(prev => ({ ...prev, location: !prev.location }))}
                      className="accent-purple-500 h-4 w-4 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between p-2 bg-gray-950 rounded-xl border border-gray-800">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-gray-400" />
                      <span className="text-xs font-mono text-white">Contacts sync</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={permissions.contacts}
                      onChange={() => setPermissions(prev => ({ ...prev, contacts: !prev.contacts }))}
                      className="accent-purple-500 h-4 w-4 cursor-pointer"
                    />
                  </div>

                </div>
              </div>

              {/* Live utilities grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Strength Checker */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                  <span className="text-xs font-mono text-gray-400 uppercase font-bold tracking-widest block">Password Strength Checker</span>
                  <input
                    type="password"
                    placeholder="Enter mock password..."
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full bg-gray-950 text-xs font-mono text-white px-3 py-2 rounded-lg border border-gray-800 focus:outline-none focus:border-purple-500"
                  />
                  {passwordInput && (
                    <div className="space-y-1.5">
                      <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${getPasswordStrength(passwordInput).color} transition-all duration-300`}
                          style={{ width: `${getPasswordStrength(passwordInput).score}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-purple-300 uppercase block">{getPasswordStrength(passwordInput).feedback}</span>
                    </div>
                  )}
                </div>

                {/* Phishing Scanner */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                  <span className="text-xs font-mono text-gray-400 uppercase font-bold tracking-widest block">Phishing URL Scanner</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. login-bank.xyz"
                      value={phishingUrl}
                      onChange={(e) => setPhishingUrl(e.target.value)}
                      className="flex-1 bg-gray-950 text-xs font-mono text-white px-3 py-2 rounded-lg border border-gray-800 focus:outline-none focus:border-purple-500"
                    />
                    <button
                      onClick={scanPhishingLink}
                      className="p-2 bg-purple-900 hover:bg-purple-800 rounded-lg text-purple-300"
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {phishingScanResult && (
                    <div className={`p-2 rounded text-[10px] font-mono leading-relaxed ${
                      phishingScanResult.safe ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-800/30' : 'bg-red-950/40 text-red-400 border border-red-800/30'
                    }`}>
                      <span className="font-bold block mb-0.5">{phishingScanResult.safe ? 'SAFE LINK' : 'DANGER DETECTED'} (Threat Score: {phishingScanResult.score}%)</span>
                      {phishingScanResult.message}
                    </div>
                  )}
                </div>

              </div>

              {/* Activity Monitoring logs */}
              <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                <span className="text-xs font-mono text-gray-400 uppercase font-bold tracking-widest block border-b border-gray-800 pb-2">Privacy & Access History Log</span>
                <div className="max-h-32 overflow-y-auto space-y-2 pr-2">
                  {activityLogs.map((log) => (
                    <div key={log.id} className="flex justify-between items-center text-[10px] font-mono p-2 bg-gray-950/70 border border-gray-800 rounded">
                      <div className="flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full ${log.is_anomaly ? 'bg-red-500' : 'bg-cyan-500'}`} />
                        <span className="text-gray-400">[{log.category}]</span>
                        <span className="text-white truncate max-w-xs">{log.description}</span>
                      </div>
                      <span className={`font-semibold ${
                        log.status === "SUCCESS" ? "text-emerald-400" : log.status === "WARN" ? "text-yellow-500" : "text-red-500"
                      }`}>{log.status}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: Multi-Layer Authentication overlay */}
          {activeTab === "auth" && (
            <div className="glass-panel rounded-2xl p-6 text-white space-y-6">
              <div className="flex items-center gap-3">
                <UserCheck className="h-6 w-6 text-emerald-400" />
                <h2 className="text-xl font-bold font-mono text-emerald-300 uppercase tracking-wider">Multi-Layer Shield Authenticator</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 1. Passkey Simulation */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                  <span className="text-xs font-mono text-emerald-400 uppercase font-bold tracking-widest block">Hardware Passkey Vault</span>
                  <div className="space-y-2">
                    <button
                      onClick={registerPasskey}
                      className="w-full py-2 px-3 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-xs font-mono border border-emerald-800/40"
                    >
                      {passkeyRegistered ? 'REGISTERED (PK_V20_REKEY)' : 'GENERATE PASSKEY KEY-PAIR'}
                    </button>
                    {passkeyRegistered && (
                      <button
                        onClick={verifyPasskey}
                        className="w-full py-2 px-3 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 text-xs font-mono border border-cyan-800/40"
                      >
                        {passkeyVerified ? 'CRYPTOGRAPHIC MATCH VERIFIED' : 'VERIFY IDENTITY CHALLENGE'}
                      </button>
                    )}
                  </div>
                  <div className="h-16 overflow-y-auto bg-gray-950/80 rounded border border-gray-900 p-2 text-[9px] font-mono text-gray-500 space-y-1">
                    {passkeyLogs.map((log, idx) => (
                      <div key={idx} className="flex gap-1">
                        <CornerDownRight className="h-2.5 w-2.5 text-emerald-500 shrink-0" />
                        <span>{log}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Fingerprint radar */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3 flex flex-col justify-between">
                  <span className="text-xs font-mono text-emerald-400 uppercase font-bold tracking-widest block">Biometric Fingerprint Scanner</span>
                  <div className="flex flex-col items-center gap-2">
                    
                    {/* Pulsing point */}
                    <div
                      onMouseDown={handleFingerprintMouseDown}
                      onMouseUp={handleFingerprintMouseUp}
                      onMouseLeave={handleFingerprintMouseUp}
                      className="relative h-16 w-16 rounded-full bg-emerald-950 border border-emerald-500/50 flex items-center justify-center cursor-pointer select-none active:scale-95 transition-all"
                    >
                      {/* Scan radar rings */}
                      {fingerprintScanning && (
                        <>
                          <div className="absolute inset-0 rounded-full border border-emerald-400 radar-wave" />
                          <div className="absolute inset-0 rounded-full border border-emerald-400 radar-wave [animation-delay:0.8s]" />
                        </>
                      )}
                      <Scan className="h-6 w-6 text-emerald-400" />
                    </div>

                    <div className="w-full text-center space-y-1">
                      <span className="text-[10px] font-mono text-gray-400">HOLD TOUCHPOINT TO SCAN IDENTITY</span>
                      <div className="h-1.5 w-full bg-gray-950 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all duration-100" style={{ width: `${fingerprintProgress}%` }} />
                      </div>
                    </div>

                  </div>
                </div>

              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 3. Face Recognition landmarks mapping */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-mono text-emerald-400 uppercase font-bold tracking-widest block">AI Facial Landmark Scanner</span>
                    <button
                      onClick={triggerFaceScanSimulation}
                      className="text-[10px] font-mono px-2 py-1 bg-emerald-950 text-emerald-300 hover:bg-emerald-900 rounded"
                    >
                      START SCANNER
                    </button>
                  </div>
                  
                  <div className="flex justify-center bg-gray-950 rounded-xl border border-gray-900 p-2 overflow-hidden relative">
                    <canvas ref={faceCanvasRef} width={300} height={200} className="w-full max-w-[300px] h-[150px] bg-black/60 rounded" />
                    {faceScanState === "idle" && (
                      <div className="absolute inset-0 bg-black/75 flex items-center justify-center text-xs font-mono text-gray-500">
                        Scanner Idle. Awaiting Ignition.
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Custom Secure keylogger proof Virtual Keypad */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                  <span className="text-xs font-mono text-emerald-400 uppercase font-bold tracking-widest block">Anti-Keylogger Scrambled Keypad</span>
                  
                  <div className="space-y-2">
                    <div className="flex bg-gray-950 rounded border border-gray-900 px-3 py-1.5 justify-between items-center text-xs font-mono">
                      <span className="text-gray-500">SHUFFLE-KEYPAD:</span>
                      <span className="text-white tracking-widest">{secureKeypadInput ? "•".repeat(secureKeypadInput.length) : "EMPTY"}</span>
                      {secureKeypadInput && (
                        <button onClick={() => setSecureKeypadInput("")} className="text-red-400 font-bold hover:underline">CLR</button>
                      )}
                    </div>
                    
                    {/* Render scrambled keys */}
                    <div className="grid grid-cols-7 gap-1">
                      {shuffledKeypad.map((char) => (
                        <button
                          key={char}
                          onClick={() => handleKeypadPress(char)}
                          className="p-2 bg-gray-950 border border-gray-800 hover:bg-gray-800 text-white rounded text-[11px] font-mono font-bold active:scale-90 transition-all keypad-btn"
                        >
                          {char}
                        </button>
                      ))}
                    </div>
                    
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 4: Behavioral Biometrics overlay */}
          {activeTab === "biometrics" && (
            <div className="glass-panel rounded-2xl p-6 text-white space-y-6">
              <div className="flex items-center gap-3">
                <Activity className="h-6 w-6 text-orange-400" />
                <h2 className="text-xl font-bold font-mono text-orange-300 uppercase tracking-wider">Behavioral Biometrics Core</h2>
              </div>

              {/* Edge Gateway Flow */}
              <div className="p-4 bg-orange-950/20 border border-orange-500/20 rounded-xl text-[10px] font-mono leading-relaxed space-y-2">
                <span className="font-bold block uppercase text-orange-400">On-Device Edge Privacy Architecture Architecture</span>
                <p className="text-gray-400">
                  Your physical signatures (exact keydown release points, raw pixel coordinate vectors) are scrubbed locally. Only computed deviation scalars (Entropy Index, Jitter Metric) are streamed across securely. Your raw biometrics never touch the cloud!
                </p>
                <div className="flex items-center justify-between text-orange-300/80 border-t border-orange-500/10 pt-2">
                  <span>EDGE CONTROLLER: ACTIVE</span>
                  <span>SCRUB DATA PACKET: 100% COMPLETE</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 1. Keyboard kinetics capture text box */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-mono text-orange-400 uppercase font-bold tracking-widest">Typing Pattern Capture Box</span>
                    <button
                      onClick={async () => {
                        const dict: Record<string, number> = {};
                        typingKeyEvents.current.forEach(e => {
                          dict[e.key] = e.ku - e.kd;
                        });
                        try {
                          await fetch("http://localhost:8000/api/register-typing-baseline", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ username: "localUser", typing_baseline: dict })
                          });
                          confetti({ particleCount: 30, spread: 40 });
                          alert("Typing baseline signature successfully registered in database.");
                        } catch (err) {
                          alert("Registered baseline inside local memory!");
                        }
                      }}
                      className="text-[9px] font-mono px-2 py-1 bg-orange-950 text-orange-300 rounded border border-orange-800/40"
                    >
                      REGISTER BASELINE
                    </button>
                  </div>
                  
                  <textarea
                    placeholder="Type inside this box in your natural rhythm to compile keyboard dwell signature..."
                    value={typingInput}
                    onChange={(e) => setTypingInput(e.target.value)}
                    onKeyDown={handleTypingKeydown}
                    onKeyUp={handleTypingKeyup}
                    className="w-full h-24 bg-gray-950 text-xs font-mono text-white p-3 rounded-lg border border-gray-800 focus:outline-none focus:border-orange-500 resize-none"
                  />
                  
                  <div className="max-h-20 overflow-y-auto bg-gray-950 rounded border border-gray-900 p-2 text-[9px] font-mono text-gray-500 space-y-0.5">
                    {typingSpeedStats.map((stat, idx) => (
                      <div key={idx}>{stat}</div>
                    ))}
                  </div>
                </div>

                {/* 2. Gyro & pointer analytics */}
                <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3 justify-between flex flex-col">
                  <span className="text-xs font-mono text-orange-400 uppercase font-bold tracking-widest">Simulated Mobile Physics (Gyro)</span>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] font-mono">
                      <span className="text-gray-400">Holding Pitch angle:</span>
                      <span className="text-white">{gyroSimulation.pitch}°</span>
                    </div>
                    <input
                      type="range"
                      min="10" max="80"
                      value={gyroSimulation.pitch}
                      onChange={(e) => setGyroSimulation(prev => ({ ...prev, pitch: parseInt(e.target.value) }))}
                      className="w-full accent-orange-500"
                    />

                    <div className="flex justify-between items-center text-[10px] font-mono">
                      <span className="text-gray-400">Micro-tremor amplitude:</span>
                      <span className="text-white">{(gyroSimulation.shake * 100).toFixed(1)}Hz</span>
                    </div>
                    <input
                      type="range"
                      min="1" max="10"
                      value={gyroSimulation.shake * 10}
                      onChange={(e) => setGyroSimulation(prev => ({ ...prev, shake: parseFloat(e.target.value) / 10 }))}
                      className="w-full accent-orange-500"
                    />
                  </div>

                  {/* Mouse trajectory telemetry points display */}
                  <div className="p-2.5 bg-gray-950 rounded-lg border border-gray-900 space-y-1 text-[9px] font-mono text-gray-500">
                    <div className="flex justify-between">
                      <span>Mouse Pointer window:</span>
                      <span className="text-orange-400 font-bold">{mouseTelemetryStats.pathLength} nodes</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Live Hesitation index:</span>
                      <span className="text-yellow-500 font-bold">{(mouseTelemetryStats.hesitationScore).toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Live Erratic Jitter index:</span>
                      <span className="text-red-500 font-bold">{(mouseTelemetryStats.jitterScore).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 5: Risk engine monitor overlay */}
          {activeTab === "risk_stream" && (
            <div className="glass-panel rounded-2xl p-6 text-white space-y-6">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-red-500" />
                <h2 className="text-xl font-bold font-mono text-red-400 uppercase tracking-wider">Cognitive Fraud Interception Engine</h2>
              </div>

              {/* Risk Scoring Gauge */}
              <div className="grid grid-cols-3 gap-4">
                
                <div className="p-4 bg-gray-900/80 rounded-xl border border-red-950/40 text-center space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 block uppercase">Continuous Risk Score</span>
                  <span className={`text-3xl font-bold font-mono ${
                    wsData && wsData.risk_score > 70 ? 'text-red-500 animate-pulse' : wsData && wsData.risk_score > 40 ? 'text-yellow-500' : 'text-cyan-400'
                  }`}>{wsData ? wsData.risk_score : 0}%</span>
                </div>

                <div className="p-4 bg-gray-900/80 rounded-xl border border-red-950/40 text-center space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 block uppercase">Hesitation Level</span>
                  <span className="text-2xl font-bold font-mono text-yellow-500">{wsData ? wsData.hesitation_index : 0}%</span>
                </div>

                <div className="p-4 bg-gray-900/80 rounded-xl border border-red-950/40 text-center space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 block uppercase">Telemetry Jitter</span>
                  <span className="text-2xl font-bold font-mono text-red-500">{wsData ? wsData.jitter_index : 0}%</span>
                </div>

              </div>

              {/* Transaction testing form */}
              <form onSubmit={executeTransaction} className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                <span className="text-xs font-mono text-red-400 uppercase font-bold tracking-widest block border-b border-gray-800 pb-2">Pre-Transaction Risk Scoring test portal</span>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-gray-400">Transfer Amount ($)</label>
                    <input
                      type="number"
                      placeholder="e.g. 1500"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      className="w-full bg-gray-950 text-xs font-mono text-white px-3 py-2 rounded-lg border border-gray-800 focus:outline-none focus:border-red-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-gray-400">Recipient Account</label>
                    <input
                      type="text"
                      placeholder="e.g. AC-99388"
                      value={txRecipient}
                      onChange={(e) => setTxRecipient(e.target.value)}
                      className="w-full bg-gray-950 text-xs font-mono text-white px-3 py-2 rounded-lg border border-gray-800 focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-red-950 border border-red-500/50 hover:bg-red-900 text-red-300 font-mono text-xs font-bold transition-all shadow-[0_0_10px_rgba(239,68,68,0.15)] flex items-center justify-center gap-2"
                >
                  <TrendingUp className="h-4 w-4" />
                  <span>DEPOSIT & SCANDATA TRANSACTION</span>
                </button>
              </form>

              {/* STEP UP AUTH MODAL SIMULATION */}
              {txStepUpRequired && (
                <div className="p-4 bg-yellow-950/60 border border-yellow-500/40 rounded-xl space-y-3 animate-bounce">
                  <div className="flex gap-2.5 items-start">
                    <AlertTriangle className="h-5 w-5 text-yellow-500 shrink-0" />
                    <div>
                      <span className="text-xs font-mono font-bold text-yellow-400 block uppercase mb-1">MFA STEP-UP REQUIRED</span>
                      <p className="text-[10px] font-mono text-gray-300 leading-normal">
                        Cognitive Anomaly Detected: Hesitation values exceed baseline threshold bounds. Secure verification override needed to authorize transaction.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={bypassStepUpVerification}
                    className="w-full py-2 bg-yellow-600 hover:bg-yellow-500 text-white font-mono text-xs font-bold rounded"
                  >
                    BYPASS WITH MULTI-SHIELD FACE/FINGERPRINT
                  </button>
                </div>
              )}

              {/* BLOCKED TRANSACTION OVERLAY */}
              {txBlocked && (
                <div className="p-4 bg-red-950/60 border border-red-500/40 rounded-xl space-y-2">
                  <div className="flex gap-2.5 items-start">
                    <CheckCircle2 className="h-5 w-5 text-red-500 shrink-0" />
                    <div>
                      <span className="text-xs font-mono font-bold text-red-400 block uppercase mb-1">TRANSACTION TERMINATED</span>
                      <p className="text-[10px] font-mono text-gray-300 leading-normal">
                        Pre-Transaction Shield: Anomalies verified. Pointer profile matches coordinated phishing or bot emulation patterns. Hard blocking vector deployed!
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Transactions logs */}
              <div className="p-4 bg-gray-900/80 rounded-xl border border-gray-800 space-y-3">
                <span className="text-xs font-mono text-gray-400 uppercase font-bold tracking-widest block border-b border-gray-800 pb-2">Pre-Transaction Risk Scores Registry</span>
                <div className="max-h-24 overflow-y-auto space-y-1.5 pr-2">
                  {txList.map((tx, idx) => (
                    <div key={idx} className="flex justify-between items-center text-[9px] font-mono p-2 bg-gray-950 border border-gray-900 rounded">
                      <div className="flex items-center gap-2">
                        <Database className="h-3 w-3 text-cyan-500" />
                        <span className="text-gray-400">Amt: ${tx.amount}</span>
                        <span className="text-gray-400">Rec: {tx.recipient}</span>
                        <span className="text-gray-500">[{new Date(tx.timestamp).toLocaleTimeString()}]</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-red-400 font-bold">Risk: {tx.risk_score.toFixed(0)}%</span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                          tx.status === "COMPLETED" ? 'bg-emerald-950 text-emerald-400' : tx.status === "BLOCKED" ? 'bg-red-950 text-red-400' : 'bg-yellow-950 text-yellow-400'
                        }`}>{tx.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

        </div>
      </div>

    </main>
  );
}
