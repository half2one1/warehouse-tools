import React, { useState, useMemo } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { OrbitControls, Center } from '@react-three/drei';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import * as THREE from 'three';

interface MeshViewerProps {
  url: string;
  onScaleCalibrated: (scaleFactor: number, geometry: THREE.BufferGeometry) => void;
}

function Model({ url, onClick, onLoaded }: { url: string, onClick: (point: THREE.Vector3) => void, onLoaded: (geom: THREE.BufferGeometry) => void }) {
  const obj = useLoader(OBJLoader, url);
  
  // Extract the first BufferGeometry we find in the OBJ
  useMemo(() => {
    let extractedGeometry: THREE.BufferGeometry | null = null;
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (!extractedGeometry) {
          extractedGeometry = child.geometry;
        }
        // Improve appearance
        child.material = new THREE.MeshStandardMaterial({ 
          color: 0x888888, 
          roughness: 0.8,
          side: THREE.DoubleSide
        });
      }
    });
    if (extractedGeometry) {
      onLoaded(extractedGeometry);
    }
  }, [obj, onLoaded]);

  return (
    <primitive 
      object={obj} 
      onClick={(e: any) => {
        e.stopPropagation();
        onClick(e.point);
      }} 
    />
  );
}

export default function MeshViewer({ url, onScaleCalibrated }: MeshViewerProps) {
  const [points, setPoints] = useState<THREE.Vector3[]>([]);
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  
  const handlePointClick = (point: THREE.Vector3) => {
    if (points.length < 2) {
      setPoints([...points, point]);
    }
  };

  const handleCalibrate = () => {
    if (points.length === 2 && distanceInput && geometry) {
      const p1 = points[0];
      const p2 = points[1];
      const distInModel = p1.distanceTo(p2);
      const realDist = parseFloat(distanceInput);
      
      if (!isNaN(realDist) && realDist > 0 && distInModel > 0) {
        const scaleFactor = realDist / distInModel;
        onScaleCalibrated(scaleFactor, geometry);
      } else {
        alert("Invalid distance input");
      }
    }
  };

  return (
    <div className="mesh-viewer" style={{ position: 'relative', width: '100%', height: '400px', backgroundColor: '#111', borderRadius: '12px', overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 5, 10], fov: 50 }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <React.Suspense fallback={<mesh><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="gray" wireframe /></mesh>}>
          <Center>
            <Model url={url} onClick={handlePointClick} onLoaded={setGeometry} />
          </Center>
        </React.Suspense>
        <OrbitControls makeDefault />
        {points.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.2, 16, 16]} />
            <meshBasicMaterial color={i === 0 ? "red" : "blue"} />
          </mesh>
        ))}
      </Canvas>

      {/* UI Overlay for Calibration */}
      <div style={{ position: 'absolute', bottom: 10, left: 10, right: 10, background: 'rgba(0,0,0,0.8)', padding: '10px', borderRadius: '8px', color: 'white', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {points.length < 2 ? (
          <p style={{ margin: 0, fontSize: '0.9rem' }}>
            {points.length === 0 ? "Tap 1st point of your reference shaft on the 3D model." : "Tap the 2nd point."}
          </p>
        ) : (
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input 
              type="number" 
              placeholder="Real dist (m)" 
              value={distanceInput}
              onChange={(e) => setDistanceInput(e.target.value)}
              style={{ flex: 1, padding: '5px', borderRadius: '4px' }}
            />
            <button 
              onClick={handleCalibrate}
              style={{ background: 'var(--color-primary)', color: 'black', padding: '5px 10px', borderRadius: '4px', fontWeight: 'bold' }}
            >
              Calibrate
            </button>
            <button 
              onClick={() => setPoints([])}
              style={{ background: 'transparent', color: 'white', border: '1px solid white', padding: '5px 10px', borderRadius: '4px' }}
            >
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
