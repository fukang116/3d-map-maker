import { create } from 'zustand';
import { fetchGeoJSON, getChildRegions, getAdminLevel, getParentAdcode, hasChildren } from '../services/geoService';

// Color presets
export const COLOR_PRESETS = [
  { id: 'cyber', name: '科技蓝', start: '#0ea5e9', end: '#06b6d4' },
  { id: 'sunset', name: '日落橙', start: '#f97316', end: '#eab308' },
  { id: 'forest', name: '森林绿', start: '#059669', end: '#84cc16' },
  { id: 'royal', name: '皇家紫', start: '#7c3aed', end: '#a855f7' },
  { id: 'ocean', name: '深海蓝', start: '#0284c7', end: '#0891b2' },
  { id: 'rose', name: '玫瑰红', start: '#e11d48', end: '#f472b6' },
];

const useMapStore = create((set, get) => ({
  // Current map state
  currentAdcode: '100000',
  currentName: '中国',
  currentLevel: 'country',
  geoData: null,
  loading: false,
  error: null,
  
  // Navigation history
  history: [],
  
  // Child regions for selector
  childRegions: [],
  
  // Visual settings
  settings: {
    colorPreset: 'cyber',
    colorStart: '#0ea5e9',
    colorEnd: '#06b6d4',
    backgroundColor: '#0a0e1a',
    height: 0.5,
    gap: 0.02,
    bevel: 0.02,
  },
  
  // Hover state
  hoveredRegion: null,
  
  // Actions
  loadMap: async (adcode, name = null) => {
    const state = get();
    
    // If already loading this adcode, skip
    if (state.loading && state.currentAdcode === adcode) return;
    
    set({ loading: true, error: null });
    
    try {
      const geoData = await fetchGeoJSON(adcode, true);
      const level = getAdminLevel(adcode);
      const children = await getChildRegions(adcode);
      
      // Determine name from first feature if not provided
      const mapName = name || (geoData.features[0]?.properties?.name) || '未知';
      
      set({
        currentAdcode: adcode,
        currentName: adcode === '100000' ? '中国' : mapName,
        currentLevel: level === 'country' ? 'province' : level,
        geoData,
        childRegions: children,
        loading: false,
      });
    } catch (error) {
      set({ 
        error: error.message,
        loading: false 
      });
    }
  },
  
  // Drill down into a region
  drillDown: async (adcode, name) => {
    if (!hasChildren(adcode)) return;
    
    const state = get();
    
    // Save current state to history
    set({
      history: [...state.history, {
        adcode: state.currentAdcode,
        name: state.currentName,
      }]
    });
    
    await get().loadMap(adcode, name);
  },
  
  // Go back to parent
  goBack: async () => {
    const state = get();
    if (state.history.length === 0) return;
    
    const newHistory = [...state.history];
    const previous = newHistory.pop();
    
    set({ history: newHistory });
    await get().loadMap(previous.adcode, previous.name);
  },
  
  // Go to specific level
  goToLevel: async (adcode, name) => {
    const state = get();
    
    // Find where this adcode is in history
    const historyIndex = state.history.findIndex(h => h.adcode === adcode);
    
    if (historyIndex >= 0) {
      // Truncate history to that point
      set({ history: state.history.slice(0, historyIndex) });
    } else {
      // Going to a new region, clear history and start fresh
      set({ history: [] });
    }
    
    await get().loadMap(adcode, name);
  },
  
  // Update settings
  updateSettings: (updates) => {
    set(state => ({
      settings: { ...state.settings, ...updates }
    }));
  },
  
  // Apply color preset
  applyColorPreset: (presetId) => {
    const preset = COLOR_PRESETS.find(p => p.id === presetId);
    if (preset) {
      set(state => ({
        settings: {
          ...state.settings,
          colorPreset: presetId,
          colorStart: preset.start,
          colorEnd: preset.end,
        }
      }));
    }
  },
  
  // Set hovered region
  setHoveredRegion: (region) => {
    set({ hoveredRegion: region });
  },
}));

export default useMapStore;
