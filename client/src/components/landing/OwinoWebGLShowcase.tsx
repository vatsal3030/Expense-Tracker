'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, GitMerge, QrCode, RefreshCw } from 'lucide-react';
import type * as THREE_NS from 'three';

type TopologyMode = 'tangled' | 'simplified';

interface NodeSpec {
  id: string;
  label: string;
  balance: number;
  pos: [number, number, number];
}

const GROUP_NODES: NodeSpec[] = [
  { id: 'n0', label: 'You (Paid Rent)', balance: 6300, pos: [0, 1.55, 0.25] },
  { id: 'n1', label: 'Aarav M.', balance: -2100, pos: [1.55, 0.72, -0.35] },
  { id: 'n2', label: 'Diya P.', balance: 1850, pos: [1.35, -1.05, 0.45] },
  { id: 'n3', label: 'Kabir R.', balance: -3150, pos: [0, -1.55, -0.2] },
  { id: 'n4', label: 'Neha S.', balance: -1850, pos: [-1.45, -0.88, 0.35] },
  { id: 'n5', label: 'Rohan I.', balance: -1050, pos: [-1.45, 0.85, -0.35] },
];

// Pairwise circular debts before Owino simplification (9 transfers)
const TANGLED_EDGES: Array<[number, number]> = [
  [1, 0], [3, 0], [4, 0], [5, 0],
  [3, 2], [1, 2], [4, 1], [5, 3], [2, 5],
];

// Minimal transfers after Greedy DAG simplification (4 direct UPI transfers; sum === 0)
const SIMPLIFIED_EDGES: Array<[number, number, string]> = [
  [3, 0, '₹3,150'],
  [1, 0, '₹2,100'],
  [4, 2, '₹1,850'],
  [5, 0, '₹1,050'],
];

