'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { Geometry, Mesh, Program, Renderer, Transform, Triangle } from 'ogl';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface ParticleRaysProps {
  color?: string;
  particleColor?: string;
  intensity?: number;
  spread?: number;
  length?: number;
  originX?: number;
  angle?: number;
  rayCount?: number;
  particleCount?: number;
  particleSize?: number;
  speed?: number;
  sparkle?: number;
  hoverRadius?: number;
  rippleStrength?: number;
  rippleSpeed?: number;
  intro?: boolean;
  introDuration?: number;
  lightMode?: boolean;
  className?: string;
  style?: CSSProperties;
}

interface LiveSettings {
  color: [number, number, number];
  particleColor: [number, number, number];
  intensity: number;
  spread: number;
  length: number;
  originX: number;
  angle: number;
  rayCount: number;
  particleSize: number;
  speed: number;
  sparkle: number;
  hoverRadius: number;
  rippleStrength: number;
  rippleSpeed: number;
  intro: boolean;
  introDuration: number;
  lightMode: boolean;
}

function parseHexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) / 255;
    const g = parseInt(cleaned[1] + cleaned[1], 16) / 255;
    const b = parseInt(cleaned[2] + cleaned[2], 16) / 255;
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;
    return [r, g, b];
  }
  return [0.89, 0.89, 0.91];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHARED_SHAFTS_GLSL = /* glsl */ `
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float noise1D(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), u);
}

float computeShafts(float fan, float rayCount, float t) {
  float a1 = fan * rayCount * 0.95;
  float n1 = noise1D(a1 + t * 0.08);
  float r1 = pow(clamp(0.5 + 0.5 * sin(a1 * 3.14159 + n1 * 2.1 + t * 0.16), 0.0, 1.0), 2.4);

  float a2 = fan * rayCount * 2.15 + 3.7;
  float n2 = noise1D(a2 - t * 0.06);
  float r2 = pow(clamp(0.5 + 0.5 * sin(a2 * 3.14159 + n2 * 1.8 - t * 0.11), 0.0, 1.0), 3.2);

  float n3 = noise1D(fan * rayCount * 0.42 + t * 0.04 + 11.3);
  return clamp(r1 * 0.58 + r2 * 0.42 + n3 * 0.25, 0.0, 1.25);
}
`;

const RAY_VERTEX = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const RAY_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform float uIntro;
uniform vec3 uColor;
uniform float uIntensity;
uniform float uSpread;
uniform float uLength;
uniform float uOriginX;
uniform float uAngleRad;
uniform float uRayCount;
uniform vec2 uMouse;
uniform float uHover;
uniform float uHoverRadius;
uniform vec2 uRippleOrigin;
uniform float uRippleAge;
uniform float uRippleStrength;
uniform float uRippleSpeed;
uniform float uLightMode;

