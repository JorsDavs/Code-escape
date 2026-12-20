import * as THREE from 'three';

export interface TeammateAvatarRig {
  group: THREE.Group;
  setFlashlightOn: (on: boolean) => void;
  updatePose: (
    elapsed: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    moving: boolean,
    flashlightOn: boolean,
    downed?: boolean
  ) => void;
  dispose: () => void;
}

const SKIN_TONES = ['#e8be9e', '#d9a782', '#f1cfa8', '#c68f66', '#e0b18c'];
const HAIR_COLORS = ['#1d1815', '#2c1e16', '#161b26', '#3d281c', '#25211e'];

function hashName(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function createCanvasTexture(
  width: number,
  height: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  painter(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createNameTagTexture(name: string, colorHex: string, downed = false): THREE.CanvasTexture {
  return createCanvasTexture(384, 68, (ctx, width, height) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = downed ? 'rgba(127, 29, 29, 0.92)' : 'rgba(8, 11, 18, 0.9)';
    ctx.strokeStyle = downed ? '#fbbf24' : colorHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 10, width - 20, height - 20, 10);
    ctx.fill();
    ctx.stroke();

    const label = downed ? `DOWN · ${name.slice(0, 20)}` : name.slice(0, 28);
    const fontSize = label.length > 18 ? 20 : 24;
    ctx.fillStyle = downed ? '#fef08a' : '#f8fafc';
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, height / 2, width - 44);
  });
}

/**
 * Iconic Roblox R6-style 2D face decal (classic smiling eyes & grin, or hurt X-eyes when downed).
 */
