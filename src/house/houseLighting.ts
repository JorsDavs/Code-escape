import * as THREE from 'three';
import { LightingPresetId } from '../character/dna';
import { evaluateFlickerChannel } from '../lighting/flickerPattern';

export interface HouseLightingRig {
  group: THREE.Group;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  flashlight: THREE.SpotLight;
  flashlightFill: THREE.PointLight;
  applyPreset: (preset: LightingPresetId, scene: THREE.Scene) => void;
  configureForMode: (mode: 'campus' | 'plaza' | 'coe' | 'osas' | 'house') => void;
  updateAltitudeFog: (cameraY: number) => void;
  updateFlicker: (
    elapsed: number,
    enabled: boolean,
    preset: LightingPresetId,
    focusX?: number,
    focusZ?: number
  ) => void;
}

const PRESET_CONFIG: Record<
  LightingPresetId,
  {
    bgHex: number;
    fogDensity: number;
    campusFogDensity: number;
    envIntensity: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    roomBulbColor: number;
    roomBulbIntensity: number;
    exitColor: number;
    exitIntensity: number;
  }
> = {
  daylight: {
    bgHex: 0x3f8ae4,
    fogDensity: 0.00085,
    campusFogDensity: 0.00085,
    envIntensity: 0.38,
    keyColor: 0xfff5de,
    keyIntensity: 2.35,
    hemiSky: 0x9cd0ff,
    hemiGround: 0x4b6336,
    hemiIntensity: 1.05,
    roomBulbColor: 0xf8fafc,
    roomBulbIntensity: 1.4,
    exitColor: 0x22c55e,
    exitIntensity: 0.4,
  },
  morgue: {
    bgHex: 0x020306,
    fogDensity: 0.048,
    campusFogDensity: 0.025,
    envIntensity: 0.02,
    keyColor: 0x5c7394,
    keyIntensity: 0.2,
    hemiSky: 0x0d1522,
    hemiGround: 0x020203,
    hemiIntensity: 0.075,
    roomBulbColor: 0xd9ecd9,
    roomBulbIntensity: 0.55,
    exitColor: 0xef4444,
    exitIntensity: 2.2,
  },
  ritual: {
    bgHex: 0x040102,
    fogDensity: 0.052,
    campusFogDensity: 0.027,
    envIntensity: 0.018,
    keyColor: 0x8a2c24,
    keyIntensity: 0.22,
    hemiSky: 0x220a0a,
    hemiGround: 0x030101,
    hemiIntensity: 0.065,
    roomBulbColor: 0xf87171,
    roomBulbIntensity: 0.65,
    exitColor: 0xff2b2b,
    exitIntensity: 2.6,
  },
  flashlight: {
    bgHex: 0x010103,
    fogDensity: 0.058,
    campusFogDensity: 0.032,
    envIntensity: 0.01,
    keyColor: 0x38465a,
    keyIntensity: 0.1,
    hemiSky: 0x080c12,
    hemiGround: 0x010102,
    hemiIntensity: 0.035,
    roomBulbColor: 0xffc78c,
    roomBulbIntensity: 0.3,
    exitColor: 0xdc2626,
    exitIntensity: 1.8,
  },
};