export default function OwinoWebGLShowcase() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<TopologyMode>('simplified');
  const [mode, setMode] = useState<TopologyMode>('simplified');
  const [webglReady, setWebglReady] = useState(true);
  const [canvasMounted, setCanvasMounted] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    if (prefersReduced) {
      setWebglReady(false);
      return;
    }

    let animationId = 0;
    let isDisposed = false;
    let isVisible = true;
    let renderer: THREE_NS.WebGLRenderer | null = null;
    let observer: IntersectionObserver | null = null;
    let resizeHandler: (() => void) | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    const pointerTarget = { x: 0.14, y: -0.22 };
    const pointerCurrent = { x: 0.14, y: -0.22 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerTarget.y = nx * 0.48;
      pointerTarget.x = ny * 0.28;
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });

    observer = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    import('three')
      .then((THREE) => {
        if (isDisposed || !containerRef.current) return;

        try {
          renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          });
        } catch {
          setWebglReady(false);
          return;
        }

        const width = container.clientWidth || 520;
        const height = container.clientHeight || 360;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.setClearColor(0x000000, 0);

        container.innerHTML = '';
        container.appendChild(renderer.domElement);
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
        camera.position.set(0, 0.1, 6.2);

        const root = new THREE.Group();
        scene.add(root);

        // Central subtle precision orbital rings (Obsidian Ledger Core)
        const ringGeo = new THREE.TorusGeometry(1.75, 0.008, 12, 96);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x2a2a33,
          transparent: true,
          opacity: 0.65,
        });
        disposables.push(ringGeo, ringMat);
        const outerRing = new THREE.Mesh(ringGeo, ringMat);
        outerRing.rotation.x = Math.PI * 0.36;
        root.add(outerRing);

        const innerRingGeo = new THREE.TorusGeometry(0.95, 0.008, 12, 72);
        const innerRingMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.32,
        });
        disposables.push(innerRingGeo, innerRingMat);
        const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
        innerRing.rotation.y = Math.PI * 0.28;
        root.add(innerRing);

        // Center icosahedron ledger core
        const coreGeo = new THREE.IcosahedronGeometry(0.32, 0);
        const coreWireGeo = new THREE.WireframeGeometry(coreGeo);
        const coreWireMat = new THREE.LineBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.55,
        });
        disposables.push(coreGeo, coreWireGeo, coreWireMat);
        const coreMesh = new THREE.LineSegments(coreWireGeo, coreWireMat);
        root.add(coreMesh);

        // Participant spheres + halos
        const sphereGeo = new THREE.SphereGeometry(0.145, 24, 24);
        const haloGeo = new THREE.RingGeometry(0.21, 0.235, 32);
        disposables.push(sphereGeo, haloGeo);
        const nodeMeshes: THREE_NS.Mesh[] = [];

        GROUP_NODES.forEach((node) => {
          const isCreditor = node.balance > 0;
          const colorHex = isCreditor ? 0x10b981 : 0xfb7185;
          const mat = new THREE.MeshBasicMaterial({ color: colorHex });
          disposables.push(mat);
          const sphere = new THREE.Mesh(sphereGeo, mat);
          sphere.position.set(...node.pos);
          root.add(sphere);
          nodeMeshes.push(sphere);

          const haloMat = new THREE.MeshBasicMaterial({
            color: colorHex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45,
          });
          disposables.push(haloMat);
          const halo = new THREE.Mesh(haloGeo, haloMat);
          halo.position.set(...node.pos);
          halo.lookAt(camera.position);
          sphere.userData.halo = halo;
          root.add(halo);
        });

        // Build tangled edge curves & materials
        const tangledGroup = new THREE.Group();
        const tangledMaterials: THREE_NS.LineBasicMaterial[] = [];
        TANGLED_EDGES.forEach(([aIdx, bIdx], idx) => {
          const a = new THREE.Vector3(...GROUP_NODES[aIdx].pos);
          const b = new THREE.Vector3(...GROUP_NODES[bIdx].pos);
          const mid = a.clone().add(b).multiplyScalar(0.5);
          mid.z += idx % 2 === 0 ? 0.55 : -0.55;
          const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
          const pts = curve.getPoints(32);
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({
            color: 0xfb7185,
            transparent: true,
            opacity: 0.45,
          });
          disposables.push(geo, mat);
          tangledMaterials.push(mat);
          tangledGroup.add(new THREE.Line(geo, mat));
        });
        root.add(tangledGroup);

        // Build simplified DAG curves + traveling payment pulses
        const simplifiedGroup = new THREE.Group();
        const simplifiedMaterials: THREE_NS.LineBasicMaterial[] = [];
        const pulseSpecs: Array<{
          mesh: THREE_NS.Mesh;
          curve: THREE_NS.QuadraticBezierCurve3;
          offset: number;
          mat: THREE_NS.MeshBasicMaterial;
        }> = [];
        const pulseGeo = new THREE.SphereGeometry(0.055, 14, 14);
        disposables.push(pulseGeo);

        SIMPLIFIED_EDGES.forEach(([fromIdx, toIdx], idx) => {
          const from = new THREE.Vector3(...GROUP_NODES[fromIdx].pos);
          const to = new THREE.Vector3(...GROUP_NODES[toIdx].pos);
          const mid = from.clone().add(to).multiplyScalar(0.5);
          mid.z += idx % 2 === 0 ? 0.6 : -0.45;
          const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
          const pts = curve.getPoints(36);
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.85,
          });
          disposables.push(geo, mat);
          simplifiedMaterials.push(mat);
          simplifiedGroup.add(new THREE.Line(geo, mat));

          const pulseMat = new THREE.MeshBasicMaterial({
            color: 0x6ee7b7,
            transparent: true,
            opacity: 0.95,
          });
          disposables.push(pulseMat);
          const pulse = new THREE.Mesh(pulseGeo, pulseMat);
          simplifiedGroup.add(pulse);
          pulseSpecs.push({ mesh: pulse, curve, offset: idx * 0.25, mat: pulseMat });
        });
        root.add(simplifiedGroup);

        resizeHandler = () => {
          if (!containerRef.current || !renderer) return;
          const w = containerRef.current.clientWidth || 520;
          const h = containerRef.current.clientHeight || 360;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener('resize', resizeHandler);

        let blend = 1; // 1 = simplified, 0 = tangled
        const clock = new THREE.Clock();

        const animate = () => {
          if (isDisposed) return;
          animationId = requestAnimationFrame(animate);
          if (!isVisible || !renderer) return;

          const elapsed = clock.getElapsedTime();
          const targetBlend = modeRef.current === 'simplified' ? 1 : 0;
          blend += (targetBlend - blend) * 0.08;

          pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.06;
          pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.06;

          root.rotation.y = pointerCurrent.y + Math.sin(elapsed * 0.32) * 0.16;
          root.rotation.x = pointerCurrent.x + Math.cos(elapsed * 0.24) * 0.07;

          outerRing.rotation.z = elapsed * 0.14;
          innerRing.rotation.z = -elapsed * 0.22;
          coreMesh.rotation.y = elapsed * 0.45;
          coreMesh.rotation.x = elapsed * 0.25;

          nodeMeshes.forEach((mesh) => {
            const halo = mesh.userData.halo as THREE_NS.Mesh | undefined;
            if (halo) halo.lookAt(camera.position);
          });

          tangledMaterials.forEach((m) => {
            m.opacity = (1 - blend) * 0.62;
          });
          tangledGroup.visible = blend < 0.98;

          simplifiedMaterials.forEach((m) => {
            m.opacity = blend * 0.88;
          });
          simplifiedGroup.visible = blend > 0.02;

          pulseSpecs.forEach((p) => {
            const t = (elapsed * 0.42 + p.offset) % 1;
            const pt = p.curve.getPoint(t);
            p.mesh.position.copy(pt);
            p.mat.opacity = blend * (Math.sin(t * Math.PI) * 0.95);
          });

          renderer.render(scene, camera);
        };

        animate();
        setCanvasMounted(true);
      })
      .catch(() => {
        setWebglReady(false);
      });

    return () => {
      isDisposed = true;
      setCanvasMounted(false);
      if (resizeHandler) window.removeEventListener('resize', resizeHandler);
      container.removeEventListener('pointermove', onPointerMove);
      if (animationId) cancelAnimationFrame(animationId);
      observer?.disconnect();
      disposables.forEach((item) => item.dispose());
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  return (
    <div className="rounded-xl bg-[#0B0B0E] border border-white/[0.11] overflow-hidden shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)]">
      {/* Interactive Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-white/[0.08] bg-[#101014]">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#B4B4BC]">
            3D Debt-Graph Engine · Live Topology
          </span>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#09090C] border border-white/[0.09] text-[11px]">
          <button
            type="button"
            onClick={() => setMode('tangled')}
            className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              mode === 'tangled'
                ? 'bg-[#FB7185]/20 text-[#FDA4AF] border border-[#FB7185]/35'
                : 'text-[#8A8A94] hover:text-[#F5F5F7]'
            }`}
          >
            Pairwise Web (9)
          </button>
          <button
            type="button"
            onClick={() => setMode('simplified')}
            className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              mode === 'simplified'
                ? 'bg-[#10B981] text-[#04110B] font-bold'
                : 'text-[#8A8A94] hover:text-[#F5F5F7]'
            }`}
          >
            Owino DAG (4)
          </button>
        </div>
      </div>

      {/* 3D Canvas Viewport */}
      <div className="relative h-[270px] sm:h-[330px] w-full bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.09)_0%,rgba(6,6,8,0)_65%)]">
        {/* Instant 0ms Vector Graph Underlay (visible before WebGL mounts or when reduced-motion is set) */}
        <svg
          viewBox="-2.3 -2.1 4.6 4.2"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ${
            webglReady && canvasMounted ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <ellipse cx="0" cy="0" rx="1.75" ry="0.95" fill="none" stroke="#27272F" strokeWidth="0.015" />
          <ellipse cx="0" cy="0" rx="0.95" ry="0.52" fill="none" stroke="#10B981" strokeOpacity="0.32" strokeWidth="0.015" />
          {mode === 'tangled'
            ? TANGLED_EDGES.map(([aIdx, bIdx], idx) => {
                const a = GROUP_NODES[aIdx].pos;
                const b = GROUP_NODES[bIdx].pos;
                return (
                  <line
                    key={`t-${idx}`}
                    x1={a[0]}
                    y1={-a[1]}
                    x2={b[0]}
                    y2={-b[1]}
                    stroke="#FB7185"
                    strokeOpacity="0.5"
                    strokeWidth="0.02"
                  />
                );
              })
            : SIMPLIFIED_EDGES.map(([fromIdx, toIdx], idx) => {
                const a = GROUP_NODES[fromIdx].pos;
                const b = GROUP_NODES[toIdx].pos;
                return (
                  <line
                    key={`s-${idx}`}
                    x1={a[0]}
                    y1={-a[1]}
                    x2={b[0]}
                    y2={-b[1]}
                    stroke="#34D399"
                    strokeOpacity="0.82"
                    strokeWidth="0.025"
                  />
                );
              })}
          {GROUP_NODES.map((node) => {
            const fill = node.balance > 0 ? '#10B981' : '#FB7185';
            return (
              <g key={node.id}>
                <circle cx={node.pos[0]} cy={-node.pos[1]} r="0.21" fill="none" stroke={fill} strokeOpacity="0.38" strokeWidth="0.015" />
                <circle cx={node.pos[0]} cy={-node.pos[1]} r="0.13" fill={fill} />
              </g>
            );
          })}
        </svg>

        {webglReady ? (
          <div
            ref={containerRef}
            aria-label="Interactive 3D visualization of group debt minimization"
            className="relative z-10 h-full w-full cursor-grab active:cursor-grabbing"
          />
        ) : (
          <div className="relative z-10 h-full w-full flex flex-col items-center justify-end p-4 text-center pointer-events-none">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0D0D10]/90 border border-white/[0.10] text-[11px] font-medium text-[#D4D4D8]">
              <GitMerge className="h-3.5 w-3.5 text-[#34D399]" />
              {mode === 'simplified'
                ? '4 Direct UPI Transfers · ∑ Net = ₹0.00'
                : '9 Overlapping Group IOUs'}
            </span>
          </div>
        )}

        {/* Top-left floating KPI pill */}
        <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#0D0D10]/90 backdrop-blur-md border border-white/[0.10] px-2.5 py-1.5 text-[11px]">
          <span className="text-[#8A8A94] block">Active Edge Count</span>
          <span
            className={`font-mono font-bold tabular-nums text-xs ${
              mode === 'simplified' ? 'text-[#34D399]' : 'text-[#FB7185]'
            }`}
          >
            {mode === 'simplified' ? '4 Direct Transfers (−56%)' : '9 Overlapping Edges'}
          </span>
        </div>

        {/* Bottom-right floating legend */}
        <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg bg-[#0D0D10]/90 backdrop-blur-md border border-white/[0.10] px-2.5 py-1.5 flex items-center gap-3 text-[10px] text-[#B4B4BC]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            Creditor
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#FB7185]" />
            Debtor
          </span>
          <span className="hidden sm:inline font-mono text-[#34D399]">Move pointer to tilt</span>
        </div>
      </div>

      {/* Bottom Concrete Transfer Strip */}
      <div className="px-3.5 py-2.5 border-t border-white/[0.08] bg-[#101014] grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 text-[#D4D4D8]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
          <span>
            Invariant: <code className="font-mono font-bold text-[#34D399]">∑ = ₹0.00</code>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[#D4D4D8]">
          <RefreshCw className="h-3.5 w-3.5 text-[#818CF8] shrink-0" />
          <span>Move pointer across mesh to inspect nodes</span>
        </div>
        <div className="flex items-center sm:justify-end gap-1.5 text-[#34D399] font-semibold">
          <QrCode className="h-3.5 w-3.5 shrink-0" />
          <span>Settlement: Zero-Fee UPI QR</span>
        </div>
      </div>
    </div>
  );
}
