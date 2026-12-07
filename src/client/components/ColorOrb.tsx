import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cssOf, hexOf } from '../../shared/puzzle';
import type { RGB } from '../../shared/puzzle';

type ColorOrbProps = {
  rgb: RGB;
  /** Pixel size of the square canvas (default 96). */
  size?: number;
  /** Win state: faster spin + one confetti burst + gentle pulse. */
  celebrate?: boolean;
  label?: string;
};

const CONFETTI_COLORS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff924c];

/** Cheap probe: can this browser create a WebGL context at all? */
const probeWebgl = (): boolean => {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

type Burst = {
  points: THREE.Points;
  velocities: THREE.Vector3[];
  life: number;
  maxLife: number;
};

/**
 * A glossy 3D color orb (Three.js sphere with studio lighting) that follows
 * the current RGB guess live. Falls back to a flat 2D swatch with a CSS
 * gloss highlight when WebGL is unavailable — never crashes.
 *
 * Everything Three.js lives inside one useEffect so server-side / test
 * renders never touch WebGL. Game logic is untouched; this is pure display.
 */
export const ColorOrb = ({ rgb, size = 96, celebrate = false, label }: ColorOrbProps) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rgbRef = useRef<RGB>(rgb);
  const celebrateRef = useRef<boolean>(celebrate);
  // Fallback is decided up-front by the probe (no setState inside effects);
  // the try/catch in the effect below is only a belt-and-braces for exotic
  // renderer failures after a passing probe.
  const [webglFailed, setWebglFailed] = useState(() => !probeWebgl());

  // Latest props for the animation loop (avoids re-creating the scene).
  useEffect(() => {
    rgbRef.current = rgb;
  }, [rgb]);
  useEffect(() => {
    celebrateRef.current = celebrate;
  }, [celebrate]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || webglFailed) return;
    let cancelled = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) setWebglFailed(true);
      });
      return;
    }
    // A renderer that exists but has no working context is equally unusable.
    if (!renderer.getContext()) {
      renderer.dispose();
      queueMicrotask(() => {
        if (!cancelled) setWebglFailed(true);
      });
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
    camera.position.set(0, 0.4, 3.4);
    camera.lookAt(0, 0, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    // Studio environment: soft reflections make the sphere read as glossy.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmrem.dispose();

    // Extra lights so the orb stays readable even where env light is flat.
    const ambient = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(2, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 0.9);
    rim.position.set(-3, 1, -2.5);
    scene.add(rim);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 48),
      new THREE.MeshPhysicalMaterial({
        roughness: 0.12,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.9,
      })
    );
    sphere.rotation.x = 0.12;
    scene.add(sphere);

    const targetColor = new THREE.Color();
    const bursts: Burst[] = [];

    const spawnBurst = () => {
      const count = 140;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const velocities: THREE.Vector3[] = [];
      for (let i = 0; i < count; i++) {
        const dir = new THREE.Vector3(
          Math.random() * 2 - 1,
          Math.random() * 2 - 1,
          Math.random() * 2 - 1
        ).normalize();
        positions[i * 3] = dir.x * 1.05;
        positions[i * 3 + 1] = dir.y * 1.05;
        positions[i * 3 + 2] = dir.z * 1.05;
        const c = new THREE.Color(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        velocities.push(dir.multiplyScalar(1.6 + Math.random() * 1.8));
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.09,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
      const points = new THREE.Points(geo, mat);
      scene.add(points);
      bursts.push({ points, velocities, life: 1.8, maxLife: 1.8 });
    };

    let prevCelebrate = celebrateRef.current;
    if (prevCelebrate) spawnBurst();

    const clock = new THREE.Clock();
    let raf = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // Smooth color follow: the orb eases toward the slider color.
      const { r, g, b } = rgbRef.current;
      targetColor.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      const mat = sphere.material as THREE.MeshPhysicalMaterial;
      mat.color.lerp(targetColor, 0.18);

      const celebrating = celebrateRef.current;
      sphere.rotation.y += dt * (celebrating ? 1.6 : 0.35);
      sphere.scale.setScalar(celebrating ? 1 + 0.04 * Math.sin(t * 5) : 1);

      if (celebrating !== prevCelebrate) {
        prevCelebrate = celebrating;
        if (celebrating) spawnBurst();
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const burst = bursts[i];
        if (!burst) continue;
        burst.life -= dt;
        const pos = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let j = 0; j < burst.velocities.length; j++) {
          const v = burst.velocities[j];
          if (!v) continue;
          v.y -= 3.2 * dt;
          pos.setXYZ(j, pos.getX(j) + v.x * dt, pos.getY(j) + v.y * dt, pos.getZ(j) + v.z * dt);
        }
        pos.needsUpdate = true;
        const pmat = burst.points.material as THREE.PointsMaterial;
        pmat.opacity = Math.max(0, burst.life / burst.maxLife);
        if (burst.life <= 0) {
          scene.remove(burst.points);
          burst.points.geometry.dispose();
          (burst.points.material as THREE.Material).dispose();
          bursts.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelled = true;
      disposed = true;
      cancelAnimationFrame(raf);
      for (const burst of bursts) {
        scene.remove(burst.points);
        burst.points.geometry.dispose();
        (burst.points.material as THREE.Material).dispose();
      }
      sphere.geometry.dispose();
      (sphere.material as THREE.Material).dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
    // Re-create the scene only when the canvas size changes. Color and
    // celebrate flow in through refs so slider drags stay at 60fps.
  }, [size, webglFailed]);

  if (webglFailed) {
    // 2D fallback: flat swatch with a CSS gloss highlight, same footprint.
    return (
      <div
        className="rounded-full border border-black/10 shrink-0 shadow-inner"
        style={{
          width: size,
          height: size,
          background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.55), rgba(255,255,255,0) 45%), ${cssOf(rgb)}`,
        }}
        role="img"
        aria-label={label ?? `Color preview ${hexOf(rgb)}`}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className="shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `Color preview ${hexOf(rgb)}`}
    />
  );
};