function createRobloxFaceTexture(downed: boolean): THREE.CanvasTexture {
  return createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    if (downed) {
      // Classic Roblox "OOF" / downed face
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      for (const cx of [84, 172]) {
        ctx.beginPath();
        ctx.moveTo(cx - 20, 88);
        ctx.lineTo(cx + 20, 128);
        ctx.moveTo(cx + 20, 88);
        ctx.lineTo(cx - 20, 128);
        ctx.stroke();
      }
      ctx.fillStyle = '#141414';
      ctx.beginPath();
      ctx.ellipse(w / 2, 176, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.ellipse(w / 2, 184, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Subtle brows
    ctx.strokeStyle = '#1b1817';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 72);
    ctx.quadraticCurveTo(84, 62, 102, 70);
    ctx.moveTo(154, 70);
    ctx.quadraticCurveTo(172, 62, 192, 72);
    ctx.stroke();

    // Vertical pill eyes (classic Roblox style) with tiny catchlight
    ctx.fillStyle = '#111111';
    for (const cx of [84, 172]) {
      ctx.beginPath();
      ctx.roundRect(cx - 12, 86, 24, 42, 12);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 4, 98, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
    }

    // Subtle rosy cheeks
    ctx.fillStyle = 'rgba(220, 96, 96, 0.22)';
    ctx.beginPath();
    ctx.ellipse(54, 140, 14, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(202, 140, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Classic confident Roblox smile
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(86, 158);
    ctx.quadraticCurveTo(w / 2, 198, 170, 158);
    ctx.stroke();
  });
}

function createTorsoFrontTexture(colorHex: string): THREE.CanvasTexture {
  return createCanvasTexture(256, 256, (ctx, w, h) => {
    // Base team-colored campus jacket/hoodie over white school polo
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical toy-plastic shading gradient for crisp R6 readability
    const shade = ctx.createLinearGradient(0, 0, w, h);
    shade.addColorStop(0, 'rgba(255,255,255,0.12)');
    shade.addColorStop(0.5, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Dark side panels / seams
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.fillRect(0, 0, 16, h);
    ctx.fillRect(w - 16, 0, 16, h);

    // White DEBESMSCAT polo collar V-insert at top center
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(w * 0.28, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(w * 0.56, 76);
    ctx.lineTo(w * 0.44, 76);
    ctx.closePath();
    ctx.fill();

    // Polo collar flaps
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, 0);
    ctx.lineTo(w * 0.42, 42);
    ctx.lineTo(w * 0.5, 22);
    ctx.lineTo(w * 0.58, 42);
    ctx.lineTo(w * 0.72, 0);
    ctx.stroke();

    // Open jacket zipper line down center
    ctx.fillStyle = '#111827';
    ctx.fillRect(w / 2 - 4, 74, 8, h - 102);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(w / 2 - 2, 74, 4, h - 102);

    // Lanyard straps & student ID card
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(w * 0.31, 0);
    ctx.lineTo(w * 0.49, 134);
    ctx.lineTo(w * 0.69, 0);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.31, 0);
    ctx.lineTo(w * 0.49, 134);
    ctx.lineTo(w * 0.69, 0);
    ctx.stroke();

    // ID card holder
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(w * 0.43, 130, 38, 48, 5);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(w * 0.45, 137, 28, 34);
    ctx.fillStyle = colorHex;
    ctx.fillRect(w * 0.45, 137, 28, 9);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(w * 0.48, 152, 20, 4);
    ctx.fillRect(w * 0.48, 160, 14, 4);

    // Waist hem / belt line
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 28, w, 28);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(w / 2 - 16, h - 24, 32, 20);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(w / 2 - 10, h - 20, 20, 12);

    // Crisp outer border line characteristic of Roblox classic shirts
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

function createTorsoBackTexture(colorHex: string): THREE.CanvasTexture {
  return createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, w, h);

    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(255,255,255,0.1)');
    shade.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    // Subtle varsity stripe across shoulders
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    ctx.fillRect(0, 38, w, 12);

    // Waist belt
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 28, w, 28);

    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

function createArmTexture(colorHex: string, skinHex: string): THREE.CanvasTexture {
  return createCanvasTexture(128, 256, (ctx, w, h) => {
    // Upper 58%: team jacket sleeve with crisp dark cuff
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, w, h * 0.54);

    // White stripe on sleeve for crisp athletic Roblox look
    ctx.fillStyle = 'rgba(248,250,252,0.82)';
    ctx.fillRect(0, h * 0.24, w, 14);

    // Dark cuff trim
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, h * 0.51, w, 14);

    // Lower 45%: smooth Roblox plastic forearm/hand
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, h * 0.56, w, h * 0.44);

    // Subtle bevel highlight/shadow
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.14)');
    grad.addColorStop(0.85, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

function createLegTexture(): THREE.CanvasTexture {
  return createCanvasTexture(128, 256, (ctx, w, h) => {
    // Dark campus slacks / denim jeans
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h * 0.78);

    // Pocket/seam lines
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(10, 0, 4, h * 0.78);
    ctx.fillRect(w - 14, 0, 4, h * 0.78);

    // Subtle knee highlight
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fillRect(18, h * 0.36, w - 36, 36);

    // Sneaker upper
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, h * 0.78, w, h * 0.13);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, h * 0.78, w, 7);

    // Crisp rubber sole flush at bottom
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, h * 0.91, w, h * 0.09);

    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

/**
 * Iconic Roblox R6-style rounded-bevel cylinder head geometry.
 */
function createRobloxHeadGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.215),
    new THREE.Vector2(0.145, -0.215),
    new THREE.Vector2(0.195, -0.195),
    new THREE.Vector2(0.228, -0.145),
    new THREE.Vector2(0.232, -0.06),
    new THREE.Vector2(0.232, 0.06),
    new THREE.Vector2(0.228, 0.145),
    new THREE.Vector2(0.195, 0.195),
    new THREE.Vector2(0.145, 0.215),
    new THREE.Vector2(0.0, 0.215),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/**
 * Roblox R6-style 3D survivor avatar with classic rounded-cylinder head,
 * expressive 2D face decal (with downed "OOF" face swap), team-colored campus jacket
 * + student ID lanyard, chunky block arms/legs, backpack, voxel flashlight, and nameplate.
 */
export function buildTeammateAvatar(name: string, colorHex: string): TeammateAvatarRig {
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

  const seed = hashName(name);
  const skinHex = SKIN_TONES[seed % SKIN_TONES.length];
  const hairHex = HAIR_COLORS[(seed >> 3) % HAIR_COLORS.length];
  const wearsCap = (seed & 3) === 0;

  const group = new THREE.Group();
  group.name = `RobloxTeammate_${name}`;

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  // Materials — smooth Roblox toy-plastic sheen on head/skin, matte fabric on clothing
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.42, metalness: 0.04 })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.72, metalness: 0.05 })
  );
  const jacketSideMat = trackMat(
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.56, metalness: 0.06 })
  );
  const torsoFrontTex = trackTex(createTorsoFrontTexture(colorHex));
  const torsoBackTex = trackTex(createTorsoBackTexture(colorHex));
  const armTex = trackTex(createArmTexture(colorHex, skinHex));
  const legTex = trackTex(createLegTexture());
  const faceNormalTex = trackTex(createRobloxFaceTexture(false));
  const faceDownedTex = trackTex(createRobloxFaceTexture(true));

  const torsoFrontMat = trackMat(
    new THREE.MeshStandardMaterial({ map: torsoFrontTex, roughness: 0.56, metalness: 0.06 })
  );
  const torsoBackMat = trackMat(
    new THREE.MeshStandardMaterial({ map: torsoBackTex, roughness: 0.58, metalness: 0.06 })
  );
  const armMat = trackMat(
    new THREE.MeshStandardMaterial({ map: armTex, roughness: 0.48, metalness: 0.04 })
  );
  const legMat = trackMat(
    new THREE.MeshStandardMaterial({ map: legTex, roughness: 0.68, metalness: 0.04 })
  );
  const bagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f2a24, roughness: 0.84, metalness: 0.06 })
  );
  const bagAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, metalness: 0.08 })
  );
  const capTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.76, metalness: 0.08 })
  );
  const flashBodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x222834, roughness: 0.3, metalness: 0.78 })
  );
  const flashBezelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.25, metalness: 0.85 })
  );
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );

  // 1. Torso (classic R6 2x2x1 stud ratio -> 0.74 x 0.72 x 0.36)
  // Face order for BoxGeometry: +X, -X, +Y, -Y, +Z (back), -Z (front)
  const torsoMaterials = [
    jacketSideMat,
    jacketSideMat,
    jacketSideMat,
    jacketSideMat,
    torsoBackMat,
    torsoFrontMat,
  ];
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 0.72, 0.36)), torsoMaterials);
  torso.position.set(0, 1.08, 0);
  bodyPivot.add(torso);

  // Neck stub so head connects cleanly from every angle
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.1, 16)), skinMat);
  neck.position.set(0, 1.46, 0);
  bodyPivot.add(neck);

  // Chunky campus backpack on back (+Z)
  const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.54, 0.2)), bagMat);
  pack.position.set(0, 1.09, 0.27);
  bodyPivot.add(pack);
  const packPocket = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.22, 0.06)),
    bagAccentMat
  );
  packPocket.position.set(0, 0.96, 0.38);
  bodyPivot.add(packPocket);

  // 2. Iconic Roblox rounded-cylinder head (faces -Z)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.665, 0);
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(trackGeo(createRobloxHeadGeometry()), skinMat);
  headGroup.add(headMesh);

  // Curved 2D Roblox face decal sitting flush on the front (-Z) arc
  const faceMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: faceNormalTex,
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );
  // In Three.js CylinderGeometry, theta = PI faces -Z
  const faceDecal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.236, 0.236, 0.34, 20, 1, true, Math.PI - 0.88, 1.76)),
    faceMat
  );
  faceDecal.position.set(0, -0.015, 0);
  headGroup.add(faceDecal);

  // Blocky Roblox hairpiece or team cap
  if (wearsCap) {
    const capCrown = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.238, 0.25, 0.135, 24)),
      bagAccentMat
    );
    capCrown.position.set(0, 0.145, 0.005);
    headGroup.add(capCrown);

    const capVisor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.34, 0.032, 0.19)),
      capTrimMat
    );
    capVisor.position.set(0, 0.095, -0.22);
    capVisor.rotation.x = 0.09;
    headGroup.add(capVisor);

    const backHair = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.18)),
      hairMat
    );
    backHair.position.set(0, 0.05, 0.155);
    headGroup.add(backHair);
  } else {
    // Classic chunky layered Roblox hair (snug fit around rounded cylinder head)
    const hairTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.47, 0.13, 0.46)),
      hairMat
    );
    hairTop.position.set(0, 0.195, 0.015);
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.47, 0.31, 0.19)),
      hairMat
    );
    hairBack.position.set(0, 0.04, 0.145);
    headGroup.add(hairBack);

    const sideBurnGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.21, 0.2));
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(sideBurnGeo, hairMat);
      side.position.set(sx * 0.212, 0.08, 0.035);
      headGroup.add(side);
    }

    // Swept front bangs sitting above the eyebrows
    const bangs = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.085, 0.11)),
      hairMat
    );
    bangs.position.set(0.015, 0.148, -0.178);
    bangs.rotation.z = -0.06;
    headGroup.add(bangs);
  }

  // 3. Chunky R6 Legs (sit flush at y = 0.0)
  const pantsSolidMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.04 })
  );
  const soleSolidMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.76, metalness: 0.02 })
  );
  const legMaterials = [legMat, legMat, pantsSolidMat, soleSolidMat, legMat, legMat];
  const legGeo = trackGeo(new THREE.BoxGeometry(0.35, 0.72, 0.36));

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.185, 0.72, 0);
  bodyPivot.add(leftLeg);
  const leftLegMesh = new THREE.Mesh(legGeo, legMaterials);
  leftLegMesh.position.y = -0.36;
  leftLeg.add(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.185, 0.72, 0);
  bodyPivot.add(rightLeg);
  const rightLegMesh = new THREE.Mesh(legGeo, legMaterials);
  rightLegMesh.position.y = -0.36;
  rightLeg.add(rightLegMesh);

  // 4. Chunky R6 Arms (full rectangular blocks matching classic Roblox silhouette)
  // Face order: +X, -X, +Y (shoulder cap -> sleeve), -Y (hand palm -> skin), +Z, -Z
  const armMaterials = [armMat, armMat, jacketSideMat, skinMat, armMat, armMat];
  const armGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.72, 0.36));

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.555, 1.32, 0);
  bodyPivot.add(leftArm);
  const leftArmMesh = new THREE.Mesh(armGeo, armMaterials);
  leftArmMesh.position.set(0, -0.26, 0);
  leftArm.add(leftArmMesh);

  // Right arm raised straight forward (-Z) holding chunky voxel flashlight
  const rightArm = new THREE.Group();
  rightArm.position.set(0.555, 1.32, 0);
  bodyPivot.add(rightArm);

  const rightArmMesh = new THREE.Mesh(armGeo, armMaterials);
  rightArmMesh.rotation.x = Math.PI * 0.5;
  rightArmMesh.position.set(0, -0.08, -0.22);
  rightArm.add(rightArmMesh);

  // Blocky voxel flashlight matching the first-person Minecraft-style torch
  const flashBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.32)),
    flashBodyMat
  );
  flashBody.position.set(0, -0.06, -0.6);
  rightArm.add(flashBody);

  const flashHead = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.16, 0.1)),
    flashBezelMat
  );
  flashHead.position.set(0, -0.06, -0.78);
  rightArm.add(flashHead);

  const flashLens = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.12, 0.12)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }))
  );
  flashLens.position.set(0, -0.06, -0.835);
  flashLens.rotation.y = Math.PI;
  rightArm.add(flashLens);

  const beamCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.15, 5.2, 12, 1, true)),
    beamMat
  );
  beamCone.rotation.x = Math.PI * 0.5;
  beamCone.position.set(0, -0.06, -3.42);
  rightArm.add(beamCone);

  // 5. Floating name badge sprite (normal & downed variant)
  const tagNormalTex = trackTex(createNameTagTexture(name, colorHex, false));
  const tagDownedTex = trackTex(createNameTagTexture(name, colorHex, true));
  const tagMat = trackMat(new THREE.SpriteMaterial({ map: tagNormalTex, depthTest: false }));
  const tagSprite = new THREE.Sprite(tagMat);
  tagSprite.position.set(0, 2.28, 0);
  tagSprite.scale.set(1.78, 0.32, 1);
  tagSprite.renderOrder = 20;
  group.add(tagSprite);

  return {
    group,
    setFlashlightOn: (on: boolean) => {
      beamCone.visible = on;
      flashLens.visible = on;
    },
    updatePose: (elapsed, x, y, z, yaw, moving, flashlightOn, downed = false) => {
      group.position.set(x, y, z);
      group.rotation.y = yaw;
      beamCone.visible = flashlightOn && !downed;
      flashLens.visible = flashlightOn && !downed;

      const targetTagMap = downed ? tagDownedTex : tagNormalTex;
      if (tagMat.map !== targetTagMap) {
        tagMat.map = targetTagMap;
        tagMat.needsUpdate = true;
      }

      const targetFaceMap = downed ? faceDownedTex : faceNormalTex;
      if (faceMat.map !== targetFaceMap) {
        faceMat.map = targetFaceMap;
        faceMat.needsUpdate = true;
      }

      if (downed) {
        bodyPivot.position.y = -0.58;
        bodyPivot.rotation.x = 0.28;
        bodyPivot.rotation.y = 0;
        leftLeg.rotation.x = -Math.PI * 0.44;
        rightLeg.rotation.x = -Math.PI * 0.36;
        leftArm.rotation.x = -0.5 + Math.sin(elapsed * 4.5) * 0.1;
        rightArm.rotation.x = 0.55;
        tagSprite.position.y = 1.7 + Math.abs(Math.sin(elapsed * 4)) * 0.14;
      } else {
        // Classic stiff Roblox R6 walk cycle
        const stride = moving ? Math.sin(elapsed * 10.5) : 0;
        bodyPivot.position.y = moving ? Math.abs(stride) * 0.045 : 0;
        bodyPivot.rotation.x = moving ? 0.04 : 0;
        bodyPivot.rotation.y = moving ? stride * 0.04 : 0;
        const swing = stride * 0.58;
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.9;
        rightArm.rotation.x = 0;
        tagSprite.position.y = 2.28;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
