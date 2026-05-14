// GeoJSON data service - fetches province/city/county boundaries
// Primary: local files in /geo/
// Fallback: Aliyun DataV API

const LOCAL_BASE = '/geo';
const REMOTE_BASE = 'https://geo.datav.aliyun.com/areas_v3/bound';

// Cache for loaded GeoJSON data
const geoCache = new Map();

// Adcode hierarchy mapping (parent -> children)
const hierarchyCache = new Map();

/**
 * Fetch GeoJSON for a given adcode
 * @param {string} adcode - Administrative division code
 * @param {boolean} full - Whether to include children boundaries
 * @returns {Promise<GeoJSON>}
 */
export async function fetchGeoJSON(adcode, full = true) {
  const cacheKey = `${adcode}_${full ? 'full' : 'simple'}`;
  
  if (geoCache.has(cacheKey)) {
    console.log('[GeoService] Cache hit:', cacheKey);
    return geoCache.get(cacheKey);
  }
  
  const filename = full ? `${adcode}_full.json` : `${adcode}.json`;
  
  // Try local first
  const localUrl = `${LOCAL_BASE}/${filename}`;
  console.log('[GeoService] Trying local:', localUrl);
  
  try {
    const response = await fetch(localUrl);
    if (response.ok) {
      const data = await response.json();
      console.log('[GeoService] Loaded from local, features:', data.features?.length || 0);
      geoCache.set(cacheKey, data);
      return data;
    }
  } catch (e) {
    console.log('[GeoService] Local not available, trying remote...');
  }
  
  // Fallback to remote
  const remoteUrl = `${REMOTE_BASE}/${filename}`;
  console.log('[GeoService] Trying remote:', remoteUrl);
  
  try {
    const response = await fetch(remoteUrl);
    console.log('[GeoService] Remote response:', response.status);
    if (!response.ok) {
      throw new Error(`Failed to fetch GeoJSON: ${response.status}`);
    }
    const data = await response.json();
    console.log('[GeoService] Loaded from remote, features:', data.features?.length || 0);
    geoCache.set(cacheKey, data);
    return data;
  } catch (error) {
    console.error(`[GeoService] Error fetching ${adcode}:`, error);
    throw error;
  }
}

/**
 * Get child regions for a given adcode
 * @param {string} adcode 
 * @returns {Promise<Array<{adcode: string, name: string}>>}
 */
export async function getChildRegions(adcode) {
  if (hierarchyCache.has(adcode)) {
    return hierarchyCache.get(adcode);
  }
  
  try {
    const geoData = await fetchGeoJSON(adcode, true);
    const children = geoData.features
      .map(f => ({
        adcode: String(f.properties?.adcode || ''),
        name: f.properties?.name || '',
      }))
      .filter(c => c.adcode && c.name);
    
    hierarchyCache.set(adcode, children);
    return children;
  } catch (error) {
    console.error(`Error getting child regions for ${adcode}:`, error);
    return [];
  }
}

/**
 * Get admin level from adcode
 * @param {string} adcode 
 * @returns {'country' | 'province' | 'city' | 'county'}
 */
export function getAdminLevel(adcode) {
  const code = String(adcode);
  if (code === '100000') return 'country';
  if (code.endsWith('0000')) return 'province';
  if (code.endsWith('00')) return 'city';
  return 'county';
}

/**
 * Get parent adcode
 * @param {string} adcode 
 * @returns {string | null}
 */
export function getParentAdcode(adcode) {
  const code = String(adcode);
  if (code === '100000') return null;
  const level = getAdminLevel(code);
  if (level === 'province') return '100000';
  if (level === 'city') return code.slice(0, 2) + '0000';
  if (level === 'county') return code.slice(0, 4) + '00';
  return null;
}

/**
 * Check if an adcode has children (can drill down)
 * @param {string} adcode 
 * @returns {boolean}
 */
export function hasChildren(adcode) {
  const level = getAdminLevel(String(adcode));
  return level !== 'county';
}

// Level display names
export const levelNames = {
  country: '全国',
  province: '省级',
  city: '市级',
  county: '县级'
};