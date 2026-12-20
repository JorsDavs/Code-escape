import * as THREE from 'three';

export interface PlayerHandRig {
  group: THREE.Group;
  update: (
    elapsed: number,
    visible: boolean,
    flashlightOn: boolean,
    moving: boolean,
    sprinting: boolean,
    batteryPct: number
  ) => void;
  dispose: () => void;
}

export type FirstPersonFlashlightRig = PlayerHandRig;

/**
 * Generates a crisp nearest-neighbor pixel texture mimicking Minecraft's low-res style.
 */
function createPixelTexture(
  width: number,
  height: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  painter(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Minecraft-style blocky first-person arm & hand gripping a chunky voxel flashlight.
 */
export function buildFirstPersonFlashlight(): PlayerHandRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Blocky skin pixel texture (rich warm Minecraft shading without blowout)
  const skinTex = trackTex(
    createPixelTexture(8, 8, (ctx) => {
      ctx.fillStyle = '#c48d63';
      ctx.fillRect(0, 0, 8, 8);
      const shades = ['#b87e54', '#cf9a72', '#ad744c', '#c99268'];
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const idx = (x * 7 + y * 13) % shades.length;
          if ((x + y) % 2 === 0) {
            ctx.fillStyle = shades[idx];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Crisp knuckle/finger crease pixels
      ctx.fillStyle = '#99623e';
      ctx.fillRect(0, 1, 8, 1);
      ctx.fillRect(3, 0, 1, 1);
      ctx.fillRect(6, 0, 1, 1);
    })
  );

  // Blocky sleeve texture matching the survivor's blue jacket + dark cuff trim
  const sleeveTex = trackTex(
    createPixelTexture(8, 12, (ctx) => {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 0, 8, 12);
      // Fabric pixel dither
      for (let y = 0; y < 10; y++) {
        for (let x = 0; x < 8; x++) {
          if ((x * 5 + y * 3) % 4 === 0) {
            ctx.fillStyle = '#1e40af';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 3 + y * 7) % 5 === 0) {
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Crisp dark navy cuff trim near wrist
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 10, 8, 2);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(0, 9, 8, 1);
    })
  );

  // Pixel metal body texture for the voxel flashlight
  const flashBodyTex = trackTex(
    createPixelTexture(8, 8, (ctx) => {
      ctx.fillStyle = '#263244';
      ctx.fillRect(0, 0, 8, 8);
      ctx.fillStyle = '#17202e';
      ctx.fillRect(0, 0, 8, 1);
      ctx.fillRect(0, 7, 8, 1);
      // Grip ribs
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2, 1, 1, 6);
      ctx.fillRect(4, 1, 1, 6);
      ctx.fillRect(6, 1, 1, 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(1, 2, 1, 2);
      ctx.fillRect(5, 2, 1, 2);
    })
  );

  // Pixel bezel head texture (dark brushed steel + crisp amber safety stripe)
  const bezelTex = trackTex(
    createPixelTexture(8, 8, (ctx) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 8, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 5, 8, 3);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 2, 8, 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(1, 2, 2, 1);
      ctx.fillRect(5, 2, 2, 1);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 8, 1);
    })
  );

  // Warm pixel square flashlight lens
  const lensTex = trackTex(
    createPixelTexture(6, 6, (ctx) => {
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 0, 6, 6);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(1, 1, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2, 2, 2, 2);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 0, 6, 1);
      ctx.fillRect(0, 5, 6, 1);
      ctx.fillRect(0, 0, 1, 6);
      ctx.fillRect(5, 0, 1, 6);
    })
  );

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: skinTex,
      emissiveMap: skinTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.08,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: sleeveTex,
      emissiveMap: sleeveTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.08,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const flashBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: flashBodyTex,
      emissiveMap: flashBodyTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.06,
      roughness: 0.62,
      metalness: 0.32,
    })
  );
  const bezelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bezelTex,
      emissiveMap: bezelTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.07,
      roughness: 0.5,
      metalness: 0.42,
    })
  );
  const buttonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.1,
    })
  );
  const lensMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: lensTex,
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    })
  );

  const group = new THREE.Group();
  group.name = 'FirstPersonFlashlightHand';

  const pivot = new THREE.Group();
  // Projective anti-clipping scale keeps the hand closer to camera (avoids wall clipping)
  // while keeping its iconic Minecraft lower-right silhouette clear of mobile HUD buttons.
  const projScale = 0.62;
  const basePosX = 0.255 * projScale;
  const basePosY = -0.145 * projScale;
  const basePosZ = -0.52 * projScale;
  pivot.position.set(basePosX, basePosY, basePosZ);
  pivot.scale.setScalar(projScale * 0.88);
  pivot.rotation.set(0.06, -0.2, 0.04);
  group.add(pivot);

  // Subtle blocky arm assembly extending from bottom-right corner
  const armGroup = new THREE.Group();
  armGroup.position.set(0.032, -0.052, 0.095);
  armGroup.rotation.set(0.32, 0.24, -0.18);
  pivot.add(armGroup);

  // Minecraft blocky hand / wrist wrapping underneath the flashlight shaft
  const handCube = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.114, 0.112, 0.128)),
    skinMat
  );
  handCube.position.set(0, -0.008, -0.072);
  armGroup.add(handCube);

  // Slightly raised blocky thumb wrapping up the left side of the ribbed handle
  const thumbBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.034, 0.044, 0.056)),
    skinMat
  );
  thumbBlock.position.set(-0.054, 0.044, -0.088);
  armGroup.add(thumbBlock);

  // Chunky rectangular jacket sleeve behind the wrist
  const sleeveBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.126, 0.126, 0.24)),
    sleeveMat
  );
  sleeveBlock.position.set(0, -0.006, 0.105);
  armGroup.add(sleeveBlock);

  // Blocky voxel flashlight gripped squarely inside the hand, shifted forward so rear cap clears thumb
  const flashGroup = new THREE.Group();
  flashGroup.position.set(-0.015, 0.036, -0.082);
  pivot.add(flashGroup);

  // Flashlight rectangular ribbed shaft
  const body = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.066, 0.066, 0.20)),
    flashBodyMat
  );
  body.position.set(0, 0, 0);
  flashGroup.add(body);

  // Rear blocky endcap (cleanly behind the hand)
  const endCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.072, 0.072, 0.026)),
    bezelMat
  );
  endCap.position.set(0, 0, 0.108);
  flashGroup.add(endCap);

  // Red voxel power switch button on top right near the thumb
  const powerBtn = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.028, 0.018, 0.042)),
    buttonMat
  );
  powerBtn.position.set(0, 0.04, -0.012);
  flashGroup.add(powerBtn);

  // Wider blocky bezel head
  const head = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.096, 0.096, 0.072)),
    bezelMat
  );
  head.position.set(0, 0, -0.12);
  flashGroup.add(head);

  // Glowing square emitter lens face
  const lens = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.076, 0.076)),
    lensMat
  );
  lens.rotation.y = Math.PI;
  lens.position.set(0, 0, -0.157);
  flashGroup.add(lens);

  let equipBlend = 1;

  return {
    group,
    update: (elapsed, visible, flashlightOn, moving, sprinting, batteryPct) => {
      group.visible = visible;
      if (!visible) return;

      // Smooth raise/lower transition when toggling flashlight
      const targetEquip = flashlightOn ? 1 : 0;
      equipBlend += (targetEquip - equipBlend) * 0.2;

      const swaySpeed = sprinting ? 11.2 : moving ? 7.4 : 1.7;
      const swayAmtX = (sprinting ? 0.024 : moving ? 0.014 : 0.003) * projScale;
      const swayAmtY = (sprinting ? 0.026 : moving ? 0.015 : 0.0035) * projScale;

      // Crisp Minecraft-style figure-8 arm bob
      pivot.position.x = basePosX + Math.sin(elapsed * swaySpeed * 0.5) * swayAmtX;
      pivot.position.y =
        basePosY +
        Math.abs(Math.cos(elapsed * swaySpeed * 0.5)) * swayAmtY -
        (1 - equipBlend) * 0.075 * projScale;
      pivot.rotation.x = 0.06 * equipBlend - 0.24 * (1 - equipBlend);
      pivot.rotation.y = -0.2;
      pivot.rotation.z = 0.04 + Math.sin(elapsed * swaySpeed * 0.5) * (moving ? 0.03 : 0.006);

      if (flashlightOn && batteryPct > 0.5) {
        const lowFlicker =
          batteryPct < 15 && Math.sin(elapsed * 29) * Math.cos(elapsed * 17) > 0.55 ? 0.35 : 1.0;
        lensMat.emissiveIntensity = 1.45 * lowFlicker;
        skinMat.emissiveIntensity = 0.08 * lowFlicker;
        sleeveMat.emissiveIntensity = 0.08 * lowFlicker;
      } else {
        lensMat.emissiveIntensity = 0.05;
        skinMat.emissiveIntensity = 0.03;
        sleeveMat.emissiveIntensity = 0.03;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
