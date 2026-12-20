import * as THREE from 'three';
import { LightingPresetId } from './dna';

export interface HorrorLightingRig {
  group: THREE.Group;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  underLight: THREE.PointLight;
  applyPreset: (preset: LightingPresetId, scene: THREE.Scene) => void;
  updateFlicker: (elapsed: number, enabled: boolean, preset: LightingPresetId) => void;
}

const PRESET_CONFIG: Record<
  LightingPresetId,
  {
    bgHex: number;
    fogDensity: number;
    keyColor: number;
    keyBaseIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimBaseIntensity: number;
    underColor: number;
    underBaseIntensity: number;
    keyPos: [number, number, number];
  }
> = {
  daylight: {
    bgHex: 0x3f8ae4,
    fogDensity: 0.015,
    keyColor: 0xfff5de,
    keyBaseIntensity: 2.4,
    hemiSky: 0x9cd0ff,
    hemiGround: 0x4b6336,
    hemiIntensity: 1.0,
    rimColor: 0xffe4b5,
    rimBaseIntensity: 1.5,
    underColor: 0x8ea47a,
    underBaseIntensity: 0.6,
    keyPos: [2.1, 4.4, 2.2],
  },
  morgue: {
    bgHex: 0x040508,
    fogDensity: 0.145,
    keyColor: 0xc8dcf0,
    keyBaseIntensity: 2.15,
    hemiSky: 0x364a5e,
    hemiGround: 0x0c0a09,
    hemiIntensity: 0.42,
    rimColor: 0x9e1616,
    rimBaseIntensity: 3.4,
    underColor: 0x6b1414,
    underBaseIntensity: 1.05,
    keyPos: [2.1, 4.4, 2.2],
  },
  ritual: {
    bgHex: 0x070304,
    fogDensity: 0.155,
    keyColor: 0xd96e59,
    keyBaseIntensity: 2.0,
    hemiSky: 0x451818,
    hemiGround: 0x0d0606,
    hemiIntensity: 0.42,
    rimColor: 0xd11e15,
    rimBaseIntensity: 3.8,
    underColor: 0xa61414,
    underBaseIntensity: 1.4,
    keyPos: [-2.1, 3.6, 2.2],
  },
  flashlight: {
    bgHex: 0x030405,
    fogDensity: 0.175,
    keyColor: 0xffedd1,
    keyBaseIntensity: 3.25,
    hemiSky: 0x18212b,
    hemiGround: 0x060608,
    hemiIntensity: 0.26,
    rimColor: 0x3f5e7a,
    rimBaseIntensity: 2.1,
    underColor: 0x4d3f2e,
    underBaseIntensity: 0.4,
    keyPos: [0.4, 1.85, 3.4],
  },
};

export function createHorrorLighting(isSoftwareGl: boolean): HorrorLightingRig {
  const group = new THREE.Group();
  group.name = 'HorrorLightingRig';

  const keyLight = new THREE.DirectionalLight(0xd6e6f5, 2.3);
  keyLight.position.set(2.2, 4.2, 2.4);
  keyLight.target.position.set(0, 1.0, 0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  const d = 2.4;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);
  group.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight(0x4b627a, 0x161412, 0.62);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x8d1b1b, 2.8);
  rimLight.position.set(-2.4, 2.8, -3.2);
  rimLight.target.position.set(0, 1.1, 0);
  group.add(rimLight);
  group.add(rimLight.target);

  const underLight = new THREE.PointLight(0x3b6378, 0.75, 5, 2);
  underLight.position.set(0, 0.45, 1.35);
  group.add(underLight);

  const applyPreset = (preset: LightingPresetId, scene: THREE.Scene) => {
    const cfg = PRESET_CONFIG[preset];
    scene.background = new THREE.Color(cfg.bgHex);
    scene.fog = new THREE.FogExp2(cfg.bgHex, cfg.fogDensity);

    keyLight.color.setHex(cfg.keyColor);
    keyLight.intensity = cfg.keyBaseIntensity;
    keyLight.position.set(cfg.keyPos[0], cfg.keyPos[1], cfg.keyPos[2]);

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    rimLight.color.setHex(cfg.rimColor);
    rimLight.intensity = cfg.rimBaseIntensity;

    underLight.color.setHex(cfg.underColor);
    underLight.intensity = cfg.underBaseIntensity;
  };

  const updateFlicker = (elapsed: number, enabled: boolean, preset: LightingPresetId) => {
    const cfg = PRESET_CONFIG[preset];
    if (!enabled) {
      keyLight.intensity = cfg.keyBaseIntensity;
      underLight.intensity = cfg.underBaseIntensity;
      return;
    }

    // Realistic dying fluorescent / failing flashlight stutter
    const wave =
      Math.sin(elapsed * 23.0) * 0.35 +
      Math.sin(elapsed * 47.0) * 0.25 +
      Math.cos(elapsed * 7.3) * 0.4;
    const blackout = wave < -0.58 ? 0.14 : 0.72 + Math.max(0, wave) * 0.32;
    keyLight.intensity = cfg.keyBaseIntensity * blackout;
    underLight.intensity = cfg.underBaseIntensity * (0.65 + blackout * 0.45);
  };

  return {
    group,
    keyLight,
    hemiLight,
    rimLight,
    underLight,
    applyPreset,
    updateFlicker,
  };
}
