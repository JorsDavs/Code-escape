import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildTeammateAvatar } from '../monster/teammateAvatarBuilder';

interface TeammateAvatarPreviewProps {
  name: string;
  colorHex: string;
}

export function TeammateAvatarPreview({ name, colorHex }: TeammateAvatarPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const yawOffsetRef = useRef<number>(Math.PI - 0.42);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const width = Math.max(180, container.clientWidth || 210);
    const height = Math.max(210, container.clientHeight || 240);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.35));

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    keyLight.position.set(2.4, 3.8, 3.4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.05);
    rimLight.position.set(-2.6, 2.2, -2.2);
    scene.add(rimLight);

    const discGeo = new THREE.CircleGeometry(1.05, 32);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x131c2e,
      roughness: 0.78,
      metalness: 0.16,
    });
    const floor = new THREE.Mesh(discGeo, discMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.y = 0;
    scene.add(floor);

    const rig = buildTeammateAvatar(name.trim() || 'Survivor', colorHex);
    scene.add(rig.group);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
    camera.position.set(0, 1.38, 4.15);
    camera.lookAt(0, 1.18, 0);

    let rafId = 0;
    const startMs = performance.now();
    let prevMs = startMs;

    const renderFrame = (nowMs: number) => {
      const dt = Math.min((nowMs - prevMs) * 0.001, 0.05);
      prevMs = nowMs;
      const elapsed = (nowMs - startMs) * 0.001;

      if (!dragRef.current.active) {
        yawOffsetRef.current += dt * 0.28;
      }
      rig.updatePose(elapsed, 0, 0, 0, yawOffsetRef.current, false, true);
      renderer!.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      rig.dispose();
      discGeo.dispose();
      discMat.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [name, colorHex]);

  return (
    <div
      ref={containerRef}
      data-testid="coop-avatar-preview"
      className="w-full h-[220px] rounded-md border border-white/12 bg-[#070b13] cursor-grab active:cursor-grabbing select-none overflow-hidden"
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        yawOffsetRef.current += dx * 0.015;
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
      title="Drag to rotate teammate 3D preview"
    />
  );
}
