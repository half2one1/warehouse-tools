import { useState, useRef, useEffect } from "react";
import { Camera, Square, Settings2, Box, Info, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import * as THREE from "three";
import MeshViewer from "./components/MeshViewer";
import "./App.css";

// Calculate true volume of a BufferGeometry using signed volume of tetrahedrons
function computeMeshVolume(geometry: THREE.BufferGeometry): number {
  let volume = 0;
  const position = geometry.attributes.position;
  const faces = geometry.index ? geometry.index.array : null;

  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();

  if (faces) {
    for (let i = 0; i < faces.length; i += 3) {
      p1.fromBufferAttribute(position, faces[i]);
      p2.fromBufferAttribute(position, faces[i+1]);
      p3.fromBufferAttribute(position, faces[i+2]);
      volume += p1.dot(p2.cross(p3)) / 6.0;
    }
  } else {
    for (let i = 0; i < position.count; i += 3) {
      p1.fromBufferAttribute(position, i);
      p2.fromBufferAttribute(position, i+1);
      p3.fromBufferAttribute(position, i+2);
      volume += p1.dot(p2.cross(p3)) / 6.0;
    }
  }
  return Math.abs(volume);
}

function App() {
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedBlobs, setCapturedBlobs] = useState<Blob[]>([]);
  const [density, setDensity] = useState<string>("2.70");
  const [showSettings, setShowSettings] = useState(false);
  
  const [taskId, setTaskId] = useState<string | null>(null);
  const [taskStatus, setTaskStatus] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [show3DViewer, setShow3DViewer] = useState(false);

  const [finalResult, setFinalResult] = useState<{ volume: number, weight: number } | null>(null);
  
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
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
        setCameraError("Failed to access camera.");
      }
    }
    startCamera();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Capture logic: Grab frame from video every 1s
  useEffect(() => {
    let interval: number | undefined;
    if (isCapturing) {
      interval = window.setInterval(() => {
        captureFrame();
      }, 1000); 
    } else if (interval) {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isCapturing]);

  const captureFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    
    // Compress to JPEG
    canvas.toBlob((blob) => {
      if (blob) {
        setCapturedBlobs(prev => [...prev, blob]);
      }
    }, 'image/jpeg', 0.8);
  };

  const handleStartCapture = () => {
    if (isCapturing) {
      setIsCapturing(false);
    } else {
      setCapturedBlobs([]);
      setTaskId(null);
      setTaskStatus(null);
      setFinalResult(null);
      setShow3DViewer(false);
      setIsCapturing(true);
    }
  };

  const handleCalculate = async () => {
    if (capturedBlobs.length === 0) {
      alert("No frames captured!");
      return;
    }

    setIsProcessing(true);
    setTaskId(null);
    setTaskStatus(null);
    setFinalResult(null);
    setShow3DViewer(false);

    const formData = new FormData();
    formData.append("density", density);
    
    capturedBlobs.forEach((blob, i) => {
      formData.append("frames", blob, `frame_${i}.jpg`);
    });

    try {
      const response = await fetch("https://122.36.152.105:3040/api/calculate", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error("Failed to submit task");
      }

      const data = await response.json();
      setTaskId(data.uuid);
    } catch (err) {
      console.error(err);
      alert("Error submitting task to WebODM.");
      setIsProcessing(false);
    }
  };

  // Poll for status
  useEffect(() => {
    if (!taskId) return;
    
    const interval = window.setInterval(async () => {
      try {
        const response = await fetch(`https://122.36.152.105:3040/api/task/${taskId}/status`);
        const statusData = await response.json();
        setTaskStatus(statusData);

        // WebODM statuses: 10=Queued, 20=Running, 30=Failed, 40=Completed, 50=Canceled
        if (statusData.status && statusData.status.code >= 30) {
          setIsProcessing(false);
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Polling error", err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [taskId]);

  const handleScaleCalibrated = (scaleFactor: number, geometry: THREE.BufferGeometry) => {
    const rawVolume = computeMeshVolume(geometry);
    
    // The volume scales cubically with the linear scale factor
    const realVolumeCubicMeters = rawVolume * Math.pow(scaleFactor, 3);
    
    const densityVal = parseFloat(density);
    // Weight = Volume (m3) * Density (g/cm3 * 1000 = kg/m3). Divide by 1000 to get Tonnes.
    // So Density (g/cm3) is equal to Density (Tonnes / m3).
    const realWeightTonnes = realVolumeCubicMeters * densityVal;

    setFinalResult({
      volume: realVolumeCubicMeters,
      weight: realWeightTonnes
    });
    setShow3DViewer(false); // Hide viewer, show result
  };

  return (
    <div className="app-container">
      {/* If the 3D Viewer is active, we take over the screen */}
      {show3DViewer && taskId ? (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 100, background: '#000' }}>
          <header className="glass header" style={{ position: 'relative', background: 'rgba(0,0,0,0.5)' }}>
            <div className="logo-container">
              <h1>3D Calibration</h1>
            </div>
            <button className="action-button secondary" style={{ padding: '5px 15px' }} onClick={() => setShow3DViewer(false)}>Close</button>
          </header>
          <div style={{ height: 'calc(100% - 60px)' }}>
            <MeshViewer 
              url={`https://122.36.152.105:3040/api/task/${taskId}/download/model.obj`} 
              onScaleCalibrated={handleScaleCalibrated} 
            />
          </div>
        </div>
      ) : null}

      <div className="camera-view">
        {cameraError ? (
          <div className="camera-error"><p>{cameraError}</p></div>
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className={`video-element ${isCapturing ? 'capturing' : ''}`} />
        )}
      </div>

      <header className="glass header">
        <div className="logo-container">
          <Box className="logo-icon" size={24} />
          <h1>Stockpile AR</h1>
        </div>
        <button className="icon-button" onClick={() => setShowSettings(!showSettings)}>
          <Settings2 size={24} />
        </button>
      </header>

      <AnimatePresence>
        {showSettings && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="glass settings-panel">
            <h3>Material Settings</h3>
            <div className="setting-row">
              <label>Density (Tonnes/m³)</label>
              <input type="number" step="0.01" value={density} onChange={(e) => setDensity(e.target.value)} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bottom-controls">
        <div className="glass stats-panel">
          <div className="stat">
            <span className="label">Frames</span>
            <span className="value">{capturedBlobs.length}</span>
          </div>
          <div className="stat">
            <span className="label">Mode</span>
            <span className="value">WebODM</span>
          </div>
        </div>

        {finalResult ? (
          <div className="glass result-panel">
             <div className="result-header">
              <Info size={20} />
              <h3>Calculation Complete</h3>
            </div>
            <div className="stat-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', textAlign: 'center', margin: '10px 0' }}>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '10px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.8rem', color: '#aaa' }}>Volume</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{finalResult.volume.toFixed(2)} m³</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '10px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.8rem', color: '#aaa' }}>Weight</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--color-primary)' }}>{finalResult.weight.toFixed(2)} Tonnes</div>
              </div>
            </div>
            <button className="action-button secondary" onClick={() => setFinalResult(null)}>
              New Scan
            </button>
          </div>
        ) : isProcessing ? (
          <div className="glass processing-panel">
            <Loader2 className="spinner" size={24} />
            <div className="processing-info">
              <p>Processing via WebODM</p>
              {taskStatus && taskStatus.status && (
                <span className="status-text">
                  Status: {taskStatus.status.name || "Running"} 
                  {taskStatus.progress ? ` (${taskStatus.progress}%)` : ''}
                </span>
              )}
            </div>
          </div>
        ) : taskStatus?.status?.code === 40 ? (
          <div className="glass result-panel">
            <div className="result-header">
              <Info size={20} />
              <h3>Photogrammetry Complete</h3>
            </div>
            
            <button 
              className="action-button calculate"
              onClick={() => setShow3DViewer(true)}
            >
              <Box size={20} />
              Open 3D Viewer & Calibrate
            </button>
            <a 
              href={`https://122.36.152.105:3040/api/task/${taskId}/download/mesh`} 
              target="_blank" 
              className="action-button secondary"
              style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', textDecoration: 'none', textAlign: 'center', padding: '10px' }}
            >
              Download Raw Zip
            </a>
          </div>
        ) : (
          <div className="action-buttons">
            <button 
              className={`action-button ${isCapturing ? 'stop' : 'start'}`}
              onClick={handleStartCapture}
              disabled={!!cameraError}
            >
              {isCapturing ? <Square size={24} /> : <Camera size={24} />}
              {isCapturing ? 'Stop Scan' : 'Start Scan'}
            </button>
            
            <button 
              className="action-button calculate"
              onClick={handleCalculate}
              disabled={isCapturing || capturedBlobs.length === 0}
            >
              <Box size={24} />
              Process 3D Model
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
