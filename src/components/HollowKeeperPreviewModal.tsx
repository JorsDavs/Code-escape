import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Skull, X } from 'lucide-react';
import { buildHollowKeeper } from '../monster/hollowKeeperBuilder';
import { createInitialMonsterState, type MonsterAiState } from '../game/monsterAi';

interface HollowKeeperPreviewModalProps {
  onClose: () => void;
}

export function HollowKeeperPreviewModal({ onClose }: HollowKeeperPreviewModalProps) {
  const [poseMode, setPoseMode] = useState<'patrol' | 'chase'>('patrol');
  const [cameraView, setCameraView] = useState<'full' | 'closeup'>('full');
  const [triCount, setTriCount] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const poseModeRef = useRef<'patrol' | 'chase'>(poseMode);
  const cameraViewRef = useRef<'full' | 'closeup'>(cameraView);
  const yawOffsetRef = useRef<number>(0.18);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    poseModeRef.current = poseMode;
  }, [poseMode]);

  useEffect(() => {
    cameraViewRef.current = cameraView;
  }, [cameraView]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const getSize = () => ({
      w: Math.max(240, container.clientWidth || 640),
      h: Math.max(220, container.clientHeight || 420),
    });

    const initial = getSize();
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initial.w, initial.h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060709);
    scene.fog = new THREE.FogExp2(0x060709, 0.145);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const floorGeo = new THREE.CircleGeometry(18, 40);
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0x060709,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    scene.add(floor);

    scene.add(new THREE.HemisphereLight(0x4b5866, 0x0d0b0a, 0.6));

    const flashlight = new THREE.DirectionalLight(0xeef1f3, 2.35);
    flashlight.position.set(1.4, 4.1, 3.3);
    scene.add(flashlight);

    const rim = new THREE.DirectionalLight(0x88a0ba, 2.4);
    rim.position.set(-2.3, 3.4, -3.1);
    scene.add(rim);

    const redFill = new THREE.PointLight(0x6e1814, 0.45, 6.5);
    redFill.position.set(0.35, 0.85, 1.75);
    scene.add(redFill);

    const rig = buildHollowKeeper();
    scene.add(rig.group);
    setTriCount(rig.triangleCount);

    const camera = new THREE.PerspectiveCamera(40, initial.w / initial.h, 0.08, 40);
    camera.position.set(0.45, 1.56, 4.95);
    const lookTarget = new THREE.Vector3(0, 1.44, 0.02);
    camera.lookAt(lookTarget);

    const onResize = () => {
      const sz = getSize();
      camera.aspect = sz.w / sz.h;
      camera.updateProjectionMatrix();
      renderer?.setSize(sz.w, sz.h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    const startMs = performance.now();
    let prevMs = startMs;
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();

    const animate = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min((nowMs - prevMs) * 0.001, 0.08);
      prevMs = nowMs;
      const elapsed = (nowMs - startMs) * 0.001;

      if (!dragRef.current.active) {
        yawOffsetRef.current += dt * 0.24;
      }

      const isChase = poseModeRef.current === 'chase';
      const state: MonsterAiState = {
        ...createInitialMonsterState(),
        x: 0,
        y: 0,
        z: 0,
        yaw: yawOffsetRef.current,
        floor: 1,
        mode: isChase ? 'chase' : 'patrol',
        visible: true,
        speed: isChase ? 3.8 : 0.9,
        threatLevel: isChase ? 1 : 0.45,
        headTilt: isChase ? -0.1 : 0.12,
      };
      rig.update(elapsed, state);

      if (cameraViewRef.current === 'closeup') {
        targetCamPos.set(0.28, 2.54, 1.65);
        targetLookAt.set(0, 2.48, 0.2);
      } else {
        targetCamPos.set(0.45, 1.56, 4.95);
        targetLookAt.set(0, 1.44, 0.02);
      }
      const lerpAmt = isSoftwareGl ? 1 : Math.min(1, dt * 6.5);
      camera.position.lerp(targetCamPos, lerpAmt);
      lookTarget.lerp(targetLookAt, lerpAmt);
      camera.lookAt(lookTarget);

      renderer!.render(scene, camera);

      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(animate);
        }, 180);
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      window.clearTimeout(timerId);
      window.cancelAnimationFrame(rafId);
      rig.dispose();
      envTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Hollow Keeper 3D Monster Preview"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#0c0f15] border border-red-500/35 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#11151d]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Skull className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#f5f2ed] tracking-wide truncate">
                Hollow Keeper · 3D Monster Viewer
              </h2>
              <p className="text-[11px] text-[#9aa3b2] font-mono-tabular truncate">
                Drag to rotate 360°{triCount > 0 ? ` · ${triCount.toLocaleString()} tris` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close monster viewer"
            className="p-1.5 rounded-md text-[#a3acb9] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={containerRef}
          data-testid="monster-3d-canvas-wrap"
          className="relative w-full h-[54vh] min-h-[260px] max-h-[500px] bg-[#090b10] cursor-grab active:cursor-grabbing select-none touch-none"
          onPointerDown={(e) => {
            dragRef.current = { active: true, lastX: e.clientX };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.lastX;
            dragRef.current.lastX = e.clientX;
            yawOffsetRef.current += dx * 0.012;
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
        />

        <div className="px-4 py-3 border-t border-white/10 bg-[#10141c] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5" role="group" aria-label="Monster Pose">
            <button
              type="button"
              onClick={() => setPoseMode('patrol')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                poseMode === 'patrol'
                  ? 'bg-[#2a1818] border-red-400/70 text-red-100'
                  : 'bg-[#151a24] border-white/12 text-[#a8b0bd] hover:text-white'
              }`}
            >
              Stalk Pose
            </button>
            <button
              type="button"
              onClick={() => setPoseMode('chase')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                poseMode === 'chase'
                  ? 'bg-[#7f1d1d] border-red-400 text-white'
                  : 'bg-[#151a24] border-white/12 text-[#a8b0bd] hover:text-white'
              }`}
            >
              Chase / Scream
            </button>
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Camera View">
            <button
              type="button"
              onClick={() => setCameraView('full')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                cameraView === 'full'
                  ? 'bg-white/15 border-white/40 text-white'
                  : 'bg-[#151a24] border-white/12 text-[#a8b0bd] hover:text-white'
              }`}
            >
              Full Body
            </button>
            <button
              type="button"
              onClick={() => setCameraView('closeup')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                cameraView === 'closeup'
                  ? 'bg-white/15 border-white/40 text-white'
                  : 'bg-[#151a24] border-white/12 text-[#a8b0bd] hover:text-white'
              }`}
            >
              Face Close-Up
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
