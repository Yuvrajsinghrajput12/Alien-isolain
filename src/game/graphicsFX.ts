import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export type ColorGradePreset = 'cinematic' | 'vivid' | 'horror';

export interface RealismToggles {
  proceduralNoise: boolean;
  normalMaps: boolean;
  roughness: boolean;
  ambientOcclusion: boolean;
  hdriSky: boolean;
  softShadows: boolean;
  planarReflection: boolean;
  particles: boolean;
  subsurfaceScattering: boolean;
  volumetricLight: boolean;
  motionBlur: boolean;
  colorGrade: boolean;
}

export const DEFAULT_REALISM_TOGGLES: RealismToggles = {
  proceduralNoise: true,
  normalMaps: true,
  roughness: true,
  ambientOcclusion: true,
  hdriSky: true,
  softShadows: true,
  planarReflection: true,
  particles: true,
  subsurfaceScattering: true,
  volumetricLight: true,
  motionBlur: true,
  colorGrade: true,
};

export const REALISM_TOGGLE_META: Array<{
  key: keyof RealismToggles;
  num: number;
  label: string;
  group: 'Surface' | 'Light' | 'Camera';
}> = [
  { key: 'proceduralNoise', num: 1, label: 'Procedural Noise', group: 'Surface' },
  { key: 'normalMaps', num: 2, label: 'Normal Maps', group: 'Surface' },
  { key: 'roughness', num: 3, label: 'Roughness & Wear', group: 'Surface' },
  { key: 'ambientOcclusion', num: 4, label: 'Ambient Occlusion', group: 'Surface' },
  { key: 'hdriSky', num: 5, label: 'HDRI Sky', group: 'Light' },
  { key: 'softShadows', num: 6, label: 'Soft Shadows', group: 'Light' },
  { key: 'planarReflection', num: 7, label: 'Planar Reflection', group: 'Light' },
  { key: 'particles', num: 8, label: 'Particles', group: 'Light' },
  { key: 'subsurfaceScattering', num: 9, label: 'Subsurface Scatter', group: 'Light' },
  { key: 'volumetricLight', num: 10, label: 'Volumetric Light', group: 'Camera' },
  { key: 'motionBlur', num: 11, label: 'Motion Blur', group: 'Camera' },
  { key: 'colorGrade', num: 12, label: 'Color Grade & Grain', group: 'Camera' },
];

interface GradeParams {
  exposure: number;
  contrast: number;
  saturation: number;
  lift: [number, number, number];
  gamma: [number, number, number];
  gain: [number, number, number];
  vignette: number;
  fogColor: number;
  fogDensity: number;
}

export const COLOR_GRADE_PRESETS: Record<ColorGradePreset, GradeParams> = {
  cinematic: {
    exposure: 1.04,
    contrast: 1.12,
    saturation: 1.14,
    lift: [-0.015, 0.0, 0.02], // cool forest shadows
    gamma: [1.0, 1.0, 0.98],
    gain: [1.08, 1.03, 0.94], // warm golden sunlit highlights
    vignette: 0.28,
    fogColor: 0xb9d0be,
    fogDensity: 0.0056,
  },
  vivid: {
    exposure: 1.1,
    contrast: 1.18,
    saturation: 1.32,
    lift: [0.0, 0.0, 0.01],
    gamma: [1.02, 1.03, 1.0],
    gain: [1.06, 1.05, 1.0],
    vignette: 0.16,
    fogColor: 0xc2dced,
    fogDensity: 0.0046,
  },
  horror: {
    exposure: 0.88,
    contrast: 1.24,
    saturation: 0.72,
    lift: [-0.03, -0.01, 0.025],
    gamma: [0.94, 0.97, 0.94],
    gain: [1.05, 0.96, 0.88],
    vignette: 0.48,
    fogColor: 0x77877d,
    fogDensity: 0.0085,
  },
};

/**
 * Generates a real high-dynamic-range (FloatType) Equirectangular HDRI sky dome texture
 * featuring a sunlit Rayleigh azure sky, golden horizon scatter, forest ground bounce,
 * and a high-energy HDR solar disc (intensity 14.0) for crisp PBR reflections on cars & guns.
 */
