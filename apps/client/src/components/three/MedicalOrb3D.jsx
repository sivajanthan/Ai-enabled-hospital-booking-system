import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Activity, ShieldCheck, Sparkles } from 'lucide-react';

/**
 * Interactive 3D Clinical Glass Medical Core built with Three.js.
 * - Adapts smoothly via ResizeObserver
 * - Caps DPR to [1, 2] for 60fps mobile & retina performance
 * - Reacts to pointer movement with smooth damping
 * - Gracefully degrades to a crisp animated 2D clinical card if WebGL is unavailable
 */
export default function MedicalOrb3D() {
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const width = container.clientWidth || 380;
    const height = container.clientHeight || 360;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 5.4);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0x14b8a6, 2.4);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x38bdf8, 3.2, 16);
    rimLight.position.set(-4, -2, 3);
    scene.add(rimLight);

    // Root interactive group
    const root = new THREE.Group();
    scene.add(root);

    // 1. Translucent faceted crystal core
    const coreGeo = new THREE.IcosahedronGeometry(1.18, 2);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      emissive: 0x0f766e,
      emissiveIntensity: 0.22,
      roughness: 0.15,
      metalness: 0.08,
      transmission: 0.55,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // 2. Wireframe geodesic clinical shield
    const wireGeo = new THREE.IcosahedronGeometry(1.42, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    root.add(wireMesh);

    // 3. Medical 3D Plus Emblem floating at the center
    const plusGroup = new THREE.Group();
    const plusMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x99f6e4,
      emissiveIntensity: 0.5,
      roughness: 0.2,
      metalness: 0.2,
    });
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.24), plusMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.24), plusMat);
    plusGroup.add(barV, barH);
    root.add(plusGroup);

    // 4. Dual orbital rings (Care + AI Governance)
    const ringGeo1 = new THREE.TorusGeometry(1.92, 0.025, 16, 96);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: 0x0d9488,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.72,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.set(Math.PI / 2.6, 0.3, 0);
    root.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.24, 0.018, 16, 96);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.55,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.set(-Math.PI / 3.1, -0.5, 0.4);
    root.add(ring2);

    // 5. Floating bio-particles
    const particleCount = 65;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 2.0 + Math.random() * 1.45;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x0d9488,
      size: 0.065,
      transparent: true,
      opacity: 0.7,
    });
    const particles = new THREE.Points(pGeo, pMat);
    root.add(particles);

    // Pointer parallax state
    const target = { x: 0, y: 0 };
    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      target.x = nx * 0.45;
      target.y = ny * 0.35;
    };
    const onPointerLeave = () => {
      target.x = 0;
      target.y = 0;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    // Responsive ResizeObserver
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 100);
        const h = Math.max(entry.contentRect.height, 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let frameId;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle heartbeat pulse
      const pulse = 1 + Math.sin(t * 2.4) * 0.035;
      coreMesh.scale.setScalar(pulse);
      coreMesh.rotation.y = t * 0.25;
      coreMesh.rotation.x = Math.sin(t * 0.4) * 0.15;

      wireMesh.rotation.y = -t * 0.18;
      wireMesh.rotation.z = t * 0.1;

      plusGroup.rotation.y = t * 0.65;
      plusGroup.position.y = Math.sin(t * 1.8) * 0.08;

      ring1.rotation.z = t * 0.32;
      ring2.rotation.z = -t * 0.24;
      particles.rotation.y = t * 0.08;

      // Smooth pointer follow
      root.rotation.y += (target.x - root.rotation.y) * 0.06;
      root.rotation.x += (-target.y - root.rotation.x) * 0.06;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative h-[300px] sm:h-[360px] lg:h-[400px] w-full flex items-center justify-center select-none">
      {/* Ambient glow behind 3D canvas */}
      <div
        className="pointer-events-none absolute inset-6 rounded-full bg-gradient-to-tr from-teal-300/35 via-sky-300/25 to-emerald-200/30 blur-3xl"
        aria-hidden="true"
      />

      {webglFailed ? (
        <div className="glass-panel relative z-10 flex flex-col items-center justify-center rounded-3xl p-8 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-500 text-white shadow-lg shadow-teal-500/30">
            <Activity className="h-8 w-8" />
          </div>
          <p className="font-display text-lg font-bold text-slate-800">AuraCare 3D Core</p>
          <p className="mt-1 text-xs text-slate-500">Zero-conflict slots · AI Triage Guardrails</p>
        </div>
      ) : (
        <div
          ref={mountRef}
          className="relative z-10 h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D AuraCare medical sphere"
        />
      )}

      {/* Floating glassmorphic live status pills */}
      <div className="glass-panel pointer-events-none absolute top-4 left-2 sm:left-4 z-20 flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-medium text-slate-700">
        <span className="flex h-2.5 w-2.5 relative">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
        </span>
        <span>Zero Double-Booking Lock</span>
      </div>

      <div className="glass-panel pointer-events-none absolute bottom-5 right-2 sm:right-4 z-20 flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-medium text-slate-700">
        <Sparkles className="h-3.5 w-3.5 text-teal-600" />
        <span>GPT-4o-mini · AI Governed</span>
      </div>

      <div className="glass-panel pointer-events-none absolute bottom-16 left-0 sm:left-2 z-20 hidden sm:flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-[11px] font-medium text-slate-600">
        <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
        <span>WhatsApp Alerts Active</span>
      </div>
    </div>
  );
}
