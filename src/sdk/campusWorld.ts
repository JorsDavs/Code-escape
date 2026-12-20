import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCampusGrounds } from '../campus/campusBuilder';
import {
  buildCampusColliders,
  CAMPUS_CONSTANTS,
  CAMPUS_LOT_TRANSFORMS,
  getCampusRoomLabelAt,
  stepCampusWalkMovement,
} from '../campus/campusLayout';
import { buildExtraCampusBuildings } from '../campusBuildings/campusBuildingBuilder';
import { CAMPUS_HIDE_CABINETS, EXTRA_CAMPUS_LOTS } from '../campusBuildings/campusBuildingLayout';
import { LightingPresetId } from '../character/dna';
import { buildCoeBuilding } from '../coe/coeBuilder';
import { buildHouseColliders, BoxCollider, FloorIndex, InteractableSpec } from '../house/layout';
import { buildHorrorHouse } from '../house/houseBuilder';
import { createHouseLighting, HouseLightingRig } from '../house/houseLighting';
import { buildOsasBuilding } from '../osas/osasBuilder';
import { buildPlazaBuilding } from '../plaza/plazaBuilder';

export { createStoryIntroScene } from '../intro/introScene';
export { evaluateIntroFrame, INTRO_TOTAL_SEC } from '../intro/introTimeline';
export { CAMPUS_CONSTANTS, CAMPUS_HIDE_CABINETS, EXTRA_CAMPUS_LOTS };

export interface DebesmscatWorldOptions {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  lightingPreset?: LightingPresetId;
  flicker?: boolean;
  isSoftwareGl?: boolean;
}

export interface DebesmscatCampusWorld {
  group: THREE.Group;
  lightingRig: HouseLightingRig;
  colliders: BoxCollider[];
  hideCabinets: InteractableSpec[];
  spawnPosition: readonly [number, number, number];
  spawnYaw: number;
  playerHeight: number;
  playerRadius: number;
  stepPlayer: (
    currX: number,
    currZ: number,
    currFloor: FloorIndex,
    nextX: number,
    nextZ: number,
    radius?: number
  ) => { x: number; z: number; floor: FloorIndex; floorY: number; onStairs: boolean };
  getRoomLabel: (x: number, z: number, floor: FloorIndex, onStairs?: boolean) => string;
  setLightingPreset: (preset: LightingPresetId) => void;
  setFlicker: (enabled: boolean) => void;
  setFlashlight: (
    enabled: boolean,
    pos?: [number, number, number] | THREE.Vector3,
    lookTarget?: [number, number, number] | THREE.Vector3
  ) => void;
  update: (elapsed: number, delta: number, focusX?: number, focusZ?: number) => void;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

const EMPTY_OPENED = new Set<string>();

export function createDebesmscatCampusWorld(
  options: DebesmscatWorldOptions
): DebesmscatCampusWorld {
  const { scene, renderer } = options;
  const isSoftwareGl = options.isSoftwareGl ?? detectSoftwareWebGL();
  let activePreset: LightingPresetId = options.lightingPreset ?? 'morgue';
  let flickerEnabled = options.flicker ?? true;

  if (renderer.toneMapping === THREE.NoToneMapping) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
  }

  let createdEnvTexture: THREE.Texture | null = null;
  if (!scene.environment) {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    createdEnvTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = createdEnvTexture;
    pmremGenerator.dispose();
  }

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const group = new THREE.Group();
  group.name = 'DEBESMSCAT_Campus_World';
  scene.add(group);

  const lightingRig = createHouseLighting(isSoftwareGl);
  group.add(lightingRig.group);
  lightingRig.configureForMode('campus');
  lightingRig.applyPreset(activePreset, scene);

  const campusRig = buildCampusGrounds(maxAnisotropy, isSoftwareGl);
  group.add(campusRig.group);

  const extraCampusRig = buildExtraCampusBuildings(maxAnisotropy, isSoftwareGl);
  group.add(extraCampusRig.group);