export function createHouseLighting(isSoftwareGl: boolean): HouseLightingRig {
  const group = new THREE.Group();
  group.name = 'HouseLightingRig';

  let currentMode: 'campus' | 'plaza' | 'coe' | 'osas' | 'house' = 'campus';
  let currentPreset: LightingPresetId = 'morgue';
  let activeScene: THREE.Scene | null = null;
  let lastCameraY = 12;

  // Wide moonlight / storm directional light spanning 3-story house & campus
  const keyLight = new THREE.DirectionalLight(0x9fb8d4, 1.15);
  keyLight.position.set(9.5, 16.5, 10.5);
  keyLight.target.position.set(0, 3.5, 0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  const d = 10.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);
  group.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight(0x364d63, 0x0b0a09, 0.52);
  group.add(hemiLight);

  const houseLightsGroup = new THREE.Group();
  houseLightsGroup.name = 'HouseSpecificLights';
  group.add(houseLightsGroup);

  // 5 strategic unshadowed point lights illuminating 3F, 2F, 1F, CRT, and EXIT
  const floor3Light = new THREE.PointLight(0xffe4b5, 2.2, 13.5, 1.5);
  floor3Light.position.set(-1.4, 8.2, -1.6);
  houseLightsGroup.add(floor3Light);

  const study3CrtLight = new THREE.PointLight(0x2dd4bf, 1.9, 8.5, 1.6);
  study3CrtLight.position.set(4.1, 7.55, -3.5);
  houseLightsGroup.add(study3CrtLight);

  const floor2Light = new THREE.PointLight(0xffe4b5, 2.2, 14.0, 1.5);
  floor2Light.position.set(0.0, 5.2, -0.5);
  houseLightsGroup.add(floor2Light);

  const floor1Light = new THREE.PointLight(0xffe4b5, 2.1, 13.5, 1.5);
  floor1Light.position.set(0.0, 2.35, -0.4);
  houseLightsGroup.add(floor1Light);

  const exit1Light = new THREE.PointLight(0xdc2626, 3.8, 7.5, 1.7);
  exit1Light.position.set(0, 2.3, 4.8);
  houseLightsGroup.add(exit1Light);

  // Flickering amber roadside streetlamps casting eerie glow over power poles, yard leaves & porch
  const yardPoleLight = new THREE.PointLight(0xff9f43, 4.6, 16.5, 1.45);
  yardPoleLight.position.set(-4.4, 5.6, 10.6);
  houseLightsGroup.add(yardPoleLight);

  const yardPoleRightLight = new THREE.PointLight(0xff9f43, 3.2, 15.0, 1.45);
  yardPoleRightLight.position.set(4.4, 5.6, 10.6);
  houseLightsGroup.add(yardPoleRightLight);

  // Haunted campus road, gate, roundabout & 3F House exterior lamp nodes pooled into just 4 active PointLights
  const campusLightsGroup = new THREE.Group();
  campusLightsGroup.name = 'CampusSpookyLights';
  group.add(campusLightsGroup);

  interface CampusLampNode {
    x: number;
    y: number;
    z: number;
    color: number;
    baseIntensity: number;
    distance: number;
    decay: number;
    phase: 'a' | 'b' | 'red';
  }
  const CAMPUS_LAMP_NODES: CampusLampNode[] = [
    { x: 0, y: 5.8, z: 179, color: 0xff7b1c, baseIntensity: 2.2, distance: 18, decay: 1.55, phase: 'a' },
    { x: -3.2, y: 6.0, z: 144, color: 0xff9436, baseIntensity: 1.8, distance: 16, decay: 1.6, phase: 'b' },
    { x: 3.2, y: 6.0, z: 108, color: 0xff9436, baseIntensity: 1.8, distance: 16, decay: 1.6, phase: 'a' },
    { x: -3.2, y: 6.0, z: 66, color: 0xff9436, baseIntensity: 1.7, distance: 16, decay: 1.6, phase: 'b' },
    { x: 0, y: 5.6, z: 34, color: 0xef2323, baseIntensity: 2.4, distance: 22, decay: 1.55, phase: 'red' },
    { x: 57, y: 4.8, z: -18, color: 0xdc2626, baseIntensity: 1.6, distance: 16, decay: 1.6, phase: 'a' },
    { x: 36, y: 4.2, z: 117, color: 0x9a3412, baseIntensity: 1.4, distance: 14, decay: 1.65, phase: 'b' },
    // 3F House porch, yard & interior CRT glow (world coordinates matching HOUSE_LOT [42, 0.16, 108], rotY=PI)
    { x: 46.4, y: 5.76, z: 97.4, color: 0xff9f43, baseIntensity: 2.4, distance: 16, decay: 1.5, phase: 'b' },
    { x: 37.6, y: 5.76, z: 97.4, color: 0xff9f43, baseIntensity: 1.8, distance: 15, decay: 1.5, phase: 'a' },
    { x: 42.0, y: 2.46, z: 103.2, color: 0xdc2626, baseIntensity: 2.2, distance: 9, decay: 1.65, phase: 'b' },
    { x: 37.9, y: 7.71, z: 111.5, color: 0x2dd4bf, baseIntensity: 1.8, distance: 10, decay: 1.6, phase: 'a' },
  ];
  const CAMPUS_LAMP_POOL_SIZE = 4;
  const campusLampPool = Array.from({ length: CAMPUS_LAMP_POOL_SIZE }, () => {
    const pt = new THREE.PointLight(0xff9436, 0, 18, 1.55);
    campusLightsGroup.add(pt);
    return pt;
  });
  const bestLampIndices = [-1, -1, -1, -1];
  const bestLampDistSq = [Infinity, Infinity, Infinity, Infinity];
  let lastFocusX = 0;
  let lastFocusZ = 180;

  // Player handheld tactical flashlight (high-contrast beam for dark night campus)
  const flashlight = new THREE.SpotLight(0xfff3d4, 0, 48, Math.PI / 3.8, 0.52, 0.9);
  flashlight.position.set(0, 7.6, 0);
  flashlight.target.position.set(0, 7.5, 1);
  group.add(flashlight);
  group.add(flashlight.target);

  // Subtle close-range bounce fill when flashlight is ON so locks, keys, and desks read cleanly
  const flashlightFill = new THREE.PointLight(0xffeed0, 0, 10.5, 1.45);
  flashlightFill.position.set(0, 7.6, 0);
  group.add(flashlightFill);

  const computeCampusDensity = (baseDensity: number, cameraY: number) => {
    if (currentPreset === 'daylight' || cameraY <= 22) return baseDensity;
    // Lift fog gently at high aerial overview altitudes so Inspector remains readable
    const scale = Math.max(0.11, 18 / Math.max(18, cameraY));
    return Math.max(0.0022, baseDensity * scale);
  };

  const syncFogAndLights = () => {
    const cfg = PRESET_CONFIG[currentPreset];
    if (activeScene) {
      activeScene.background = new THREE.Color(cfg.bgHex);
      activeScene.environmentIntensity = cfg.envIntensity;
      const density =
        currentMode === 'campus'
          ? computeCampusDensity(cfg.campusFogDensity, lastCameraY)
          : cfg.fogDensity;
      activeScene.fog = new THREE.FogExp2(cfg.bgHex, density);
    }

    keyLight.color.setHex(cfg.keyColor);
    keyLight.intensity =
      currentMode === 'campus' && currentPreset !== 'daylight'
        ? cfg.keyIntensity * 0.96
        : cfg.keyIntensity;

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity =
      currentMode === 'campus' && currentPreset !== 'daylight'
        ? cfg.hemiIntensity * 0.88
        : cfg.hemiIntensity;

    floor3Light.color.setHex(cfg.roomBulbColor);
    floor2Light.color.setHex(cfg.roomBulbColor);
    floor1Light.color.setHex(cfg.roomBulbColor);
    floor3Light.intensity = cfg.roomBulbIntensity;
    floor2Light.intensity = cfg.roomBulbIntensity;
    floor1Light.intensity = cfg.roomBulbIntensity * 0.95;

    exit1Light.color.setHex(cfg.exitColor);
    exit1Light.intensity = cfg.exitIntensity;
    campusLightsGroup.visible = currentMode === 'campus' && currentPreset !== 'daylight';
  };

  const updateAltitudeFog = (cameraY: number) => {
    lastCameraY = cameraY;
    if (
      activeScene &&
      currentMode === 'campus' &&
      currentPreset !== 'daylight' &&
      activeScene.fog instanceof THREE.FogExp2
    ) {
      activeScene.fog.density = computeCampusDensity(
        PRESET_CONFIG[currentPreset].campusFogDensity,
        cameraY
      );
    }
  };

  const applyPreset = (preset: LightingPresetId, scene: THREE.Scene) => {
    currentPreset = preset;
    activeScene = scene;
    syncFogAndLights();
  };

  const updateCampusLampPool = (
    focusX: number,
    focusZ: number,
    campusNight: boolean,
    enabled: boolean,
    preset: LightingPresetId,
    blackoutA: number,
    blackoutB: number
  ) => {
    if (currentMode !== 'campus' || !campusNight) {
      for (let p = 0; p < CAMPUS_LAMP_POOL_SIZE; p++) {
        campusLampPool[p].intensity = 0;
      }
      return;
    }

    bestLampIndices[0] = bestLampIndices[1] = bestLampIndices[2] = bestLampIndices[3] = -1;
    bestLampDistSq[0] = bestLampDistSq[1] = bestLampDistSq[2] = bestLampDistSq[3] = Infinity;
    for (let i = 0; i < CAMPUS_LAMP_NODES.length; i++) {
      const n = CAMPUS_LAMP_NODES[i];
      const dx = n.x - focusX;
      const dz = n.z - focusZ;
      const d2 = dx * dx + dz * dz;
      if (d2 >= bestLampDistSq[CAMPUS_LAMP_POOL_SIZE - 1]) continue;
      let slot = CAMPUS_LAMP_POOL_SIZE - 1;
      while (slot > 0 && d2 < bestLampDistSq[slot - 1]) {
        bestLampDistSq[slot] = bestLampDistSq[slot - 1];
        bestLampIndices[slot] = bestLampIndices[slot - 1];
        slot--;
      }
      bestLampDistSq[slot] = d2;
      bestLampIndices[slot] = i;
    }

    for (let p = 0; p < CAMPUS_LAMP_POOL_SIZE; p++) {
      const pt = campusLampPool[p];
      const idx = bestLampIndices[p];
      if (idx < 0 || bestLampDistSq[p] > 95 * 95) {
        pt.intensity = 0;
        continue;
      }
      const n = CAMPUS_LAMP_NODES[idx];
      pt.position.set(n.x, n.y, n.z);
      pt.color.setHex(n.color);
      pt.distance = n.distance;
      pt.decay = n.decay;
      if (!enabled) {
        pt.intensity = n.baseIntensity;
      } else if (n.phase === 'red') {
        pt.intensity =
          preset === 'ritual' ? 3.2 * blackoutB : n.baseIntensity * (0.45 + blackoutB * 0.55);
      } else if (n.phase === 'a') {
        pt.intensity = n.baseIntensity * (0.28 + blackoutA * 0.74);
      } else {
        pt.intensity = n.baseIntensity * (0.24 + blackoutB * 0.78);
      }
    }
  };

  const updateFlicker = (
    elapsed: number,
    enabled: boolean,
    preset: LightingPresetId,
    focusX?: number,
    focusZ?: number
  ) => {
    if (focusX !== undefined) lastFocusX = focusX;
    if (focusZ !== undefined) lastFocusZ = focusZ;
    const cfg = PRESET_CONFIG[preset];
    const baseLeftYard = preset === 'daylight' ? 0 : preset === 'flashlight' ? 2.8 : 4.6;
    const baseRightYard = preset === 'daylight' ? 0 : preset === 'flashlight' ? 2.0 : 3.2;
    const campusNight = preset !== 'daylight';
    if (!enabled) {
      if (activeScene && activeScene.background instanceof THREE.Color) {
        activeScene.background.setHex(cfg.bgHex);
      }
      keyLight.intensity =
        currentMode === 'campus' && campusNight ? cfg.keyIntensity * 0.96 : cfg.keyIntensity;
      floor3Light.intensity = cfg.roomBulbIntensity;
      floor2Light.intensity = cfg.roomBulbIntensity;
      floor1Light.intensity = cfg.roomBulbIntensity * 0.95;
      exit1Light.intensity = cfg.exitIntensity;
      yardPoleLight.intensity = baseLeftYard;
      yardPoleRightLight.intensity = baseRightYard;
      updateCampusLampPool(lastFocusX, lastFocusZ, campusNight, false, preset, 1, 1);
      return;
    }

    const waveA =
      Math.sin(elapsed * 23.0) * 0.35 +
      Math.sin(elapsed * 47.0) * 0.25 +
      Math.cos(elapsed * 7.3) * 0.4;
    const waveB = Math.sin(elapsed * 19.0 + 1.4) * 0.45 + Math.cos(elapsed * 37.0) * 0.35;
    const blackoutA = waveA < -0.52 ? 0.08 : 0.65 + Math.max(0, waveA) * 0.32;
    const blackoutB = waveB < -0.42 ? 0.1 : 0.68 + Math.max(0, waveB) * 0.28;

    const fl3 = evaluateFlickerChannel(elapsed, 0, true, campusNight);
    const fl2 = evaluateFlickerChannel(elapsed, 1, true, campusNight);
    const fl1 = evaluateFlickerChannel(elapsed, 2, true, campusNight);
    floor3Light.intensity = cfg.roomBulbIntensity * (fl3.isOn ? fl3.factor : 0.02);
    floor2Light.intensity = cfg.roomBulbIntensity * (fl2.isOn ? fl2.factor : 0.02);
    floor1Light.intensity = cfg.roomBulbIntensity * 0.9 * (fl1.isOn ? fl1.factor : 0.02);
    exit1Light.intensity = cfg.exitIntensity * (0.6 + blackoutB * 0.4);
    yardPoleLight.intensity = baseLeftYard * 0.45 * (0.3 + blackoutB * 0.7);
    yardPoleRightLight.intensity = baseRightYard * 0.45 * (0.32 + blackoutA * 0.68);
    if (campusNight) {
      updateCampusLampPool(lastFocusX, lastFocusZ, campusNight, true, preset, blackoutA, blackoutB);

      // Subtle distant storm sheet-lightning strobe every ~12.6s in Campus Night mode
      if (currentMode === 'campus') {
        const cycle = elapsed % 12.6;
        const lightning =
          (cycle > 11.4 && cycle < 11.53) || (cycle > 11.67 && cycle < 11.79);
        keyLight.intensity = cfg.keyIntensity * (lightning ? 2.4 : 0.96);
        if (activeScene && activeScene.background instanceof THREE.Color) {
          activeScene.background.setHex(lightning ? 0x0d1522 : cfg.bgHex);
        }
      }
    }
  };

  const configureForMode = (mode: 'campus' | 'plaza' | 'coe' | 'osas' | 'house') => {
    currentMode = mode;
    if (mode === 'campus') {
      // Hide standalone 3F House lights in campus mode; nearest exterior/CRT nodes are served by campusLampPool
      houseLightsGroup.visible = false;
      houseLightsGroup.position.set(42, 0.16, 108);
      houseLightsGroup.rotation.y = Math.PI;

      keyLight.position.set(86, 138, 112);
      keyLight.target.position.set(0, 2, 22);
      keyLight.shadow.camera.left = -165;
      keyLight.shadow.camera.right = 165;
      keyLight.shadow.camera.top = 185;
      keyLight.shadow.camera.bottom = -185;
      keyLight.shadow.camera.far = 360;
      keyLight.shadow.camera.updateProjectionMatrix();
    } else {
      houseLightsGroup.visible = mode === 'house';
      houseLightsGroup.position.set(0, 0, 0);
      houseLightsGroup.rotation.y = 0;

      const frustum = mode === 'plaza' ? 24 : mode === 'coe' || mode === 'osas' ? 18 : 10.5;
      keyLight.position.set(
        mode === 'house' ? 9.5 : 16,
        mode === 'house' ? 16.5 : 26,
        mode === 'house' ? 10.5 : 18
      );
      keyLight.target.position.set(0, mode === 'house' ? 3.5 : 2.0, 0);
      keyLight.shadow.camera.left = -frustum;
      keyLight.shadow.camera.right = frustum;
      keyLight.shadow.camera.top = frustum;
      keyLight.shadow.camera.bottom = -frustum;
      keyLight.shadow.camera.far = mode === 'house' ? 36 : 64;
      keyLight.shadow.camera.updateProjectionMatrix();
    }
    syncFogAndLights();
  };

  return {
    group,
    keyLight,
    hemiLight,
    flashlight,
    flashlightFill,
    applyPreset,
    configureForMode,
    updateAltitudeFog,
    updateFlicker,
  };
}
