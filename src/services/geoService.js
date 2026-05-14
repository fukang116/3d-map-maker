// GeoJSON data service - fetches province/city/county boundaries from Aliyun DataV
const BASE_URL = 'https://geo.datav.aliyun.com/areas_v3/bound';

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
  
  const url = full 
    ? `${BASE_URL}/${adcode}_full.json`
    : `${BASE_URL}/${adcode}.json`;
  
  console.log('[GeoService] Fetching:', url);
  
  try {
    const response = await fetch(url);
    console.log('[GeoService] Response:', response.status, response.ok);
    if (!response.ok) {
      throw new Error(`Failed to fetch GeoJSON: ${response.status}`);
    }
    const data = await response.json();
    console.log('[GeoService] Loaded features:', data.features?.length || 0);
    geoCache.set(cacheKey, data);
    return data;
  } catch (error) {
    console.error(`[GeoService] Error fetching ${adcode}:`, error);
    throw error;
  }
}

/**
 * Get children regions for a given adcode
 * @param {string} adcode 
 * @returns {Promise<Array<{name: string, adcode: string}>>}
 */
export async function getChildRegions(adcode) {
  if (hierarchyCache.has(adcode)) {
    return hierarchyCache.get(adcode);
  }
  
  try {
    const data = await fetchGeoJSON(adcode, true);
    const children = data.features.map(f => ({
      name: f.properties.name,
      adcode: String(f.properties.adcode),
      center: f.properties.center,
      centroid: f.properties.centroid,
      level: f.properties.level
    }));
    hierarchyCache.set(adcode, children);
    return children;
  } catch {
    return [];
  }
}

/**
 * Determine the administrative level from adcode
 * @param {string} adcode 
 * @returns {'country' | 'province' | 'city' | 'county'}
 */
export function getAdminLevel(adcode) {
  if (adcode === '100000') return 'country';
  if (adcode.endsWith('0000')) return 'province';
  if (adcode.endsWith('00')) return 'city';
  return 'county';
}

/**
 * Get parent adcode
 * @param {string} adcode 
 * @returns {string | null}
 */
export function getParentAdcode(adcode) {
  if (adcode === '100000') return null;
  const level = getAdminLevel(adcode);
  if (level === 'province') return '100000';
  if (level === 'city') return adcode.slice(0, 2) + '0000';
  if (level === 'county') return adcode.slice(0, 4) + '00';
  return null;
}

/**
 * Check if an adcode has children (can drill down)
 * @param {string} adcode 
 * @returns {boolean}
 */
export function hasChildren(adcode) {
  const level = getAdminLevel(adcode);
  return level !== 'county';
}

// Level display names
export const levelNames = {
  country: '全国',
  province: '省级',
  city: '市级',
  county: '县级'
};
