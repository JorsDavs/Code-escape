import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportCharacterGLB(
  characterRoot: THREE.Object3D,
  filename: string,
  animations: THREE.AnimationClip[] = []
): Promise<void> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      characterRoot,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerDownload(blob, filename.endsWith('.glb') ? filename : `${filename}.glb`);
          resolve();
        } else {
          const json = JSON.stringify(result, null, 2);
          const blob = new Blob([json], { type: 'model/gltf+json' });
          triggerDownload(blob, filename.endsWith('.gltf') ? filename : `${filename}.gltf`);
          resolve();
        }
      },
      (error) => {
        reject(error instanceof Error ? error : new Error('GLB export failed'));
      },
      { binary: true, animations }
    );
  });
}

export function exportCharacterOBJ(characterRoot: THREE.Object3D, filename: string) {
  const exporter = new OBJExporter();
  const objText = exporter.parse(characterRoot);
  const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename.endsWith('.obj') ? filename : `${filename}.obj`);
}

export function captureViewportPNG(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  filename: string
) {
  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
