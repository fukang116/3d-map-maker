import React, { useRef, useEffect, Suspense, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment } from '@react-three/drei';
import * as THREE from 'three';
import useMapStore from '../store/mapStore';
import Map3D from './Map3D';
import { hasChildren } from '../services/geoService';

// Loading component
function LoadingOverlay() {
  return (
    <div className="loading-overlay">
      <div className="loading-spinner" />
      <p className="loading-text">加载地图数据...</p>
    </div>
  );
}

// Tooltip component
function Tooltip({ region }) {
  if (!region) return null;
  
  return (
    <div 
      className="tooltip"
      style={{
        left: region.screenX,
        top: region.screenY,
      }}
    >
      {region.name}
      {hasChildren(region.adcode) && <span style={{ opacity: 0.6 }}> (点击下钻)</span>}
    </div>
  );
}

// Controls hint
function ControlsHint() {
  return (
    <div className="controls-hint">
      <span><kbd>拖拽</kbd> 旋转</span>
      <span><kbd>滚轮</kbd> 缩放</span>
      <span><kbd>右键</kbd> 平移</span>
      <span><kbd>点击</kbd> 下钻</span>
    </div>
  );
}

// Scene lighting
function SceneLights({ backgroundColor }) {
  return (
    <>
      <color attach="background" args={[backgroundColor]} />
      <ambientLight intensity={0.4} />
      <directionalLight 
        position={[10, 20, 10]} 
        intensity={1} 
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <directionalLight 
        position={[-10, 10, -10]} 
        intensity={0.3} 
      />
      <pointLight position={[0, 15, 0]} intensity={0.5} color="#19fbed" />
    </>
  );
}

export default function MapCanvas({ canvasRef }) {
  const containerRef = useRef();
  const controlsRef = useRef();
  
  const {
    geoData,
    loading,
    settings,
    setHoveredRegion,
    hoveredRegion,
    drillDown,
    loadMap,
  } = useMapStore();

  // Initial load - only once on mount
  useEffect(() => {
    loadMap('100000');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset camera when map changes
  useEffect(() => {
    if (controlsRef.current && geoData) {
      controlsRef.current.reset();
    }
  }, [geoData]);

  // Handle region hover
  const handleRegionHover = useCallback((region) => {
    if (region) {
      // Convert 3D position to screen coordinates
      // This is a simplified version - in production you'd use Three.js raycaster
      setHoveredRegion({
        ...region,
        screenX: window.innerWidth / 2, // Placeholder
        screenY: window.innerHeight / 3,
      });
    } else {
      setHoveredRegion(null);
    }
  }, [setHoveredRegion]);

  // Handle region click
  const handleRegionClick = useCallback((adcode, name) => {
    if (hasChildren(adcode)) {
      drillDown(adcode, name);
    }
  }, [drillDown]);

  return (
    <div className="canvas-container" ref={containerRef}>
      {loading && <LoadingOverlay />}
      
      <Canvas
        ref={canvasRef}
        gl={{ 
          preserveDrawingBuffer: true, // Required for export
          antialias: true,
          alpha: false,
        }}
        dpr={[1, 2]}
        shadows
      >
        <PerspectiveCamera
          makeDefault
          position={[0, 8, 10]}
          fov={50}
        />
        
        <SceneLights backgroundColor={settings.backgroundColor} />
        
        <Suspense fallback={null}>
          {geoData && (
            <Map3D
              geoData={geoData}
              settings={settings}
              onRegionHover={handleRegionHover}
              onRegionClick={handleRegionClick}
            />
          )}
        </Suspense>
        
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.05}
          minDistance={3}
          maxDistance={30}
          maxPolarAngle={Math.PI / 2.2}
          target={[0, 0, 0]}
        />
        
        {/* Grid for reference */}
        <gridHelper 
          args={[20, 20, '#1e293b', '#1e293b']} 
          position={[0, -0.01, 0]}
        />
      </Canvas>
      
      <Tooltip region={hoveredRegion} />
      <ControlsHint />
    </div>
  );
}
