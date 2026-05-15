import { saveAs } from 'file-saver';

/**
 * Export canvas as PNG image
 * @param {HTMLCanvasElement} canvas - Three.js renderer canvas
 * @param {string} filename - Output filename
 * @param {number} scale - Resolution scale (1 = 1x, 2 = 2x for retina)
 */
export function exportPNG(canvas, filename = 'map', scale = 2) {
  // Create a scaled canvas for higher resolution
  const scaledCanvas = document.createElement('canvas');
  const ctx = scaledCanvas.getContext('2d');
  
  scaledCanvas.width = canvas.width * scale;
  scaledCanvas.height = canvas.height * scale;
  
  // Draw the original canvas scaled up
  ctx.scale(scale, scale);
  ctx.drawImage(canvas, 0, 0);
  
  // Convert to blob and save
  scaledCanvas.toBlob((blob) => {
    if (blob) {
      saveAs(blob, `${filename}.png`);
    }
  }, 'image/png', 1.0);
}

/**
 * Export current 3D view as SVG with embedded image
 * This preserves the exact camera angle from the canvas
 * @param {HTMLCanvasElement} canvas - Three.js renderer canvas  
 * @param {Object} options - Export options
 */
export function exportSVGFromCanvas(canvas, options = {}) {
  const {
    filename = 'map',
    scale = 2,
  } = options;

  // Create high-res canvas
  const scaledCanvas = document.createElement('canvas');
  const ctx = scaledCanvas.getContext('2d');
  
  const width = canvas.width * scale;
  const height = canvas.height * scale;
  
  scaledCanvas.width = width;
  scaledCanvas.height = height;
  
  ctx.scale(scale, scale);
  ctx.drawImage(canvas, 0, 0);
  
  // Convert to base64 PNG
  const dataUrl = scaledCanvas.toDataURL('image/png', 1.0);
  
  // Build SVG with embedded image
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" 
     xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${width}" 
     height="${height}" 
     viewBox="0 0 ${width} ${height}">
  <title>3D Map Export</title>
  <image 
    width="${width}" 
    height="${height}" 
    xlink:href="${dataUrl}"
    preserveAspectRatio="xMidYMid slice"
  />
</svg>`;

  // Save as file
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  saveAs(blob, `${filename}.svg`);
}

/**
 * Export map as pure vector SVG (2D top-down view)
 * @param {Object} mapData - Map geometry data
 * @param {Object} options - Export options
 */
export function exportSVG2D(mapData, options = {}) {
  const {
    width = 1200,
    height = 900,
    filename = 'map-2d',
    backgroundColor = '#0a0e1a',
    strokeColor = '#1e293b',
    strokeWidth = 0.5,
    colorStart = '#0ea5e9',
    colorEnd = '#06b6d4',
    viewBox = null
  } = options;

  if (!mapData || !mapData.features) {
    console.error('Invalid map data for SVG export');
    return;
  }

  // Calculate bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  
  mapData.features.forEach(feature => {
    const coords = feature.geometry.type === 'Polygon' 
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;
    
    coords.forEach(polygon => {
      polygon[0].forEach(([x, y]) => {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      });
    });
  });

  // Calculate transform
  const geoWidth = maxX - minX;
  const geoHeight = maxY - minY;
  const scale = Math.min(width / geoWidth, height / geoHeight) * 0.9;
  const offsetX = (width - geoWidth * scale) / 2 - minX * scale;
  const offsetY = (height - geoHeight * scale) / 2 + maxY * scale;

  // Generate gradient ID
  const gradientId = 'mapGradient';

  // Build SVG paths
  const paths = mapData.features.map((feature, index) => {
    const coords = feature.geometry.type === 'Polygon'
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;

    const pathData = coords.map(polygon => {
      const ring = polygon[0];
      const points = ring.map(([x, y], i) => {
        const px = x * scale + offsetX;
        const py = -y * scale + offsetY;
        return i === 0 ? `M${px.toFixed(2)},${py.toFixed(2)}` : `L${px.toFixed(2)},${py.toFixed(2)}`;
      });
      return points.join(' ') + ' Z';
    }).join(' ');

    const name = feature.properties?.name || '';
    
    // Calculate color based on index for gradient effect
    const t = index / Math.max(mapData.features.length - 1, 1);
    
    return `  <path 
    d="${pathData}" 
    fill="url(#${gradientId})" 
    fill-opacity="${0.7 + t * 0.3}"
    stroke="${strokeColor}" 
    stroke-width="${strokeWidth}"
    data-name="${name}"
    data-adcode="${feature.properties?.adcode || ''}"
  >
    <title>${name}</title>
  </path>`;
  }).join('\n');

  // Build complete SVG
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" 
     width="${width}" 
     height="${height}" 
     viewBox="${viewBox || `0 0 ${width} ${height}`}"
     style="background-color: ${backgroundColor}">
  <defs>
    <linearGradient id="${gradientId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${colorStart};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colorEnd};stop-opacity:1" />
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
      <feMerge>
        <feMergeNode in="coloredBlur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="${backgroundColor}"/>
  <g filter="url(#glow)">
${paths}
  </g>
</svg>`;

  // Save as file
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  saveAs(blob, `${filename}.svg`);
}

// Alias for backward compatibility
export const exportSVG = exportSVGFromCanvas;

/**
 * Get current timestamp for filename
 */
export function getTimestamp() {
  const now = new Date();
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
}