${SHARED_SHAFTS_GLSL}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 origin = vec2(uOriginX, 1.36);
  vec2 p = (vUv - origin) * vec2(aspect, 1.0);

  vec2 dir = normalize(vec2(sin(uAngleRad), -cos(uAngleRad)));
  vec2 perp = vec2(-dir.y, dir.x);

  float along = dot(p, dir);
  float across = dot(p, perp);
  float fan = across / max(along, 0.001);

  float halfCone = 0.52 + 0.48 * uSpread;
  float coneMask = smoothstep(halfCone, halfCone * 0.08, abs(fan));

  float reach = max(0.7, 1.48 * uLength) * (0.25 + 0.75 * uIntro);
  float distFade = pow(clamp(1.0 - along / reach, 0.0, 1.0), 1.35);
  float nearFade = smoothstep(0.05, 0.28, along);
  float bottomFade = smoothstep(0.0, 0.16, vUv.y);

  float shafts = computeShafts(fan, uRayCount, uTime);
  float beamShafts = coneMask * distFade * nearFade * bottomFade * shafts;

  float centerPillar = exp(-fan * fan / (0.095 * max(0.35, uSpread))) *
    pow(clamp(1.0 - along / (reach * 0.92), 0.0, 1.0), 1.55) *
    nearFade * bottomFade;

  float topBloom = exp(-(p.x * p.x * 5.2 + max(0.0, 1.0 - vUv.y) * 5.5)) *
    smoothstep(0.35, 1.0, vUv.y);

  float wideAtmo = exp(-(p.x * p.x * 1.15 + max(0.0, 1.0 - vUv.y) * 2.3)) *
    bottomFade * 0.24;

  // Soft hover illumination lift
  vec2 mp = (vUv - uMouse) * vec2(aspect, 1.0);
  float mDist = length(mp);
  float hoverLift = exp(-mDist * mDist / max(0.002, uHoverRadius * uHoverRadius)) * uHover * 0.28;

  // Soft click ripple wave
  float ripple = 0.0;
  if (uRippleAge >= 0.0 && uRippleAge < 2.2) {
    vec2 rp = (vUv - uRippleOrigin) * vec2(aspect, 1.0);
    float rDist = length(rp);
    float rRadius = uRippleAge * 0.58 * uRippleSpeed;
    float rBand = exp(-pow((rDist - rRadius) * 14.0, 2.0));
    float rFade = max(0.0, 1.0 - uRippleAge / 2.2);
    ripple = rBand * rFade * uRippleStrength * 0.34;
  }

  float raw = (beamShafts * 0.56 + centerPillar * 0.62 + topBloom * 0.68 + wideAtmo) * uIntensity;
  raw = (raw * (1.0 + hoverLift) + ripple * coneMask * bottomFade) * uIntro;

  float alpha = mix(clamp(raw * 0.92, 0.0, 0.95), clamp(raw * 0.34, 0.0, 0.44), uLightMode);
  vec3 tint = mix(
    uColor,
    vec3(1.0),
    clamp((topBloom * 0.85 + centerPillar * 0.55) * (1.0 - uLightMode), 0.0, 0.92)
  );
  gl_FragColor = vec4(tint, alpha);
}
`;

const PARTICLE_VERTEX = /* glsl */ `
attribute vec3 position;
attribute vec3 aRand;

uniform vec2 uResolution;
uniform float uDpr;
uniform float uTime;
uniform float uIntro;
uniform float uSpread;
uniform float uLength;
uniform float uOriginX;
uniform float uAngleRad;
uniform float uRayCount;
uniform float uParticleSize;
uniform float uSparkle;
uniform vec2 uMouse;
uniform float uHover;
uniform float uHoverRadius;
uniform vec2 uRippleOrigin;
uniform float uRippleAge;
uniform float uRippleStrength;
uniform float uRippleSpeed;

varying float vAlpha;
varying float vSpark;

${SHARED_SHAFTS_GLSL}

