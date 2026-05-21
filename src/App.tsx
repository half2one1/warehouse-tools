import { useState, useRef, useEffect } from "react";
import { Camera, Square, Settings2, Box, Info } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import "./App.css";

import init, { process_stockpile } from "core-engine";

function App() {
  const [isCapturing, setIsCapturing] = useState(false);
  const [framesCaptured, setFramesCaptured] = useState(0);
  const [density, setDensity] = useState<string>("2.70"); // Default aluminum density
  const [showSettings, setShowSettings] = useState(false);
  const [wasmReady, setWasmReady] = useState(false);
  const [result, setResult] = useState<{ volume: number; weight: number, source: string } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Initialize Wasm module
    init().then(() => {
      console.log("Wasm initialized successfully");
      setWasmReady(true);
    }).catch(err => console.error("Wasm initialization failed:", err));

    // Start camera when component mounts
    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError("Camera access is not supported. Please ensure you are using HTTPS.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" }
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraError(null);
      } catch (err) {
        console.error("Error accessing camera:", err);
        if (err instanceof Error) {
          setCameraError(`Camera error: ${err.message}`);
        } else {
          setCameraError("Failed to access camera. Please check permissions.");
        }
      }
    }
    startCamera();

    return () => {
      // Cleanup stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Mock capture logic
  useEffect(() => {
    let interval: number | undefined;
    if (isCapturing) {
      interval = window.setInterval(() => {
        setFramesCaptured(prev => prev + 1);
      }, 500); // Mock capturing a frame every 500ms
    } else if (interval) {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isCapturing]);

  const handleStartCapture = () => {
    if (isCapturing) {
      setIsCapturing(false);
    } else {
      setFramesCaptured(0);
      setResult(null);
      setIsCapturing(true);
    }
  };

  const handleCalculate = async () => {
    if (!wasmReady) {
      alert("Please wait, core engine is still loading...");
      return;
    }
    
    const densityVal = parseFloat(density);
    if (isNaN(densityVal)) {
      alert("Invalid density value");
      return;
    }

    try {
      // Simulate Wasm out-of-memory error for testing fallback if density is 999
      if (densityVal === 999) throw new Error("Wasm Out of Memory");

      // 1. Try on-device processing first
      const calculation = process_stockpile(framesCaptured, densityVal);
      setResult({
        volume: calculation.volume_m3,
        weight: calculation.weight_kg,
        source: "On-Device (Wasm)"
      });
    } catch (err) {
      console.warn("On-device processing failed, falling back to cloud...", err);
      
      // 2. Cloud Fallback
      try {
        const response = await fetch("http://localhost:3000/api/calculate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            framesCount: framesCaptured,
            density: densityVal
          })
        });

        if (!response.ok) throw new Error("Cloud calculation failed");
        
        const data = await response.json();
        setResult({
          volume: data.volume_m3,
          weight: data.weight_kg,
          source: "Cloud Fallback (Node+Wasm)"
        });
      } catch (cloudErr) {
        alert("Both on-device and cloud calculations failed.");
        console.error(cloudErr);
      }
    }
  };

  return (
    <div className="app-container">
      {/* Camera Background */}
      <div className="camera-view">
        {cameraError ? (
          <div className="camera-error">
            <p>{cameraError}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`video-element ${isCapturing ? 'capturing' : ''}`}
            />
            {/* AR Guide Overlay Mock */}
            <div className="ar-overlay">
              <div className="reticle"></div>
            </div>
          </>
        )}
      </div>

      {/* Header Overlay */}
      <header className="glass header">
        <div className="logo-container">
          <Box className="logo-icon" size={24} />
          <h1>Stockpile Measure</h1>
        </div>
        <button 
          className="icon-btn" 
          onClick={() => setShowSettings(!showSettings)}
          aria-label="Settings"
        >
          <Settings2 size={24} />
        </button>
      </header>

      {/* Settings Panel (Density Input) */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="glass settings-panel"
          >
            <h3>Material Configuration</h3>
            <div className="input-group">
              <label htmlFor="density">Bulk Density (g/cm³ or t/m³)</label>
              <input 
                id="density"
                type="number" 
                step="0.01"
                value={density}
                onChange={(e) => setDensity(e.target.value)}
                placeholder="e.g. 2.70"
              />
              <p className="help-text">
                <Info size={14} /> Enter the specific bulk density of the stockpiled metal.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Overlay */}
      <div className="status-overlay">
        {isCapturing && (
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass capture-status"
          >
            <div className="pulse-dot"></div>
            <span>{framesCaptured} frames captured</span>
          </motion.div>
        )}
      </div>

      {/* Result Panel */}
      <AnimatePresence>
        {result && !isCapturing && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="glass result-panel"
          >
            <h2>Analysis Complete</h2>
            <div className="result-grid">
              <div className="result-item">
                <span className="label">Estimated Volume</span>
                <span className="value">{result.volume.toFixed(2)} m³</span>
              </div>
              <div className="result-item">
                <span className="label">Estimated Total Weight</span>
                <span className="value highlight">{(result.weight / 1000).toFixed(2)} Tonnes</span>
              </div>
            </div>
            <p className="result-note">Based on user density: {density} g/cm³</p>
            <p className="result-note" style={{ fontSize: '0.75rem', opacity: 0.7 }}>Processed via: {result.source}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Controls */}
      <div className="controls-container">
        <div className="glass controls-bar">
          <button 
            className={`action-btn secondary ${!isCapturing && framesCaptured > 0 ? 'visible' : 'hidden'}`}
            onClick={handleCalculate}
          >
            Calculate
          </button>
          
          <button 
            className={`capture-btn ${isCapturing ? 'active' : ''}`}
            onClick={handleStartCapture}
          >
            {isCapturing ? <Square size={32} fill="currentColor" /> : <Camera size={32} />}
          </button>
          
          {/* Empty spacer to balance flex layout */}
          <div className={`spacer ${!isCapturing && framesCaptured > 0 ? 'visible' : 'hidden'}`}></div>
        </div>
      </div>
    </div>
  );
}

export default App;
