import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as d3 from 'd3-geo';

// Convert GeoJSON coordinates to 3D vertices
function projectCoordinates(coords, projection, scale = 1) {
  return coords.map(ring => {
    return ring.map(([lng, lat]) => {
      const [x, y] = projection([lng, lat]) || [0, 0];
      return [x * scale, -y * scale]; // Flip Y for Three.js
    });
  });
}

// Create extruded shape from polygon coordinates
function createExtrudedShape(rings, height, bevel) {
  const shape = new THREE.Shape();
  
  // Outer ring
  const outer = rings[0];
  if (!outer || outer.length < 3) return null;
  
  shape.moveTo(outer[0][0], outer[0][1]);
  for (let i = 1; i < outer.length; i++) {
    shape.lineTo(outer[i][0], outer[i][1]);
  }
  shape.closePath();
  
  // Holes (inner rings)
  for (let i = 1; i < rings.length; i++) {
    const hole = new THREE.Path();
    const inner = rings[i];
    if (!inner || inner.length < 3) continue;
    
    hole.moveTo(inner[0][0], inner[0][1]);
    for (let j = 1; j < inner.length; j++) {
      hole.lineTo(inner[j][0], inner[j][1]);
    }
    hole.closePath();
    shape.holes.push(hole);
  }
  
  const extrudeSettings = {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel * 0.5,
    bevelSize: bevel * 0.5,
    bevelSegments: 2,
  };
  
  return new THREE.ExtrudeGeometry(shape, extrudeSettings);
}

// Single region mesh component
function RegionMesh({ feature, projection, settings, index, total, onHover, onClick }) {
  const meshRef = useRef();
  const { height, gap, bevel, colorStart, colorEnd } = settings;
  
  // Calculate color based on index
  const color = useMemo(() => {
    const startColor = new THREE.Color(colorStart);
    const endColor = new THREE.Color(colorEnd);
    const t = total > 1 ? index / (total - 1) : 0.5;
    return startColor.clone().lerp(endColor, t);
  }, [colorStart, colorEnd, index, total]);
  
  // Create geometry
  const geometry = useMemo(() => {
    const { type, coordinates } = feature.geometry;
    const polygons = type === 'Polygon' ? [coordinates] : coordinates;
    
    const geometries = [];
    
    polygons.forEach(polygon => {
      const projected = projectCoordinates(polygon, projection, 0.01);
      const geom = createExtrudedShape(projected, height, bevel);
      if (geom) geometries.push(geom);
    });
    
    if (geometries.length === 0) return null;
    if (geometries.length === 1) return geometries[0];
    
    // Merge multiple geometries
    return mergeGeometries(geometries);
  }, [feature, projection, height, bevel]);
  
  // Animation
  const targetY = useRef(0);
  const currentY = useRef(0);
  
  useFrame((state, delta) => {
    if (meshRef.current) {
      currentY.current = THREE.MathUtils.lerp(currentY.current, targetY.current, delta * 8);
      meshRef.current.position.y = currentY.current;
    }
  });
  
  if (!geometry) return null;
  
  const name = feature.properties?.name || '';
  const adcode = feature.properties?.adcode;
  
  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[0, 0, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        targetY.current = 0.05;
        onHover({ name, adcode, position: e.point });
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        targetY.current = 0;
        onHover(null);
        document.body.style.cursor = 'default';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(adcode, name);
      }}
    >
      <meshStandardMaterial
        color={color}
        metalness={0.3}
        roughness={0.6}
        emissive={color}
        emissiveIntensity={0.1}
      />
    </mesh>
  );
}

// Side walls for regions
function RegionSides({ feature, projection, settings, index, total }) {
  const { height, colorStart, colorEnd } = settings;
  
  const color = useMemo(() => {
    const startColor = new THREE.Color(colorStart);
    const endColor = new THREE.Color(colorEnd);
    const t = total > 1 ? index / (total - 1) : 0.5;
    return startColor.clone().lerp(endColor, t).multiplyScalar(0.4);
  }, [colorStart, colorEnd, index, total]);
  
  const geometry = useMemo(() => {
    const { type, coordinates } = feature.geometry;
    const polygons = type === 'Polygon' ? [coordinates] : coordinates;
    
    const positions = [];
    const indices = [];
    let vertexIndex = 0;
    
    polygons.forEach(polygon => {
      const projected = projectCoordinates(polygon, projection, 0.01);
      const outer = projected[0];
      
      for (let i = 0; i < outer.length - 1; i++) {
        const [x1, z1] = outer[i];
        const [x2, z2] = outer[i + 1];
        
        // Four corners of the side face
        positions.push(x1, 0, -z1);           // bottom left
        positions.push(x2, 0, -z2);           // bottom right
        positions.push(x2, height, -z2);      // top right
        positions.push(x1, height, -z1);      // top left
        
        // Two triangles
        indices.push(vertexIndex, vertexIndex + 1, vertexIndex + 2);
        indices.push(vertexIndex, vertexIndex + 2, vertexIndex + 3);
        
        vertexIndex += 4;
      }
    });
    
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    
    return geom;
  }, [feature, projection, height]);
  
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        color={color}
        metalness={0.2}
        roughness={0.8}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// Main Map3D component
export default function Map3D({ geoData, settings, onRegionHover, onRegionClick }) {
  // Create projection centered on data
  const projection = useMemo(() => {
    if (!geoData) return null;
    
    // Calculate centroid
    let totalLng = 0, totalLat = 0, count = 0;
    
    geoData.features.forEach(f => {
      const centroid = f.properties?.centroid || f.properties?.center;
      if (centroid) {
        totalLng += centroid[0];
        totalLat += centroid[1];
        count++;
      }
    });
    
    const centerLng = count > 0 ? totalLng / count : 105;
    const centerLat = count > 0 ? totalLat / count : 35;
    
    return d3.geoMercator()
      .center([centerLng, centerLat])
      .scale(600)
      .translate([0, 0]);
  }, [geoData]);
  
  if (!geoData || !projection) return null;
  
  const features = geoData.features;
  
  return (
    <group>
      {features.map((feature, index) => (
        <group key={feature.properties?.adcode || index}>
          <RegionMesh
            feature={feature}
            projection={projection}
            settings={settings}
            index={index}
            total={features.length}
            onHover={onRegionHover}
            onClick={onRegionClick}
          />
          <RegionSides
            feature={feature}
            projection={projection}
            settings={settings}
            index={index}
            total={features.length}
          />
        </group>
      ))}
    </group>
  );
}