void main() {
  float lane = position.x;
  float phase0 = position.y;
  float depth = position.z;

  float twinklePhase = aRand.x;
  float twinkleFreq = aRand.y;
  float swayAmp = aRand.z;

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float driftSpeed = 0.024 + depth * 0.052;
  float progress = fract(phase0 + uTime * driftSpeed);

  float reach = max(0.7, 1.48 * uLength);
  float along = 0.26 + progress * reach;

  float halfCone = 0.50 + 0.46 * uSpread;
  float sway = sin(uTime * (0.4 + depth * 0.5) + twinklePhase) * swayAmp * (0.018 + along * 0.032);
  float fan = lane * halfCone + sway;
  float across = along * fan;

  vec2 origin = vec2(uOriginX, 1.36);
  vec2 dir = normalize(vec2(sin(uAngleRad), -cos(uAngleRad)));
  vec2 perp = vec2(-dir.y, dir.x);

  vec2 p = dir * along + perp * across;
  vec2 uv = vec2(origin.x + p.x / aspect, origin.y + p.y);

  // Subtle hover deflection & sparkle
  vec2 diff = (uv - uMouse) * vec2(aspect, 1.0);
  float dMouse = length(diff);
  float hoverField = exp(-dMouse * dMouse / max(0.002, uHoverRadius * uHoverRadius)) * uHover;
  if (dMouse > 0.0001 && hoverField > 0.001) {
    vec2 push = normalize(diff) * hoverField * 0.022;
    uv += vec2(push.x / aspect, push.y);
  }

  // Soft click ripple
  float rippleBoost = 0.0;
  if (uRippleAge >= 0.0 && uRippleAge < 2.2) {
    vec2 rDiff = (uv - uRippleOrigin) * vec2(aspect, 1.0);
    float rDist = length(rDiff);
    float rRadius = uRippleAge * 0.58 * uRippleSpeed;
    float rBand = exp(-pow((rDist - rRadius) * 14.0, 2.0));
    float rFade = max(0.0, 1.0 - uRippleAge / 2.2);
    rippleBoost = rBand * rFade * uRippleStrength;
    if (rDist > 0.0001) {
      vec2 rPush = normalize(rDiff) * rippleBoost * 0.018;
      uv += vec2(rPush.x / aspect, rPush.y);
    }
  }

  float shaftLight = computeShafts(fan, uRayCount, uTime);
  float centerBoost = exp(-fan * fan / (0.12 * max(0.35, uSpread)));
  float illum = mix(0.14, 1.35, clamp(shaftLight + centerBoost * 0.65, 0.0, 1.35));

  float twinkle = 0.5 + 0.5 * sin(uTime * twinkleFreq + twinklePhase);
  float edgeFade = smoothstep(0.0, 0.1, progress) * smoothstep(1.0, 0.25, progress);
  float laneFade = smoothstep(1.0, 0.16, abs(lane));
  float bottomFade = smoothstep(0.0, 0.16, uv.y);

  float spark = (twinkle * 0.6 + hoverField * 1.15 + rippleBoost * 0.9) * uSparkle;
  vSpark = clamp(spark, 0.0, 1.5);
  vAlpha = edgeFade * laneFade * bottomFade * illum *
    (0.24 + 0.62 * depth) *
    (0.58 + 0.54 * twinkle + hoverField * 0.95 + rippleBoost * 0.85) *
    uIntro;

  float sizeCurve = pow(depth, 2.1);
  float baseSize = (1.1 + sizeCurve * 4.3) * uParticleSize * uDpr;
  gl_PointSize = baseSize * (1.0 + hoverField * 0.65 + rippleBoost * 0.45);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
`;

const PARTICLE_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3 uParticleColor;
uniform float uIntensity;
uniform float uLightMode;

varying float vAlpha;
varying float vSpark;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;

  float disc = smoothstep(0.5, 0.08, d);
  float hotCore = exp(-d * d * 22.0) * 0.7;
  float shape = clamp(disc + hotCore, 0.0, 1.0);

  float modeScale = mix(1.0, 0.72, uLightMode);
  float alpha = clamp(shape * vAlpha * uIntensity * modeScale, 0.0, 1.0);

  vec3 col = mix(uParticleColor, vec3(1.0), clamp(vSpark * 0.48 * (1.0 - uLightMode), 0.0, 0.72));
  gl_FragColor = vec4(col, alpha);
}
`;

export function ParticleRays({
  color = '#e4e4e7',
  particleColor = '#ffffff',
  intensity = 1.0,
  spread = 1.15,
  length = 1.18,
  originX = 0.5,
  angle = 0,
  rayCount = 12,
  particleCount = 11000,
  particleSize = 1.05,
  speed = 0.65,
  sparkle = 0.85,
  hoverRadius = 0.2,
  rippleStrength = 0.35,
  rippleSpeed = 0.9,
  intro = true,
  introDuration = 1.3,
  lightMode = false,
  className = '',
  style,
}: ParticleRaysProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const renderNowRef = useRef<(() => void) | null>(null);

  const settingsRef = useRef<LiveSettings>({
    color: parseHexToRgb(color),
    particleColor: parseHexToRgb(particleColor),
    intensity,
    spread,
    length,
    originX,
    angle,
    rayCount,
    particleSize,
    speed,
    sparkle,
    hoverRadius,
    rippleStrength,
    rippleSpeed,
    intro,
    introDuration,
    lightMode,
  });

  settingsRef.current = {
    color: parseHexToRgb(color),
    particleColor: parseHexToRgb(particleColor),
    intensity,
    spread,
    length,
    originX,
    angle,
    rayCount,
    particleSize,
    speed,
    sparkle,
    hoverRadius,
    rippleStrength,
    rippleSpeed,
    intro,
    introDuration,
    lightMode,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: Renderer | null = null;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let disposed = false;

    const pointerTarget = { x: 0.5, y: 0.5 };
    const pointerSmooth = { x: 0.5, y: 0.5 };
    let hoverTarget = 0;
    let hoverSmooth = 0;
    const rippleOrigin: [number, number] = [0.5, 0.5];
    let rippleAge = -1;

    const handlePointerMove = (e: PointerEvent) => {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (inside) {
        pointerTarget.x = (e.clientX - rect.left) / rect.width;
        pointerTarget.y = 1 - (e.clientY - rect.top) / rect.height;
        hoverTarget = 1;
      } else {
        hoverTarget = 0;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inside) return;
      rippleOrigin[0] = (e.clientX - rect.left) / rect.width;
      rippleOrigin[1] = 1 - (e.clientY - rect.top) / rect.height;
      rippleAge = 0;
    };

    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer = new Renderer({
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        dpr,
      });

      const gl = renderer.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.canvas.style.width = '100%';
      gl.canvas.style.height = '100%';
      gl.canvas.style.display = 'block';
      gl.canvas.style.pointerEvents = 'none';
      container.appendChild(gl.canvas);

      const scene = new Transform();
      const s0 = settingsRef.current;

      const rayProgram = new Program(gl, {
        vertex: RAY_VERTEX,
        fragment: RAY_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uResolution: { value: [1, 1] },
          uTime: { value: 0 },
          uIntro: { value: s0.intro ? 0 : 1 },
          uColor: { value: s0.color },
          uIntensity: { value: s0.intensity },
          uSpread: { value: s0.spread },
          uLength: { value: s0.length },
          uOriginX: { value: s0.originX },
          uAngleRad: { value: (s0.angle * Math.PI) / 180 },
          uRayCount: { value: s0.rayCount },
          uMouse: { value: [0.5, 0.5] },
          uHover: { value: 0 },
          uHoverRadius: { value: s0.hoverRadius },
          uRippleOrigin: { value: [0.5, 0.5] },
          uRippleAge: { value: -1 },
          uRippleStrength: { value: s0.rippleStrength },
          uRippleSpeed: { value: s0.rippleSpeed },
          uLightMode: { value: s0.lightMode ? 1 : 0 },
        },
      });

      const rayMesh = new Mesh(gl, {
        geometry: new Triangle(gl),
        program: rayProgram,
        frustumCulled: false,
      });
      rayMesh.setParent(scene);

      let particleProgram: Program | null = null;
      const clampedCount = Math.max(0, Math.floor(particleCount));
      if (clampedCount > 0) {
        const rand = mulberry32(4207);
        const positions = new Float32Array(clampedCount * 3);
        const rands = new Float32Array(clampedCount * 3);

        for (let i = 0; i < clampedCount; i += 1) {
          const i3 = i * 3;
          // 55% tight inner Gaussian core, 45% wider flanking ray lanes
          const lane =
            i < clampedCount * 0.55
              ? ((rand() + rand() + rand()) / 3.0) * 2.0 - 1.0
              : rand() + rand() - 1.0;
          const phase0 = rand();
          const depth = rand();
          positions[i3] = lane;
          positions[i3 + 1] = phase0;
          positions[i3 + 2] = depth;

          rands[i3] = rand() * Math.PI * 2;
          rands[i3 + 1] = 1.2 + rand() * 2.8;
          rands[i3 + 2] = (rand() * 2 - 1) * 0.45;
        }

        const particleGeometry = new Geometry(gl, {
          position: { size: 3, data: positions },
          aRand: { size: 3, data: rands },
        });

        particleProgram = new Program(gl, {
          vertex: PARTICLE_VERTEX,
          fragment: PARTICLE_FRAGMENT,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          uniforms: {
            uResolution: { value: [1, 1] },
            uDpr: { value: dpr },
            uTime: { value: 0 },
            uIntro: { value: s0.intro ? 0 : 1 },
            uParticleColor: { value: s0.particleColor },
            uIntensity: { value: s0.intensity },
            uSpread: { value: s0.spread },
            uLength: { value: s0.length },
            uOriginX: { value: s0.originX },
            uAngleRad: { value: (s0.angle * Math.PI) / 180 },
            uRayCount: { value: s0.rayCount },
            uParticleSize: { value: s0.particleSize },
            uSparkle: { value: s0.sparkle },
            uMouse: { value: [0.5, 0.5] },
            uHover: { value: 0 },
            uHoverRadius: { value: s0.hoverRadius },
            uRippleOrigin: { value: [0.5, 0.5] },
            uRippleAge: { value: -1 },
            uRippleStrength: { value: s0.rippleStrength },
            uRippleSpeed: { value: s0.rippleSpeed },
            uLightMode: { value: s0.lightMode ? 1 : 0 },
          },
        });

        const particleMesh = new Mesh(gl, {
          geometry: particleGeometry,
          program: particleProgram,
          mode: gl.POINTS,
          frustumCulled: false,
        });
        particleMesh.setParent(scene);
      }

      const syncSize = () => {
        if (!renderer || !container) return;
        const w = Math.max(1, Math.floor(container.clientWidth));
        const h = Math.max(1, Math.floor(container.clientHeight));
        renderer.setSize(w, h);
        const currentDpr = Math.min(window.devicePixelRatio || 1, 2);
        rayProgram.uniforms.uResolution.value = [w, h];
        if (particleProgram) {
          particleProgram.uniforms.uResolution.value = [w, h];
          particleProgram.uniforms.uDpr.value = currentDpr;
        }
        renderNowRef.current?.();
      };

      syncSize();
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(syncSize);
        resizeObserver.observe(container);
      }

      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerdown', handlePointerDown, { passive: true });

      let simTime = 0;
      let introElapsed = 0;
      let introEase = settingsRef.current.intro ? 0 : 1;
      let lastTs = performance.now();

      const syncAndRender = () => {
        if (disposed || !renderer) return;
        const s = settingsRef.current;
        const angleRad = (s.angle * Math.PI) / 180;
        const lightVal = s.lightMode ? 1 : 0;
        const blendDst = s.lightMode ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE;

        rayProgram.setBlendFunc(gl.SRC_ALPHA, blendDst, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        rayProgram.uniforms.uTime.value = simTime;
        rayProgram.uniforms.uIntro.value = introEase;
        rayProgram.uniforms.uColor.value = s.color;
        rayProgram.uniforms.uIntensity.value = s.intensity;
        rayProgram.uniforms.uSpread.value = s.spread;
        rayProgram.uniforms.uLength.value = s.length;
        rayProgram.uniforms.uOriginX.value = s.originX;
        rayProgram.uniforms.uAngleRad.value = angleRad;
        rayProgram.uniforms.uRayCount.value = s.rayCount;
        rayProgram.uniforms.uMouse.value = [pointerSmooth.x, pointerSmooth.y];
        rayProgram.uniforms.uHover.value = hoverSmooth;
        rayProgram.uniforms.uHoverRadius.value = s.hoverRadius;
        rayProgram.uniforms.uRippleOrigin.value = [rippleOrigin[0], rippleOrigin[1]];
        rayProgram.uniforms.uRippleAge.value = rippleAge;
        rayProgram.uniforms.uRippleStrength.value = s.rippleStrength;
        rayProgram.uniforms.uRippleSpeed.value = s.rippleSpeed;
        rayProgram.uniforms.uLightMode.value = lightVal;

        if (particleProgram) {
          particleProgram.setBlendFunc(gl.SRC_ALPHA, blendDst, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          particleProgram.uniforms.uTime.value = simTime;
          particleProgram.uniforms.uIntro.value = introEase;
          particleProgram.uniforms.uParticleColor.value = s.particleColor;
          particleProgram.uniforms.uIntensity.value = s.intensity;
          particleProgram.uniforms.uSpread.value = s.spread;
          particleProgram.uniforms.uLength.value = s.length;
          particleProgram.uniforms.uOriginX.value = s.originX;
          particleProgram.uniforms.uAngleRad.value = angleRad;
          particleProgram.uniforms.uRayCount.value = s.rayCount;
          particleProgram.uniforms.uParticleSize.value = s.particleSize;
          particleProgram.uniforms.uSparkle.value = s.sparkle;
          particleProgram.uniforms.uMouse.value = [pointerSmooth.x, pointerSmooth.y];
          particleProgram.uniforms.uHover.value = hoverSmooth;
          particleProgram.uniforms.uHoverRadius.value = s.hoverRadius;
          particleProgram.uniforms.uRippleOrigin.value = [rippleOrigin[0], rippleOrigin[1]];
          particleProgram.uniforms.uRippleAge.value = rippleAge;
          particleProgram.uniforms.uRippleStrength.value = s.rippleStrength;
          particleProgram.uniforms.uRippleSpeed.value = s.rippleSpeed;
          particleProgram.uniforms.uLightMode.value = lightVal;
        }

        renderer.render({ scene });
      };

      renderNowRef.current = syncAndRender;
      syncAndRender();

      const tick = (now: number) => {
        if (disposed || !renderer) return;
        const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;

        const s = settingsRef.current;
        const isIdle =
          s.speed === 0 &&
          (!s.intro || introElapsed >= Math.max(0.1, s.introDuration)) &&
          hoverSmooth < 0.001 &&
          hoverTarget === 0 &&
          rippleAge < 0;

        if (!isIdle) {
          simTime += dt * s.speed;

          if (s.intro) {
            introElapsed += dt;
          }
          const introLinear = s.intro
            ? Math.min(1, introElapsed / Math.max(0.1, s.introDuration))
            : 1;
          introEase = 1 - Math.pow(1 - introLinear, 3);

          const lerpFactor = 1 - Math.exp(-dt * 7);
          pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * lerpFactor;
          pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * lerpFactor;
          hoverSmooth += (hoverTarget - hoverSmooth) * (1 - Math.exp(-dt * 5));

          if (rippleAge >= 0) {
            rippleAge += dt;
            if (rippleAge > 2.2) rippleAge = -1;
          }

          syncAndRender();
        }
        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    } catch {
      // Fail gracefully in environments without WebGL support
    }

    return () => {
      disposed = true;
      renderNowRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      if (renderer) {
        const gl = renderer.gl;
        if (gl.canvas.parentElement === container) {
          container.removeChild(gl.canvas);
        }
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }, [particleCount]);

  useIsomorphicLayoutEffect(() => {
    renderNowRef.current?.();
  }, [color, particleColor, intensity, lightMode]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={className}
      style={{
        position: 'relative',
        overflow: 'hidden',
        pointerEvents: 'none',
        ...style,
      }}
    />
  );
}

export default ParticleRays;
