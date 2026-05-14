import React, { useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import MapCanvas from './components/MapCanvas';
import useMapStore from './store/mapStore';
import { exportPNG, exportSVG, getTimestamp } from './services/exportService';
import './styles/global.css';

function App() {
  const canvasRef = useRef();
  const { geoData, currentName, settings } = useMapStore();

  const handleExportPNG = useCallback(() => {
    if (canvasRef.current) {
      const canvas = canvasRef.current.querySelector('canvas');
      if (canvas) {
        const filename = `${currentName}_${getTimestamp()}`;
        exportPNG(canvas, filename, 2);
      }
    }
  }, [currentName]);

  const handleExportSVG = useCallback(() => {
    if (geoData) {
      const filename = `${currentName}_${getTimestamp()}`;
      exportSVG(geoData, {
        filename,
        backgroundColor: settings.backgroundColor,
        colorStart: settings.colorStart,
        colorEnd: settings.colorEnd,
      });
    }
  }, [geoData, currentName, settings]);

  return (
    <div className="app">
      <Sidebar 
        onExportPNG={handleExportPNG}
        onExportSVG={handleExportSVG}
      />
      <div ref={canvasRef} style={{ flex: 1, display: 'flex' }}>
        <MapCanvas />
      </div>
    </div>
  );
}

export default App;