  const plazaRig = buildPlazaBuilding(maxAnisotropy, isSoftwareGl);
  plazaRig.setStandaloneGroundVisible(false);
  plazaRig.setFloorView('all', false);
  plazaRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.plaza.x,
    CAMPUS_LOT_TRANSFORMS.plaza.y,
    CAMPUS_LOT_TRANSFORMS.plaza.z
  );
  plazaRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.plaza.rotY;
  group.add(plazaRig.group);

  const coeRig = buildCoeBuilding(maxAnisotropy, isSoftwareGl);
  coeRig.setStandaloneGroundVisible(false);
  coeRig.setCutaway(false);
  coeRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.coe.x,
    CAMPUS_LOT_TRANSFORMS.coe.y,
    CAMPUS_LOT_TRANSFORMS.coe.z
  );
  coeRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.coe.rotY;
  group.add(coeRig.group);

  const osasRig = buildOsasBuilding(maxAnisotropy, isSoftwareGl);
  osasRig.setStandaloneGroundVisible(false);
  osasRig.setCutaway(false);
  osasRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.osas.x,
    CAMPUS_LOT_TRANSFORMS.osas.y,
    CAMPUS_LOT_TRANSFORMS.osas.z
  );
  osasRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.osas.rotY;
  group.add(osasRig.group);

  const houseRig = buildHorrorHouse(maxAnisotropy, isSoftwareGl, '4');
  houseRig.setStandaloneGroundVisible(false);
  houseRig.setFloorView('all', false);
  houseRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.house.x,
    CAMPUS_LOT_TRANSFORMS.house.y,
    CAMPUS_LOT_TRANSFORMS.house.z
  );
  houseRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.house.rotY;
  group.add(houseRig.group);

  const colliders = buildCampusColliders();
  // Ensure standalone house colliders remain initialized cleanly
  void buildHouseColliders;

  return {
    group,
    lightingRig,
    colliders,
    hideCabinets: CAMPUS_HIDE_CABINETS,
    spawnPosition: CAMPUS_CONSTANTS.spawnPosition,
    spawnYaw: CAMPUS_CONSTANTS.spawnYaw,
    playerHeight: CAMPUS_CONSTANTS.playerHeight,
    playerRadius: CAMPUS_CONSTANTS.playerRadius,
    stepPlayer: (
      currX,
      currZ,
      currFloor,
      nextX,
      nextZ,
      radius = CAMPUS_CONSTANTS.playerRadius
    ) => stepCampusWalkMovement(currX, currZ, currFloor, nextX, nextZ, radius, colliders),
    getRoomLabel: (x, z, floor, onStairs = false) =>
      getCampusRoomLabelAt(x, z, floor, onStairs),
    setLightingPreset: (preset) => {
      activePreset = preset;
      lightingRig.applyPreset(preset, scene);
    },
    setFlicker: (enabled) => {
      flickerEnabled = enabled;
    },
    setFlashlight: (enabled, pos, lookTarget) => {
      lightingRig.flashlight.intensity = enabled && activePreset !== 'daylight' ? 5.6 : 0;
      if (pos) {
        if (Array.isArray(pos)) {
          lightingRig.flashlight.position.set(pos[0], pos[1], pos[2]);
        } else {
          lightingRig.flashlight.position.copy(pos);
        }
      }
      if (lookTarget) {
        if (Array.isArray(lookTarget)) {
          lightingRig.flashlight.target.position.set(
            lookTarget[0],
            lookTarget[1],
            lookTarget[2]
          );
        } else {
          lightingRig.flashlight.target.position.copy(lookTarget);
        }
      }
    },
    update: (elapsed, delta, focusX = 0, focusZ = 90) => {
      const isNight = activePreset !== 'daylight';
      lightingRig.updateFlicker(elapsed, flickerEnabled, activePreset);
      campusRig.update(elapsed, isNight, flickerEnabled);
      extraCampusRig.update(elapsed, flickerEnabled, isNight, focusX, focusZ);

      const nearPlaza =
        Math.hypot(
          focusX - CAMPUS_LOT_TRANSFORMS.plaza.x,
          focusZ - CAMPUS_LOT_TRANSFORMS.plaza.z
        ) < 58;
      const nearCoe =
        Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.coe.x, focusZ - CAMPUS_LOT_TRANSFORMS.coe.z) < 58;
      const nearOsas =
        Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.osas.x, focusZ - CAMPUS_LOT_TRANSFORMS.osas.z) <
        58;

      plazaRig.update(elapsed, flickerEnabled, isNight, nearPlaza);
      coeRig.update(elapsed, flickerEnabled, isNight, nearCoe);
      osasRig.update(elapsed, flickerEnabled, isNight, nearOsas);
      houseRig.update(
        elapsed,
        delta,
        flickerEnabled,
        {
          openedIds: EMPTY_OPENED,
          hidingId: null,
          nearbyId: null,
          walkedInId: null,
          exitUnlocked: true,
        },
        isNight
      );
    },
    dispose: () => {
      scene.remove(group);
      group.remove(lightingRig.group);
      campusRig.dispose();
      extraCampusRig.dispose();
      plazaRig.dispose();
      coeRig.dispose();
      osasRig.dispose();
      houseRig.dispose();
      if (createdEnvTexture) {
        if (scene.environment === createdEnvTexture) {
          scene.environment = null;
        }
        createdEnvTexture.dispose();
      }
    },
  };
}
