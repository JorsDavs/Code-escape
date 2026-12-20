import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Safely merges static non-instanced child meshes sharing the same material,
 * shadow flags, and vertex attribute signature inside `root`.
 *
 * Subtrees listed in `skipObjects` (animated pivots, toggled floors/roofs,
 * flickering sprites, dynamic decals) are left untouched.
 * Source geometries are never disposed here so shared geometries remain valid;
 * callers should track merged geometries via `trackGeo` for disposal on unmount.
 */
export function mergeStaticMeshesByMaterial(
  root: THREE.Object3D,
  skipObjects: ReadonlySet<THREE.Object3D>,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  options?: { includeTransparentDepthWriteFalse?: boolean }
): void {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const allowNoDepthTransparent = options?.includeTransparentDepthWriteFalse ?? false;

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    geometries: THREE.BufferGeometry[];
  }

  const buckets = new Map<string, Bucket>();
  const toRemove: { mesh: THREE.Mesh; key: string }[] = [];

  const visit = (obj: THREE.Object3D) => {
    if (obj !== root && skipObjects.has(obj)) return;
    if (!obj.visible) return;
    if (
      obj instanceof THREE.Mesh &&
      !(obj instanceof THREE.InstancedMesh) &&
      obj.children.length === 0 &&
      !Array.isArray(obj.material) &&
      obj.geometry
    ) {
      const mat = obj.material as THREE.Material;
      if (mat.transparent && !(allowNoDepthTransparent && mat.depthWrite === false)) {
        return;
      }
      const baseGeo = obj.geometry;
      const nonIndexed = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo.clone();
      const attrNames = Object.keys(nonIndexed.attributes).sort();
      const attrKey = attrNames.join(',');
      if (!attrKey.includes('position') || !attrKey.includes('normal')) {
        nonIndexed.dispose();
        return;
      }
      relMat.multiplyMatrices(invRoot, obj.matrixWorld);
      nonIndexed.applyMatrix4(relMat);

      const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${obj.renderOrder}|${attrKey}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: obj.castShadow,
          receiveShadow: obj.receiveShadow,
          renderOrder: obj.renderOrder,
          geometries: [],
        };
        buckets.set(key, bucket);
      }
      bucket.geometries.push(nonIndexed);
      toRemove.push({ mesh: obj, key });
      return;
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      visit(children[i]);
    }
  };

  visit(root);
  if (toRemove.length === 0) return;

  const mergedMeshes: THREE.Mesh[] = [];
  const mergedKeys = new Set<string>();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.geometries.length < 2) {
      bucket.geometries[0].dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geometries, false);
    for (let i = 0; i < bucket.geometries.length; i++) {
      bucket.geometries[i].dispose();
    }
    if (!merged) continue;
    merged.computeBoundingSphere();
    trackGeo(merged);
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.renderOrder = bucket.renderOrder;
    mergedMeshes.push(mesh);
    mergedKeys.add(key);
  }

  for (let i = 0; i < toRemove.length; i++) {
    const entry = toRemove[i];
    if (mergedKeys.has(entry.key) && entry.mesh.parent) {
      entry.mesh.parent.remove(entry.mesh);
    }
  }
  for (let i = 0; i < mergedMeshes.length; i++) {
    root.add(mergedMeshes[i]);
  }
}
