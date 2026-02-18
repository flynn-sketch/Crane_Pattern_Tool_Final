
import React, { useState, useRef, useEffect, useCallback } from 'react';

// Color Palette from provided image
const COLORS = {
  CREAM: '#FBF7E9',
  CORAL: '#FF5F5F',
  DARK: '#1E1B1D',
  WHITE: '#FFFFFF',
  LAVENDER: '#E0D9FF',
  SLATE: '#636C84'
};

const PALETTE = Object.values(COLORS);

type ShapeType = 'sphere' | 'cube' | 'torus' | 'pyramid' | 'cylinder' | 'plane';

// Types
interface Particle {
  baseX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  vx: number; // Velocity X
  vy: number; // Velocity Y
  vz: number; // Velocity Z
  size: number;
  index: number;
  t: number;
  screenX: number;
  screenY: number;
  screenZ: number;
  opacity: number;
  depthFactor: number;
}

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
}

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}

const Slider: React.FC<SliderProps> = ({ label, value, onChange, min, max, step = 0.01 }) => (
  <div className="slider-group">
    <div className="slider-header">
      <span className="slider-label">{label}</span>
      <span className="slider-value">{typeof value === 'number' ? value.toFixed(step >= 1 ? 0 : 2) : value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);

const ColorPicker: React.FC<ColorPickerProps> = ({ label, value, onChange, options }) => (
  <div className="color-group">
    <span className="color-label">{label}</span>
    <div className="color-swatches">
      {options.map((color) => (
        <button
          key={color}
          className={`color-swatch ${value === color ? 'active' : ''}`}
          style={{ backgroundColor: color }}
          onClick={() => onChange(color)}
          title={color}
        />
      ))}
    </div>
  </div>
);

const MurmurationSphere: React.FC = () => {
  // Core parameters
  const [sphereRadius, setSphereRadius] = useState<number>(200);
  const [particleCount, setParticleCount] = useState<number>(1200);
  const [baseParticleSize, setBaseParticleSize] = useState<number>(3);
  const [horizontalSizeGradient, setHorizontalSizeGradient] = useState<number>(0);
  
  // Topology
  const [shapeType, setShapeType] = useState<ShapeType>('sphere');

  // Breakout parameters
  const [chaosFactor, setChaosFactor] = useState<number>(0);
  const [warpFactor, setWarpFactor] = useState<number>(0.2);
  const [cohesion, setCohesion] = useState<number>(1.2);
  
  // Distribution parameters
  const [spiralTightness, setSpiralTightness] = useState<number>(0.15);
  const [verticalSpread, setVerticalSpread] = useState<number>(1.0);
  const [horizontalSpread, setHorizontalSpread] = useState<number>(1.0);
  const [phiOffset, setPhiOffset] = useState<number>(137.5); 
  const [distributionMode, setDistributionMode] = useState<string>('fibonacci');
  const [swarmDensity, setSwarmDensity] = useState<number>(0.5);
  const [flockTightness, setFlockTightness] = useState<number>(0.3);
  
  // Depth & perspective
  const [depthScale, setDepthScale] = useState<number>(0.8);
  const [perspectiveStrength, setPerspectiveStrength] = useState<number>(1.0);
  
  // Flow & turbulence
  const [flowStrength, setFlowStrength] = useState<number>(0.6);
  const [turbulence, setTurbulence] = useState<number>(0.1);
  const [noiseScale, setNoiseScale] = useState<number>(0.005);
  const [flowDirection, setFlowDirection] = useState<number>(180);
  
  // Animation
  const [rotationSpeedX, setRotationSpeedX] = useState<number>(0.001);
  const [rotationSpeedY, setRotationSpeedY] = useState<number>(0.0015);
  const [rotationSpeedZ, setRotationSpeedZ] = useState<number>(0.0005);
  const [isAnimating, setIsAnimating] = useState<boolean>(true);
  
  // Visual style
  const [sizeVariation, setSizeVariation] = useState<number>(0.5);
  const [hollowCenter, setHollowCenter] = useState<number>(0.1);
  
  // Colors
  const [backgroundColor, setBackgroundColor] = useState<string>(COLORS.DARK);
  const [particleColor, setParticleColor] = useState<string>(COLORS.CORAL);
  
  // Canvas state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const rotationRef = useRef({ x: 0, y: 0, z: 0 });
  const particlesRef = useRef<Particle[]>([]);
  const [exportDataUrl, setExportDataUrl] = useState<string | null>(null);
  
  const getAllowedColors = (exclusionBg?: string) => {
    let forbidden: string[] = [];
    if (exclusionBg === COLORS.WHITE) forbidden.push(COLORS.CREAM);
    if (exclusionBg === COLORS.CREAM) forbidden.push(COLORS.WHITE);
    if (exclusionBg) forbidden.push(exclusionBg);
    return PALETTE.filter(c => !forbidden.includes(c));
  };

  const noise = useCallback(() => {
    const p = new Uint8Array(512);
    const perm = new Uint8Array(512);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const n = Math.floor((i + 1) * Math.random());
      const q = p[i]; p[i] = p[n]; p[n] = q;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const grad3 = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
    const dot3 = (g: number[], x: number, y: number, z: number) => g[0]*x + g[1]*y + g[2]*z;
    const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a: number, b: number, t: number) => (1 - t) * a + t * b;
    return (x: number, y: number, z: number) => {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
      x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
      const u = fade(x), v = fade(y), w = fade(z);
      const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z;
      const B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
      return lerp(lerp(lerp(dot3(grad3[perm[AA] % 12], x, y, z), dot3(grad3[perm[BA] % 12], x-1, y, z), u), lerp(dot3(grad3[perm[AB] % 12], x, y-1, z), dot3(grad3[perm[BB] % 12], x-1, y-1, z), u), v), lerp(lerp(dot3(grad3[perm[AA+1] % 12], x, y, z-1), dot3(grad3[perm[BA+1] % 12], x-1, y, z-1), u), lerp(dot3(grad3[perm[AB+1] % 12], x, y-1, z-1), dot3(grad3[perm[BB+1] % 12], x-1, y-1, z-1), u), v), w);
    };
  }, []);
  
  const noiseFunc = useRef(noise());
  
  const generateParticles = useCallback(() => {
    const particles: Particle[] = [];
    const goldenAngle = phiOffset * (Math.PI / 180);

    for (let i = 0; i < particleCount; i++) {
      const t = i / particleCount;
      let x = 0, y = 0, z = 0, theta = 0, phi = 0;

      // Handle basic distribution modes or stream override
      if (distributionMode === 'stream') {
        const progress = t * 6 - 3;
        const curveX = progress;
        const curveY = Math.sin(progress * 1.5) * 0.5 * verticalSpread;
        const curveZ = Math.cos(progress * 2.0) * 0.3 * horizontalSpread;
        const scatter = 0.2 * (1 + noiseFunc.current(i * 0.1, 0, 0));
        const angle = Math.random() * Math.PI * 2;
        x = curveX + Math.cos(angle) * scatter;
        y = curveY + Math.sin(angle) * scatter;
        z = curveZ + (Math.random() - 0.5) * scatter;
      } else {
        // Base coordinate generation based on ShapeType
        switch (shapeType) {
          case 'sphere':
            theta = goldenAngle * i * (1 + spiralTightness);
            phi = Math.acos(1 - 2 * (i + 0.5) / particleCount) * verticalSpread;
            theta = theta * horizontalSpread;
            x = Math.sin(phi) * Math.cos(theta);
            y = Math.sin(phi) * Math.sin(theta);
            z = Math.cos(phi);
            break;
          case 'cube':
            const face = Math.floor(Math.random() * 6);
            const u = Math.random() * 2 - 1;
            const v = Math.random() * 2 - 1;
            if (face === 0) { x = 1; y = u; z = v; }
            else if (face === 1) { x = -1; y = u; z = v; }
            else if (face === 2) { x = u; y = 1; z = v; }
            else if (face === 3) { x = u; y = -1; z = v; }
            else if (face === 4) { x = u; y = v; z = 1; }
            else { x = u; y = v; z = -1; }
            x *= horizontalSpread; y *= verticalSpread; z *= horizontalSpread;
            break;
          case 'torus':
            const majorR = 1.0 * horizontalSpread;
            const minorR = 0.4 * verticalSpread;
            const uT = Math.random() * Math.PI * 2;
            const vT = Math.random() * Math.PI * 2;
            x = (majorR + minorR * Math.cos(vT)) * Math.cos(uT);
            y = (majorR + minorR * Math.cos(vT)) * Math.sin(uT);
            z = minorR * Math.sin(vT);
            break;
          case 'pyramid':
            const pFace = Math.floor(Math.random() * 5);
            const uP = Math.random();
            const vP = Math.random();
            if (pFace === 0) { // Base
              x = (uP * 2 - 1) * horizontalSpread;
              z = (vP * 2 - 1) * horizontalSpread;
              y = -1 * verticalSpread;
            } else { // Sides
              const angle = (pFace - 1) * (Math.PI / 2);
              const px = (uP * 2 - 1) * (1 - vP);
              const py = vP * 2 - 1;
              const pz = (1 - vP);
              // Rotate by angle
              x = (px * Math.cos(angle) - pz * Math.sin(angle)) * horizontalSpread;
              z = (px * Math.sin(angle) + pz * Math.cos(angle)) * horizontalSpread;
              y = py * verticalSpread;
            }
            break;
          case 'cylinder':
            const cTheta = Math.random() * Math.PI * 2;
            const cHeight = (Math.random() * 2 - 1) * verticalSpread;
            x = Math.cos(cTheta) * horizontalSpread;
            z = Math.sin(cTheta) * horizontalSpread;
            y = cHeight;
            break;
          case 'plane':
            x = (Math.random() * 2 - 1) * horizontalSpread;
            z = (Math.random() * 2 - 1) * horizontalSpread;
            y = (noiseFunc.current(x * 2, z * 2, i * 0.01) * 0.2) * verticalSpread;
            break;
        }

        // Apply secondary behaviors (murmur, drift, swarm)
        if (distributionMode === 'murmur') {
            const angleM = phi * 4 + theta * 2;
            x += Math.sin(angleM) * 0.15 * flockTightness;
            z += Math.cos(angleM) * 0.15 * flockTightness;
        } else if (distributionMode === 'swarm') {
            const sn = noiseFunc.current(t * 10, x * 3, z * 3);
            x *= (1 + sn * swarmDensity);
            y *= (1 + sn * swarmDensity);
            z *= (1 + sn * swarmDensity);
        } else if (distributionMode === 'drift') {
            x += noiseFunc.current(t * 5, 0, 0) * swarmDensity * 0.4;
            y += noiseFunc.current(0, t * 5, 0) * swarmDensity * 0.4;
            z += noiseFunc.current(0, 0, t * 5) * swarmDensity * 0.4;
        }
      }
      
      if (warpFactor > 0) {
        const wn = noiseFunc.current(x * 2, y * 2, z * 2);
        const wn2 = noiseFunc.current(z * 4, x * 4, y * 4);
        x += wn * warpFactor;
        y += wn2 * warpFactor;
        z += (wn + wn2) * 0.5 * warpFactor;
      }
      
      let currentRadius = sphereRadius;
      if (chaosFactor > 0) {
        const cn = noiseFunc.current(i * 0.05, 0, 0);
        currentRadius *= (1 + cn * chaosFactor * 2);
      }

      const distFromCenter = Math.sqrt(x*x + y*y + z*z);
      if (distFromCenter > 0 && distFromCenter < hollowCenter) {
        const scale = hollowCenter / distFromCenter; x *= scale; y *= scale; z *= scale;
      }
      
      const turbX = noiseFunc.current(x * noiseScale * 100, y * noiseScale * 100, z * noiseScale * 100) * turbulence;
      const turbY = noiseFunc.current(y * noiseScale * 100, z * noiseScale * 100, x * noiseScale * 100) * turbulence;
      const turbZ = noiseFunc.current(z * noiseScale * 100, x * noiseScale * 100, y * noiseScale * 100) * turbulence;
      
      let finalX = x * currentRadius + turbX * sphereRadius;
      let finalY = y * currentRadius + turbY * sphereRadius;
      let finalZ = z * currentRadius + turbZ * sphereRadius;
      
      const size = baseParticleSize * (1 + noiseFunc.current(i * 0.1, 0, 0) * sizeVariation);
      particles.push({ 
        baseX: x, baseY: y, baseZ: z, 
        x: finalX, y: finalY, z: finalZ, 
        vx: 0, vy: 0, vz: 0,
        size, index: i, t, screenX: 0, screenY: 0, screenZ: 0, opacity: 1, depthFactor: 1 
      });
    }
    particlesRef.current = particles;
  }, [particleCount, sphereRadius, baseParticleSize, spiralTightness, verticalSpread, horizontalSpread, phiOffset, turbulence, noiseScale, sizeVariation, hollowCenter, distributionMode, swarmDensity, flockTightness, chaosFactor, warpFactor, shapeType]);
  
  const rotatePoint = useCallback((x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
    let y1 = y * Math.cos(rx) - z * Math.sin(rx);
    let z1 = y * Math.sin(rx) + z * Math.cos(rx);
    let x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
    let z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
    let x3 = x2 * Math.cos(rz) - y1 * Math.sin(rz);
    let y3 = x2 * Math.sin(rz) + y1 * Math.cos(rz);
    return { x: x3, y: y3, z: z2 };
  }, []);
  
  const getVelocity = useCallback((x: number, y: number, z: number, time: number) => {
    const flowAngle = flowDirection * (Math.PI / 180);
    const ns = noiseScale;
    const nx = x / sphereRadius;
    const ny = y / sphereRadius;
    const nz = z / sphereRadius;
    
    const n1 = noiseFunc.current(nx * ns + time * 0.1, ny * ns, nz * ns);
    const n2 = noiseFunc.current(nz * ns, nx * ns + time * 0.1, ny * ns);
    const n3 = noiseFunc.current(ny * ns, nz * ns, nx * ns + time * 0.1);

    const isStream = distributionMode === 'stream';
    let vx = (isStream ? Math.cos(flowAngle) : 0 + n1 * 0.5) * flowStrength * 12;
    let vy = (isStream ? Math.sin(flowAngle) : 0 + n2 * 0.5) * flowStrength * 12;
    let vz = n3 * flowStrength * 6;

    if (distributionMode === 'stream') {
        const pathY = Math.sin(nx * 1.5) * 100 * verticalSpread;
        const pathZ = Math.cos(nx * 2.0) * 80 * horizontalSpread;
        vy += (pathY - y) * cohesion * 0.05;
        vz += (pathZ - z) * cohesion * 0.05;
    } else {
        const currentDist = Math.sqrt(x*x + y*y + z*z);
        const targetDist = sphereRadius;
        const diff = (targetDist - currentDist) / (targetDist || 1);
        vx += (x / (currentDist || 1)) * diff * cohesion * 50;
        vy += (y / (currentDist || 1)) * diff * cohesion * 50;
        vz += (z / (currentDist || 1)) * diff * cohesion * 50;
    }
    
    return { vx, vy, vz };
  }, [flowDirection, flowStrength, noiseScale, cohesion, sphereRadius, distributionMode, verticalSpread, horizontalSpread]);

  const getTransformedParticles = useCallback((timeSec: number) => {
    const { x: rx, y: ry, z: rz } = rotationRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return [];
    const width = canvas.width, height = canvas.height, centerX = width / 2, centerY = height / 2;

    const transformed = particlesRef.current.map(p => {
      const vel = getVelocity(p.x, p.y, p.z, timeSec);
      const flowedPos = { x: p.x + vel.vx * 4, y: p.y + vel.vy * 4, z: p.z + vel.vz * 4 };
      const rotated = rotatePoint(flowedPos.x, flowedPos.y, flowedPos.z, rx, ry, rz);
      const rotatedVel = rotatePoint(vel.vx, vel.vy, vel.vz, rx, ry, rz);
      const depthFactor = depthScale + (1 - depthScale) * ((rotated.z + sphereRadius) / (sphereRadius * 2 || 1));
      const perspective = 1 + (rotated.z / (sphereRadius || 1)) * perspectiveStrength * 0.3;
      
      const screenX = centerX + rotated.x * perspective;
      const screenY = centerY + rotated.y * perspective;
      
      const xPercent = screenX / width;
      const xGradientFactor = 1 + (xPercent - 0.5) * horizontalSizeGradient * 2;
      let finalSize = p.size * depthFactor * perspective * Math.max(0, xGradientFactor);

      return { 
        ...p, 
        screenX, 
        screenY, 
        screenZ: rotated.z, 
        vx: rotatedVel.x, 
        vy: rotatedVel.y,
        size: finalSize, 
        depthFactor 
      };
    });

    return transformed.sort((a, b) => a.screenZ - b.screenZ);
  }, [getVelocity, rotatePoint, sphereRadius, depthScale, perspectiveStrength, horizontalSizeGradient]);

  const render = useCallback((time: number) => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const width = canvas.width, height = canvas.height;
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
    
    if (isAnimating) {
      rotationRef.current.x += rotationSpeedX; rotationRef.current.y += rotationSpeedY; rotationRef.current.z += rotationSpeedZ;
    }
    
    const timeSec = time * 0.001;
    const transformedParticles = getTransformedParticles(timeSec);

    transformedParticles.forEach(p => {
      if (p.size <= 0) return;
      ctx.save();
      ctx.globalAlpha = 1.0; 
      ctx.fillStyle = particleColor; 
      ctx.strokeStyle = particleColor; 
      ctx.lineWidth = p.size * 0.4; 
      ctx.lineCap = 'round'; 
      ctx.lineJoin = 'round';
      ctx.translate(p.screenX, p.screenY);
      
      const angle = Math.atan2(p.vy, p.vx);
      ctx.rotate(angle + Math.PI / 2);
      
      const s = p.size;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.8);
      ctx.lineTo(s * 1.4, s * 1.2);
      ctx.quadraticCurveTo(0, s * 0.3, -s * 1.4, s * 1.2);
      ctx.closePath();
      ctx.fill();
      
      ctx.restore();
    });
    if (isAnimating) animationRef.current = requestAnimationFrame(render);
  }, [backgroundColor, particleColor, isAnimating, rotationSpeedX, rotationSpeedY, rotationSpeedZ, getTransformedParticles]);
  
  const exportToSVG = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.width, height = canvas.height;
    const timeSec = performance.now() * 0.001;
    const particles = getTransformedParticles(timeSec);

    let svgContent = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`;
    svgContent += `<rect width="${width}" height="${height}" fill="${backgroundColor}" />`;
    particles.forEach(p => {
      if (p.size <= 0) return;
      const angle = (Math.atan2(p.vy, p.vx) + Math.PI / 2) * (180 / Math.PI);
      const s = p.size;
      const pathData = `M 0,${-s * 1.8} L ${s * 1.4},${s * 1.2} Q 0,${s * 0.3} ${-s * 1.4},${s * 1.2} Z`;
      svgContent += `<path d="${pathData}" fill="${particleColor}" transform="translate(${p.screenX}, ${p.screenY}) rotate(${angle})" />`;
    });
    svgContent += `</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studio-shapes-${Date.now()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  useEffect(() => { generateParticles(); }, [generateParticles]);
  useEffect(() => {
    if (isAnimating) animationRef.current = requestAnimationFrame(render);
    return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); };
  }, [render, isAnimating]);
  
  useEffect(() => { if (!isAnimating) render(performance.now()); }, [render, isAnimating, particleColor, backgroundColor, sphereRadius, depthScale, perspectiveStrength, shapeType]);
  
  const randomize = () => {
    const bgPool = PALETTE;
    const newBg = bgPool[Math.floor(Math.random() * bgPool.length)];
    setBackgroundColor(newBg);
    const allowedParticles = getAllowedColors(newBg);
    setParticleColor(allowedParticles[Math.floor(Math.random() * allowedParticles.length)]);

    setSphereRadius(100 + Math.random() * 200);
    setParticleCount(500 + Math.random() * 2000);
    setBaseParticleSize(0.5 + Math.random() * 10);
    setHorizontalSizeGradient(Math.random() * 2 - 1);
    setShapeType(['sphere', 'cube', 'torus', 'pyramid', 'cylinder', 'plane'][Math.floor(Math.random() * 6)] as ShapeType);
    setDistributionMode(['fibonacci', 'swarm', 'murmur', 'drift', 'stream'][Math.floor(Math.random() * 5)]);
    setSpiralTightness(Math.random());
    setPhiOffset(90 + Math.random() * 90);
    setHollowCenter(Math.random() * 0.4);
    setDepthScale(0.2 + Math.random() * 0.8);
    setPerspectiveStrength(Math.random() * 2);
    setFlowStrength(0.1 + Math.random() * 1.5);
    setFlowDirection(Math.random() * 360);
    setTurbulence(Math.random() * 0.5);
    setNoiseScale(0.001 + Math.random() * 0.03);
    setRotationSpeedX((Math.random() - 0.5) * 0.005);
    setRotationSpeedY((Math.random() - 0.5) * 0.005);
    setRotationSpeedZ((Math.random() - 0.5) * 0.005);
    setChaosFactor(Math.random() > 0.8 ? Math.random() : 0);
    setWarpFactor(Math.random() > 0.8 ? Math.random() : 0);
    setCohesion(0.5 + Math.random() * 1.5);
  };

  const applyPreset = (presetName: string) => {
    setChaosFactor(0);
    setWarpFactor(0);
    setCohesion(0.5);
    setVerticalSpread(1.0);
    setHorizontalSpread(1.0);
    setTurbulence(0.1);
    setHorizontalSizeGradient(0);
    setShapeType('sphere');
    setDistributionMode('fibonacci');
    
    switch (presetName) {
      case 'stream':
        setDistributionMode('stream');
        setCohesion(2.2);
        setParticleCount(2000);
        setBaseParticleSize(4);
        setFlowStrength(1.2);
        setFlowDirection(180);
        setWarpFactor(0.4);
        setChaosFactor(0.2);
        setTurbulence(0.05);
        setRotationSpeedY(0.001);
        setRotationSpeedX(0.0002);
        setVerticalSpread(1.2);
        setHorizontalSpread(1.0);
        setNoiseScale(0.005);
        break;
      case 'cube_vortex':
        setShapeType('cube');
        setWarpFactor(1.2);
        setParticleCount(1500);
        setBaseParticleSize(3);
        setRotationSpeedY(0.004);
        setCohesion(0.8);
        break;
      case 'torus_flow':
        setShapeType('torus');
        setDistributionMode('murmur');
        setParticleCount(1800);
        setBaseParticleSize(2);
        setVerticalSpread(1.5);
        setHorizontalSpread(1.2);
        setTurbulence(0.3);
        break;
      case 'standard':
        setDistributionMode('fibonacci');
        setParticleCount(800);
        setBaseParticleSize(3);
        setSpiralTightness(0.15);
        setHollowCenter(0.1);
        setTurbulence(0.1);
        setFlowStrength(0.4);
        break;
      case 'shattered':
        setChaosFactor(0.8);
        setWarpFactor(0.2);
        setParticleCount(1500);
        setBaseParticleSize(2);
        setTurbulence(0.3);
        setDistributionMode('swarm');
        break;
      case 'minimal_plane':
        setShapeType('plane');
        setParticleCount(300);
        setBaseParticleSize(8);
        setHollowCenter(0);
        setRotationSpeedX(0.001);
        setRotationSpeedY(0.001);
        setVerticalSpread(0.5);
        break;
      case 'pyramid_blueprint':
        setShapeType('pyramid');
        setBackgroundColor(COLORS.DARK);
        setParticleColor(COLORS.WHITE);
        setParticleCount(600);
        setBaseParticleSize(4);
        setTurbulence(0);
        setHollowCenter(0.4);
        break;
    }
  };
  
  const closeExportModal = () => setExportDataUrl(null);
  
  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      backgroundColor: backgroundColor,
      fontFamily: "'IBM Plex Mono', 'SF Mono', Monaco, monospace",
      color: COLORS.DARK,
      transition: 'background-color 0.3s ease'
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500&display=swap');
        * { box-sizing: border-box; }
        .control-panel { 
          width: 360px; 
          height: 100vh; 
          overflow-y: auto; 
          background: ${COLORS.WHITE}; 
          border-right: 1px solid ${COLORS.SLATE}33; 
          padding: 30px; 
          box-shadow: 10px 0 30px rgba(0,0,0,0.02);
          position: relative;
          z-index: 10;
        }
        .control-panel::-webkit-scrollbar { width: 4px; }
        .control-panel::-webkit-scrollbar-thumb { background: ${COLORS.SLATE}22; border-radius: 2px; }
        .panel-title { font-size: 14px; font-weight: 500; letter-spacing: 3px; text-transform: uppercase; color: ${COLORS.SLATE}; margin-bottom: 30px; padding-bottom: 15px; border-bottom: 1px solid ${COLORS.SLATE}22; }
        .section { margin-bottom: 35px; }
        .section-title { font-size: 10px; font-weight: 600; letter-spacing: 1.5px; text-transform: uppercase; color: ${COLORS.CORAL}; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; }
        .section-title::after { content: ''; flex: 1; height: 1px; background: ${COLORS.SLATE}11; }
        .slider-group { margin-bottom: 18px; }
        .slider-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
        .slider-label { font-size: 11px; color: ${COLORS.SLATE}; font-weight: 400; }
        .slider-value { font-size: 10px; color: ${COLORS.CORAL}; font-family: 'IBM Plex Mono', monospace; }
        input[type="range"] { width: 100%; height: 2px; -webkit-appearance: none; background: ${COLORS.SLATE}22; outline: none; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; background: ${COLORS.DARK}; border-radius: 0; cursor: pointer; transition: transform 0.1s ease; }
        .color-group { margin-bottom: 18px; }
        .color-label { font-size: 11px; color: ${COLORS.SLATE}; display: block; margin-bottom: 10px; }
        .color-swatches { display: flex; gap: 8px; flex-wrap: wrap; }
        .color-swatch { width: 24px; height: 24px; border: 1px solid ${COLORS.SLATE}33; cursor: pointer; transition: 0.2s; border-radius: 2px; }
        .color-swatch.active { transform: scale(1.15); border: 2px solid ${COLORS.DARK}; }
        .button-row { display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; }
        button { padding: 10px 12px; background: transparent; border: 1px solid ${COLORS.DARK}; border-radius: 0; color: ${COLORS.DARK}; font-family: inherit; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; cursor: pointer; transition: 0.2s; flex: 1 1 auto; min-width: 80px; }
        button:hover { background: ${COLORS.DARK}; color: ${COLORS.WHITE}; }
        button.primary { background: ${COLORS.DARK}; color: ${COLORS.WHITE}; flex: 1; }
        button.randomize { background: ${COLORS.CORAL}; border-color: ${COLORS.CORAL}; color: ${COLORS.WHITE}; font-weight: 500; font-size: 10px; padding: 12px; }
        button.randomize:hover { background: ${COLORS.DARK}; border-color: ${COLORS.DARK}; }
        .canvas-container { flex: 1; display: flex; align-items: center; justify-content: center; padding: 60px; transition: background-color 0.3s ease; }
        canvas { max-width: 100%; height: auto; display: block; }
        .divider { height: 1px; background: ${COLORS.SLATE}11; margin: 30px 0; }
        .export-modal { position: fixed; inset: 0; background: ${COLORS.DARK}EE; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 1000; padding: 40px; }
        .export-modal img { max-width: 80%; border: 10px solid ${COLORS.WHITE}; }
      `}</style>
      
      <div className="control-panel">
        <h1 className="panel-title">Studio Shapes</h1>
        
        <div className="section">
          <div className="section-title">Presets</div>
          <button className="randomize" style={{ width: '100%', marginBottom: '15px' }} onClick={randomize}>Randomize All</button>
          <div className="button-row">
            <button className="primary" onClick={() => applyPreset('stream')}>Flowing Ribbon</button>
            <button onClick={() => applyPreset('cube_vortex')}>Cube Vortex</button>
          </div>
          <div className="button-row">
            <button onClick={() => applyPreset('torus_flow')}>Torus Flow</button>
            <button onClick={() => applyPreset('pyramid_blueprint')}>Pyramid</button>
            <button onClick={() => applyPreset('minimal_plane')}>Plane</button>
          </div>
          <div className="button-row">
            <button onClick={() => applyPreset('standard')}>Sphere</button>
            <button onClick={() => applyPreset('shattered')}>Shattered</button>
          </div>
        </div>

        <div className="section">
          <div className="section-title">Topology</div>
          <div className="button-row">
            {(['sphere', 'cube', 'torus', 'pyramid', 'cylinder', 'plane'] as ShapeType[]).map(s => (
                <button 
                  key={s} 
                  className={shapeType === s ? 'primary' : ''} 
                  onClick={() => {
                      setShapeType(s);
                      if (distributionMode === 'stream') setDistributionMode('fibonacci');
                  }}
                >
                  {s}
                </button>
            ))}
          </div>
          <Slider label="Vertical Scale" value={verticalSpread} onChange={setVerticalSpread} min={0.1} max={3} />
          <Slider label="Horizontal Scale" value={horizontalSpread} onChange={setHorizontalSpread} min={0.1} max={3} />
        </div>
        
        <div className="section">
          <div className="section-title">Fluid Dynamics</div>
          <Slider label="Path Cohesion" value={cohesion} onChange={setCohesion} min={0} max={3} />
          <Slider label="Flow Strength" value={flowStrength} onChange={setFlowStrength} min={0} max={3} />
          <Slider label="Turbulence" value={turbulence} onChange={setTurbulence} min={0} max={1} />
          <Slider label="Warp Intensity" value={warpFactor} onChange={setWarpFactor} min={0} max={3} />
        </div>
        
        <div className="section">
          <div className="section-title">Geometry</div>
          <Slider label="Global Radius" value={sphereRadius} onChange={setSphereRadius} min={50} max={400} step={1} />
          <Slider label="Density" value={particleCount} onChange={setParticleCount} min={100} max={3000} step={10} />
          <Slider label="Base Size" value={baseParticleSize} onChange={setBaseParticleSize} min={0.5} max={15} step={0.1} />
          <Slider label="Side Size Gradient" value={horizontalSizeGradient} onChange={setHorizontalSizeGradient} min={-1.5} max={1.5} step={0.01} />
          <Slider label="Chaos" value={chaosFactor} onChange={setChaosFactor} min={0} max={2} />
        </div>
        
        <div className="section">
          <div className="section-title">Distribution</div>
          <div className="button-row">
            <button className={distributionMode === 'stream' ? 'primary' : ''} onClick={() => setDistributionMode('stream')}>Stream</button>
            <button className={distributionMode === 'fibonacci' ? 'primary' : ''} onClick={() => setDistributionMode('fibonacci')}>Standard</button>
            <button className={distributionMode === 'murmur' ? 'primary' : ''} onClick={() => setDistributionMode('murmur')}>Organic</button>
          </div>
          <div className="button-row" style={{ marginTop: '8px' }}>
            <button className={distributionMode === 'swarm' ? 'primary' : ''} onClick={() => setDistributionMode('swarm')}>Swarm</button>
            <button className={distributionMode === 'drift' ? 'primary' : ''} onClick={() => setDistributionMode('drift')}>Drift</button>
          </div>
        </div>
        
        <div className="section">
          <div className="section-title">Palette</div>
          <ColorPicker 
            label="Background" 
            value={backgroundColor} 
            onChange={setBackgroundColor} 
            options={PALETTE}
          />
          <ColorPicker 
            label="Foreground" 
            value={particleColor} 
            onChange={setParticleColor} 
            options={getAllowedColors(backgroundColor)}
          />
        </div>
        
        <div className="divider" />
        
        <div className="button-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <button className="primary" onClick={() => setExportDataUrl(canvasRef.current?.toDataURL('image/png') || null)}>Save PNG</button>
          <button className="primary" onClick={exportToSVG}>Export SVG</button>
        </div>
        <div className="button-row" style={{ marginTop: '8px' }}>
          <button style={{ width: '100%' }} onClick={() => {
            rotationRef.current = { x: 0, y: 0, z: 0 };
            setBackgroundColor(COLORS.DARK);
            setParticleColor(COLORS.CORAL);
            setChaosFactor(0);
            setWarpFactor(0.2);
            setCohesion(1.2);
            setHorizontalSizeGradient(0);
            setShapeType('sphere');
            setDistributionMode('fibonacci');
          }}>Reset Parameters</button>
        </div>
      </div>
      
      <div className="canvas-container" style={{ backgroundColor: backgroundColor }}>
        <canvas ref={canvasRef} width={800} height={800} />
      </div>
      
      {exportDataUrl && (
        <div className="export-modal" onClick={closeExportModal}>
          <img src={exportDataUrl} alt="Exported Frame" />
          <div style={{ color: COLORS.WHITE, marginTop: '20px', fontSize: '11px', letterSpacing: '1px' }}>
            RIGHT CLICK TO SAVE AS IMAGE
          </div>
          <button style={{ marginTop: '20px', borderColor: COLORS.WHITE, color: COLORS.WHITE }} onClick={closeExportModal}>Return</button>
        </div>
      )}
    </div>
  );
};

export default MurmurationSphere;