export function createProceduralHDRI(renderer: THREE.WebGLRenderer): THREE.Texture {
  const width = 256;
  const height = 128;
  const data = new Float32Array(width * height * 4);

  // Direction pointing toward the sun disc (matching sunLight position ratio)
  const sunDir = new THREE.Vector3(55, 88, -120).normalize();
  const dir = new THREE.Vector3();

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1); // 0 = bottom (nadir), 1 = top (zenith)
    const theta = (1 - v) * Math.PI; // polar angle from +Y
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const phi = u * Math.PI * 2;
      dir.set(sinT * Math.cos(phi), cosT, sinT * Math.sin(phi));

      let r = 0;
      let g = 0;
      let b = 0;

      if (cosT >= 0) {
        // Sky hemisphere: deep azure zenith -> crisp sky blue -> warm golden horizon
        const h = Math.pow(1 - cosT, 2.2);
        const skyR = THREE.MathUtils.lerp(0.24, 1.35, h);
        const skyG = THREE.MathUtils.lerp(0.56, 1.25, h);
        const skyB = THREE.MathUtils.lerp(1.25, 1.05, h);
        r = skyR;
        g = skyG;
        b = skyB;

        // Soft cloud wispy bands in HDR sky
        const cloud =
          Math.sin(phi * 5 + Math.cos(theta * 8) * 1.4) *
          Math.sin(theta * 14 + phi * 2);
        if (cloud > 0.28 && cosT > 0.12 && cosT < 0.86) {
          const cf = (cloud - 0.28) * 0.6;
          r += cf * 1.1;
          g += cf * 1.08;
          b += cf * 1.02;
        }

        // High-energy HDR solar disc + corona for crisp metallic specular streaks
        const sunDot = Math.max(0, dir.dot(sunDir));
        const corona = Math.pow(sunDot, 24) * 2.2;
        const disc = Math.pow(sunDot, 360) * 14.0;
        r += (corona + disc) * 1.05;
        g += (corona + disc) * 0.94;
        b += (corona + disc) * 0.72;
      } else {
        // Ground bounce hemisphere: mossy forest floor bounce so metal undersides look natural
        const gDepth = Math.min(1, -cosT * 2.2);
        r = THREE.MathUtils.lerp(0.65, 0.16, gDepth);
        g = THREE.MathUtils.lerp(0.68, 0.26, gDepth);
        b = THREE.MathUtils.lerp(0.52, 0.12, gDepth);
      }

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const hdrTex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  hdrTex.mapping = THREE.EquirectangularReflectionMapping;
  hdrTex.magFilter = THREE.LinearFilter;
  hdrTex.minFilter = THREE.LinearFilter;
  hdrTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envMap = pmrem.fromEquirectangular(hdrTex).texture;
  hdrTex.dispose();
  pmrem.dispose();
  return envMap;
}

const MotionBlurAndAOShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVelocity: { value: new THREE.Vector2(0, 0) }, // camera pan / strafe screen velocity
    uRadialSpeed: { value: 0 }, // forward car / sprint radial motion blur
    uMotionEnabled: { value: 1.0 },
    uAOEnabled: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform vec2 uVelocity;
    uniform float uRadialSpeed;
    uniform float uMotionEnabled;
    uniform float uAOEnabled;
    varying vec2 vUv;

    void main() {
      vec3 baseCol = texture2D(tDiffuse, vUv).rgb;

      // Subtle blurred luminance cavity Ambient Occlusion (keeps contact creases gently shaded)
      if (uAOEnabled > 0.5) {
        vec2 px = vec2(2.2) / max(vec2(1.0), uResolution);
        float cL = dot(baseCol, vec3(0.299, 0.587, 0.114));
        float n1 = dot(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
        float n2 = dot(texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
        float n3 = dot(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
        float n4 = dot(texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb, vec3(0.299, 0.587, 0.114));
        float avgN = (n1 + n2 + n3 + n4) * 0.25;
        float cavity = clamp((avgN - cL) * 1.45, 0.0, 0.22);
        baseCol *= (1.0 - cavity);
      }

      // Per-pixel velocity + radial speed motion blur (keeps center hero sharp, 0 blur when still!)
      if (uMotionEnabled > 0.5) {
        vec2 toEdge = vUv - vec2(0.5, 0.5);
        float edgeMask = smoothstep(0.14, 0.55, length(toEdge));
        vec2 blurVec = (uVelocity * 0.45 + toEdge * uRadialSpeed) * edgeMask;
        float mag = length(blurVec);
        if (mag > 0.0008) {
          blurVec = blurVec * min(mag, 0.022) / mag;
          vec3 acc = baseCol;
          acc += texture2D(tDiffuse, clamp(vUv + blurVec * 0.25, 0.001, 0.999)).rgb;
          acc += texture2D(tDiffuse, clamp(vUv - blurVec * 0.25, 0.001, 0.999)).rgb;
          acc += texture2D(tDiffuse, clamp(vUv + blurVec * 0.55, 0.001, 0.999)).rgb;
          acc += texture2D(tDiffuse, clamp(vUv - blurVec * 0.55, 0.001, 0.999)).rgb;
          baseCol = acc * 0.2;
        }
      }

      gl_FragColor = vec4(baseCol, 1.0);
    }
  `,
};

const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.04 },
    uContrast: { value: 1.12 },
    uSaturation: { value: 1.14 },
    uLift: { value: new THREE.Vector3(-0.015, 0.0, 0.02) },
    uGamma: { value: new THREE.Vector3(1.0, 1.0, 0.98) },
    uGain: { value: new THREE.Vector3(1.08, 1.03, 0.94) },
    uVignette: { value: 0.28 },
    uTime: { value: 0 },
    uGrain: { value: 0.022 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;
    uniform float uVignette;
    uniform float uTime;
    uniform float uGrain;
    varying vec2 vUv;

    float randGrain(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 3.17) * 43758.5453);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = max(vec3(0.0), texel.rgb * uExposure);

      // Lift / Gamma / Gain filmic color grading
      col = max(vec3(0.0), col * uGain + uLift * (1.0 - col));
      col = pow(col, 1.0 / max(vec3(0.05), uGamma));

      // Gentle filmic contrast curve preserving dark & bright detail
      col = (col - 0.5) * uContrast + 0.5;

      // Saturation adjustment (Rec.709 luminance)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Soft cinematic lens vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered) * 2.2;
      float vig = clamp(1.0 - dist * uVignette, 0.35, 1.0);
      col *= vig;

      // Very light animated film grain
      col += (randGrain(vUv * 512.0) - 0.5) * uGrain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

export interface PostProcessingRig {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  motionAOPass: ShaderPass;
  gradePass: ShaderPass;
  setPreset: (preset: ColorGradePreset) => void;
  setMotionAndAO: (vx: number, vy: number, radialSpeed: number, time: number, motionOn: boolean, aoOn: boolean, gradeOn: boolean) => void;
  setSize: (width: number, height: number, pixelRatio: number) => void;
  dispose: () => void;
}

export function createPostProcessingPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  preset: ColorGradePreset,
): PostProcessingRig {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(128, Math.floor(width * 0.5)), Math.max(128, Math.floor(height * 0.5))),
    0.26, // subtle cinematic glow (headlights, nitro flames, castle beacons, boss runes)
    0.35,
    0.9,
  );
  composer.addPass(bloomPass);

  const motionAOPass = new ShaderPass(MotionBlurAndAOShader);
  motionAOPass.uniforms.uResolution.value.set(width, height);
  composer.addPass(motionAOPass);

  const gradePass = new ShaderPass(ColorGradingShader);
  composer.addPass(gradePass);

  composer.addPass(new OutputPass());

  const setPreset = (p: ColorGradePreset) => {
    const g = COLOR_GRADE_PRESETS[p];
    gradePass.uniforms.uExposure.value = g.exposure;
    gradePass.uniforms.uContrast.value = g.contrast;
    gradePass.uniforms.uSaturation.value = g.saturation;
    gradePass.uniforms.uLift.value.set(...g.lift);
    gradePass.uniforms.uGamma.value.set(...g.gamma);
    gradePass.uniforms.uGain.value.set(...g.gain);
    gradePass.uniforms.uVignette.value = g.vignette;
  };
  setPreset(preset);

  const setMotionAndAO = (
    vx: number,
    vy: number,
    radialSpeed: number,
    time: number,
    motionOn: boolean,
    aoOn: boolean,
    gradeOn: boolean,
  ) => {
    motionAOPass.uniforms.uVelocity.value.set(vx, vy);
    motionAOPass.uniforms.uRadialSpeed.value = radialSpeed;
    motionAOPass.uniforms.uMotionEnabled.value = motionOn ? 1.0 : 0.0;
    motionAOPass.uniforms.uAOEnabled.value = aoOn ? 1.0 : 0.0;
    gradePass.uniforms.uTime.value = time;
    gradePass.enabled = gradeOn;
  };

  const setSize = (w: number, h: number, pr: number) => {
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    motionAOPass.uniforms.uResolution.value.set(w, h);
    bloomPass.resolution.set(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5)));
  };

  return {
    composer,
    bloomPass,
    motionAOPass,
    gradePass,
    setPreset,
    setMotionAndAO,
    setSize,
    dispose: () => {
      composer.dispose();
    },
  };
}

/**
 * Volumetric Fog & Animated Sun God-Rays:
 * Layered ground-hugging volumetric mist shaders + drifting sunlit light shafts descending from the sky.
 */
export class VolumetricFogSystem {
  public group = new THREE.Group();
  private rayUniforms: { uTime: { value: number }; uColor: { value: THREE.Color }; uOpacity: { value: number } };
  private mistPlanes: Array<{ mesh: THREE.Mesh; offsetX: number; offsetZ: number; speed: number }> = [];

  constructor() {
    this.rayUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xfff0c4) },
      uOpacity: { value: 0.14 },
    };

    const rayMat = new THREE.ShaderMaterial({
      uniforms: this.rayUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          // Soft vertical fade (top & bottom) + radial fresnel softening
          float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
          float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.6);
          float streak = 0.65 + 0.35 * sin(vUv.x * 18.0 + uTime * 0.45 + vUv.y * 3.0);
          float alpha = vertFade * fresnel * streak * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    // 7 angled sunlit volumetric god-ray shafts distributed around the player view
    const rayGeo = new THREE.CylinderGeometry(1.6, 8.5, 48, 12, 1, true);
    const offsets = [
      [-18, -28],
      [14, -36],
      [-34, -8],
      [32, -16],
      [-10, 22],
      [24, 24],
      [0, -14],
    ];
    for (const [ox, oz] of offsets) {
      const mesh = new THREE.Mesh(rayGeo, rayMat);
      mesh.position.set(ox, 20, oz);
      mesh.rotation.z = -0.34;
      mesh.rotation.x = 0.22;
      this.group.add(mesh);
    }

    // Layered drifting low-altitude volumetric ground fog sheets
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 256;
    mistCanvas.height = 256;
    const mCtx = mistCanvas.getContext('2d')!;
    const grad = mCtx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(224, 236, 228, 0.42)');
    grad.addColorStop(0.55, 'rgba(205, 224, 212, 0.16)');
    grad.addColorStop(1, 'rgba(205, 224, 212, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, 256, 256);
    const mistTex = new THREE.CanvasTexture(mistCanvas);

    const mistGeo = new THREE.PlaneGeometry(46, 46);
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });

    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(mistGeo, mistMat);
      const angle = (i / 10) * Math.PI * 2;
      const dist = 16 + (i % 3) * 18;
      const ox = Math.cos(angle) * dist;
      const oz = Math.sin(angle) * dist;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(ox, 0.8 + (i % 3) * 0.9, oz);
      this.group.add(mesh);
      this.mistPlanes.push({ mesh, offsetX: ox, offsetZ: oz, speed: 0.35 + (i % 4) * 0.15 });
    }
  }

  public setPreset(preset: ColorGradePreset): void {
    if (preset === 'horror') {
      this.rayUniforms.uColor.value.setHex(0xb8c8c0);
      this.rayUniforms.uOpacity.value = 0.08;
    } else if (preset === 'vivid') {
      this.rayUniforms.uColor.value.setHex(0xfff4d4);
      this.rayUniforms.uOpacity.value = 0.16;
    } else {
      this.rayUniforms.uColor.value.setHex(0xffebc0);
      this.rayUniforms.uOpacity.value = 0.13;
    }
  }

  public update(elapsed: number, centerX: number, centerZ: number): void {
    this.rayUniforms.uTime.value = elapsed;
    this.group.position.set(centerX, 0, centerZ);
    for (const mp of this.mistPlanes) {
      mp.mesh.position.x = mp.offsetX + Math.sin(elapsed * 0.18 * mp.speed) * 6;
      mp.mesh.position.z = mp.offsetZ + Math.cos(elapsed * 0.15 * mp.speed) * 6;
    }
  }
}

/**
 * Real-Time Planar Reflections:
 * Rain-slicked wet mirror puddles using Three.js Reflector placed seamlessly near the closest
 * highway intersection & safe zone plaza so cars, sky, trees, and castles reflect cleanly in real time!
 */
export class PlanarReflectionPool {
  public group = new THREE.Group();
  private reflector: Reflector | null = null;
  private rippleMesh: THREE.Mesh;

  constructor(isSoftwareGl: boolean, quality: 'high' | 'balanced' | 'lite') {
    const poolGeo = new THREE.CircleGeometry(10.5, 28);

    if (!isSoftwareGl && quality !== 'lite') {
      this.reflector = new Reflector(poolGeo, {
        clipBias: 0.004,
        textureWidth: quality === 'high' ? 512 : 256,
        textureHeight: quality === 'high' ? 512 : 256,
        color: 0x7b92a6,
      });
      this.reflector.rotation.x = -Math.PI / 2;
      this.reflector.position.y = 0.068;
      this.group.add(this.reflector);
    }

    // Translucent dark puddle rim / wet sheen ring so pool blends naturally into asphalt & ground
    const edgeCanvas = document.createElement('canvas');
    edgeCanvas.width = 256;
    edgeCanvas.height = 256;
    const ctx = edgeCanvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 126);
    grad.addColorStop(0, 'rgba(20, 32, 42, 0.18)');
    grad.addColorStop(0.75, 'rgba(20, 30, 38, 0.34)');
    grad.addColorStop(1, 'rgba(20, 30, 38, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const edgeTex = new THREE.CanvasTexture(edgeCanvas);
    edgeTex.colorSpace = THREE.SRGBColorSpace;

    this.rippleMesh = new THREE.Mesh(
      new THREE.CircleGeometry(11.6, 28),
      new THREE.MeshBasicMaterial({
        map: edgeTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.rippleMesh.rotation.x = -Math.PI / 2;
    this.rippleMesh.position.y = 0.072;
    this.group.add(this.rippleMesh);

    // Position initially near spawn safe zone road intersection!
    this.group.position.set(16, 0, -14);
  }

  public setEnabled(enabled: boolean): void {
    this.group.visible = enabled;
  }

  public snapNearPlayer(px: number, pz: number, roadGridSpacing: number): void {
    // Snap smoothly to nearest road-side mirror pool so planar reflection is ALWAYS discoverable
    // while driving infinitely!
    const ix = Math.round(px / roadGridSpacing) * roadGridSpacing;
    const iz = Math.round(pz / roadGridSpacing) * roadGridSpacing;
    const targetX = ix + 15;
    const targetZ = iz - 15;
    if (this.group.position.x !== targetX || this.group.position.z !== targetZ) {
      this.group.position.set(targetX, 0, targetZ);
    }
  }

  public dispose(): void {
    if (this.reflector) {
      this.reflector.dispose();
    }
  }
}

/**
 * Multi-Layer World Particle System:
 * 1) Golden sunlit pollen motes
 * 2) Fluttering autumn/forest leaves
 * 3) Drifting ground mist motes
 * 4) Dynamic car tire dust & nitro sparks
 */
export class WorldParticleSystem {
  public group = new THREE.Group();
  private pollenPos: Float32Array;
  private pollenGeo: THREE.BufferGeometry;
  private leafPos: Float32Array;
  private leafGeo: THREE.BufferGeometry;
  private dustPos: Float32Array;
  private dustVel: Float32Array;
  private dustLife: Float32Array;
  private dustGeo: THREE.BufferGeometry;
  private dustCursor = 0;

  constructor() {
    // Layer 1: Golden sunlit pollen
    const pCount = 260;
    this.pollenPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.pollenPos[i * 3] = (Math.random() - 0.5) * 95;
      this.pollenPos[i * 3 + 1] = 0.8 + Math.random() * 14;
      this.pollenPos[i * 3 + 2] = (Math.random() - 0.5) * 95;
    }
    this.pollenGeo = new THREE.BufferGeometry();
    this.pollenGeo.setAttribute('position', new THREE.BufferAttribute(this.pollenPos, 3));
    const pollenMat = new THREE.PointsMaterial({
      color: 0xfff0b8,
      size: 0.17,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.group.add(new THREE.Points(this.pollenGeo, pollenMat));

    // Layer 2: Drifting olive/amber falling forest leaves
    const lCount = 120;
    this.leafPos = new Float32Array(lCount * 3);
    for (let i = 0; i < lCount; i++) {
      this.leafPos[i * 3] = (Math.random() - 0.5) * 85;
      this.leafPos[i * 3 + 1] = 1 + Math.random() * 18;
      this.leafPos[i * 3 + 2] = (Math.random() - 0.5) * 85;
    }
    this.leafGeo = new THREE.BufferGeometry();
    this.leafGeo.setAttribute('position', new THREE.BufferAttribute(this.leafPos, 3));
    const leafMat = new THREE.PointsMaterial({
      color: 0xb99142,
      size: 0.28,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.group.add(new THREE.Points(this.leafGeo, leafMat));

    // Layer 3: Dynamic world-space car tire dust / nitro sparks pool
    const dCount = 160;
    this.dustPos = new Float32Array(dCount * 3);
    this.dustVel = new Float32Array(dCount * 3);
    this.dustLife = new Float32Array(dCount);
    for (let i = 0; i < dCount; i++) {
      this.dustPos[i * 3 + 1] = -99; // hidden below ground until emitted
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xd9cbb0,
      size: 0.62,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const dustPts = new THREE.Points(this.dustGeo, dustMat);
    dustPts.frustumCulled = false;
    this.dustPoints = dustPts;
  }

  public dustPoints: THREE.Points;

  public emitDust(x: number, y: number, z: number, count = 2): void {
    const total = this.dustLife.length;
    for (let i = 0; i < count; i++) {
      const idx = this.dustCursor;
      this.dustCursor = (this.dustCursor + 1) % total;
      this.dustPos[idx * 3] = x + (Math.random() - 0.5) * 0.9;
      this.dustPos[idx * 3 + 1] = y + Math.random() * 0.25;
      this.dustPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.9;
      this.dustVel[idx * 3] = (Math.random() - 0.5) * 2.2;
      this.dustVel[idx * 3 + 1] = 0.8 + Math.random() * 1.4;
      this.dustVel[idx * 3 + 2] = (Math.random() - 0.5) * 2.2;
      this.dustLife[idx] = 0.8 + Math.random() * 0.45;
    }
  }

  public setVisible(v: boolean): void {
    this.group.visible = v;
    this.dustPoints.visible = v;
  }

  public update(dt: number, elapsed: number, centerX: number, centerZ: number): void {
    this.group.position.set(centerX, 0, centerZ);

    for (let i = 0; i < this.pollenPos.length; i += 3) {
      this.pollenPos[i + 1] -= dt * 0.24;
      this.pollenPos[i] += Math.sin(elapsed * 0.9 + i) * dt * 0.36;
      if (this.pollenPos[i + 1] < 0.4) this.pollenPos[i + 1] = 15 + Math.random() * 2;
    }
    this.pollenGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < this.leafPos.length; i += 3) {
      this.leafPos[i + 1] -= dt * (0.95 + (i % 5) * 0.14);
      this.leafPos[i] += Math.cos(elapsed * 1.6 + i) * dt * 1.15;
      this.leafPos[i + 2] += Math.sin(elapsed * 1.3 + i) * dt * 0.85;
      if (this.leafPos[i + 1] < 0.2) this.leafPos[i + 1] = 18 + Math.random() * 4;
    }
    this.leafGeo.attributes.position.needsUpdate = true;

    let dustDirty = false;
    for (let i = 0; i < this.dustLife.length; i++) {
      if (this.dustLife[i] <= 0) continue;
      dustDirty = true;
      this.dustLife[i] -= dt;
      if (this.dustLife[i] <= 0) {
        this.dustPos[i * 3 + 1] = -99;
      } else {
        this.dustPos[i * 3] += this.dustVel[i * 3] * dt;
        this.dustPos[i * 3 + 1] += this.dustVel[i * 3 + 1] * dt;
        this.dustPos[i * 3 + 2] += this.dustVel[i * 3 + 2] * dt;
      }
    }
    if (dustDirty) {
      this.dustGeo.attributes.position.needsUpdate = true;
    }
  }
}
