import React from 'react';
import useMapStore, { COLOR_PRESETS } from '../store/mapStore';
import { levelNames, hasChildren } from '../services/geoService';

// Icons as inline SVG
const Icons = {
  Globe: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      <path d="M2 12h20"/>
    </svg>
  ),
  ChevronLeft: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  ),
  Download: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7,10 12,15 17,10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  ),
  Image: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
      <circle cx="9" cy="9" r="2"/>
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
    </svg>
  ),
  FileCode: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
      <polyline points="14,2 14,8 20,8"/>
      <path d="m10 13-2 2 2 2"/>
      <path d="m14 17 2-2-2-2"/>
    </svg>
  ),
};

export default function Sidebar({ onExportPNG, onExportSVG }) {
  const {
    currentAdcode,
    currentName,
    currentLevel,
    history,
    childRegions,
    settings,
    updateSettings,
    applyColorPreset,
    drillDown,
    goBack,
    goToLevel,
  } = useMapStore();

  const handleRegionChange = (e) => {
    const adcode = e.target.value;
    if (adcode === currentAdcode) return;
    
    // Check if going back in history
    const historyItem = history.find(h => h.adcode === adcode);
    if (historyItem) {
      goToLevel(adcode, historyItem.name);
    } else {
      // Drilling down to a child
      const child = childRegions.find(c => c.adcode === adcode);
      if (child && hasChildren(adcode)) {
        drillDown(adcode, child.name);
      }
    }
  };

  return (
    <aside className="sidebar">
      {/* Header */}
      <header className="sidebar-header">
        <h1>
          <span className="icon"><Icons.Globe /></span>
          3D 地图制作
        </h1>
        <p>交互式地图可视化工具</p>
      </header>

      <div className="sidebar-content">
        {/* Region Selector */}
        <section className="panel">
          <h2 className="panel-title">区域选择</h2>
          
          {/* Current location info */}
          <div className="map-info" style={{ marginBottom: 'var(--space-4)' }}>
            当前: <span>{currentName}</span> · <span>{levelNames[currentLevel] || currentLevel}</span>
          </div>
          
          {/* Back button */}
          {history.length > 0 && (
            <button 
              className="btn btn-secondary btn-block"
              onClick={goBack}
              style={{ marginBottom: 'var(--space-4)' }}
            >
              <Icons.ChevronLeft />
              返回上级
            </button>
          )}
          
          {/* Region dropdown */}
          <div className="control-group">
            <label className="control-label">选择区域</label>
            <select 
              className="select"
              value={currentAdcode}
              onChange={handleRegionChange}
            >
              {/* History items (parent regions) */}
              {history.map(h => (
                <option key={h.adcode} value={h.adcode}>
                  ← {h.name}
                </option>
              ))}
              
              {/* Current level */}
              <option value={currentAdcode} disabled>
                ── {currentName} ──
              </option>
              
              {/* Child regions */}
              {childRegions.map(region => (
                <option key={region.adcode} value={region.adcode}>
                  {region.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Color Settings */}
        <section className="panel">
          <h2 className="panel-title">配色方案</h2>
          
          {/* Presets */}
          <div className="color-presets">
            {COLOR_PRESETS.map(preset => (
              <button
                key={preset.id}
                className={`color-preset ${settings.colorPreset === preset.id ? 'active' : ''}`}
                style={{
                  background: `linear-gradient(135deg, ${preset.start}, ${preset.end})`
                }}
                onClick={() => applyColorPreset(preset.id)}
                title={preset.name}
              />
            ))}
          </div>
          
          {/* Custom colors */}
          <div className="control-group">
            <label className="control-label">渐变起点</label>
            <div className="color-input-wrapper">
              <input
                type="color"
                className="color-input"
                value={settings.colorStart}
                onChange={(e) => updateSettings({ 
                  colorStart: e.target.value,
                  colorPreset: null 
                })}
              />
              <span className="color-hex">{settings.colorStart}</span>
            </div>
          </div>
          
          <div className="control-group">
            <label className="control-label">渐变终点</label>
            <div className="color-input-wrapper">
              <input
                type="color"
                className="color-input"
                value={settings.colorEnd}
                onChange={(e) => updateSettings({ 
                  colorEnd: e.target.value,
                  colorPreset: null 
                })}
              />
              <span className="color-hex">{settings.colorEnd}</span>
            </div>
          </div>
          
          <div className="control-group">
            <label className="control-label">背景颜色</label>
            <div className="color-input-wrapper">
              <input
                type="color"
                className="color-input"
                value={settings.backgroundColor}
                onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
              />
              <span className="color-hex">{settings.backgroundColor}</span>
            </div>
          </div>
        </section>

        {/* 3D Settings */}
        <section className="panel">
          <h2 className="panel-title">3D 参数</h2>
          
          <div className="control-group">
            <label className="control-label">高度</label>
            <div className="slider-container">
              <input
                type="range"
                className="slider"
                min="0.1"
                max="2"
                step="0.1"
                value={settings.height}
                onChange={(e) => updateSettings({ height: parseFloat(e.target.value) })}
              />
              <span className="slider-value">{settings.height.toFixed(1)}</span>
            </div>
          </div>
          
          <div className="control-group">
            <label className="control-label">间距</label>
            <div className="slider-container">
              <input
                type="range"
                className="slider"
                min="0"
                max="0.1"
                step="0.01"
                value={settings.gap}
                onChange={(e) => updateSettings({ gap: parseFloat(e.target.value) })}
              />
              <span className="slider-value">{settings.gap.toFixed(2)}</span>
            </div>
          </div>
          
          <div className="control-group">
            <label className="control-label">圆角</label>
            <div className="slider-container">
              <input
                type="range"
                className="slider"
                min="0"
                max="0.1"
                step="0.01"
                value={settings.bevel}
                onChange={(e) => updateSettings({ bevel: parseFloat(e.target.value) })}
              />
              <span className="slider-value">{settings.bevel.toFixed(2)}</span>
            </div>
          </div>
        </section>

        {/* Export */}
        <section className="panel">
          <h2 className="panel-title">导出</h2>
          
          <div className="btn-group">
            <button className="btn" onClick={onExportPNG}>
              <Icons.Image />
              PNG
            </button>
            <button className="btn btn-secondary" onClick={onExportSVG}>
              <Icons.FileCode />
              SVG
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}
