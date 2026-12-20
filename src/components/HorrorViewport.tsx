import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LightingPresetId } from '../character/dna';
import {
  captureViewportPNG,
  exportCharacterGLB,
  exportCharacterOBJ,
} from '../character/exporter';
import { buildHorrorHouse, HorrorHouseRig } from '../house/houseBuilder';
import { createHouseLighting, HouseLightingRig } from '../house/houseLighting';
import {
  buildHouseColliders,
  FloorFilterId,
  FloorIndex,
  getRoomLabelAt,
  getWalkedInHidingSpot,
  HOUSE_CONSTANTS,
  HOUSE_INTERACTABLES,
  InteractableSpec,
  ROOM_VIEWS,
  RoomId,
  stepWalkMovement,
} from '../house/layout';
import { buildCoeBuilding, OsasStyleBuildingRig } from '../coe/coeBuilder';
import {
  buildCoeColliders,
  COE_CAMERA_VIEWS,
  COE_CONSTANTS,
  CoeCameraId,
  getCoeRoomLabelAt,
  stepCoeWalkMovement,
} from '../coe/coeLayout';
import { buildOsasBuilding, OsasBuildingRig } from '../osas/osasBuilder';
import {
  buildOsasColliders,
  getOsasRoomLabelAt,
  OSAS_CAMERA_VIEWS,
  OSAS_CONSTANTS,
  OsasCameraId,
  stepOsasWalkMovement,
} from '../osas/osasLayout';
import { buildPlazaBuilding, PlazaBuildingRig } from '../plaza/plazaBuilder';
import {
  buildPlazaColliders,
  getPlazaRoomLabelAt,
  PLAZA_CAMERA_VIEWS,
  PLAZA_CONSTANTS,
  PlazaCameraId,
  stepPlazaWalkMovement,
} from '../plaza/plazaLayout';

import { buildCampusGrounds, CampusGroundsRig } from '../campus/campusBuilder';
import {
  buildCampusInteractables,
  CampusInteractablesRig,
} from '../campus/campusInteractablesBuilder';
import { CAMPUS_HIDE_CABINETS } from '../campusBuildings/campusBuildingLayout';
import {
  buildExtraCampusBuildings,
  ExtraCampusBuildingsRig,
} from '../campusBuildings/campusBuildingBuilder';
import {
  buildCampusColliders,
  CAMPUS_CAMERA_VIEWS,
  CAMPUS_CONSTANTS,
  CAMPUS_LOT_TRANSFORMS,
  CAMPUS_ROAD_BOUNDS,
  CampusCameraId,
  CampusLockState,
  getCampusRoomLabelAt,
  stepCampusWalkMovement,
} from '../campus/campusLayout';
import type { BagItemKind, CampusInteractPrompt } from '../game/codeEscapeEngine';
import { findNearestCampusPrompt } from '../game/codeEscapeEngine';
import {
  DIFFICULTY_PRESETS,
  DifficultyId,
  stepBattery,
  stepStamina,
} from '../game/survivalRules';
import { mapScreenDeltaToLocal } from '../game/mobileViewport';
import { horrorAudio } from '../audio/horrorAudio';
import {
  createInitialMonsterState,
  MonsterAiState,
  notifyMonsterNoise,
  SAFE_CHECKPOINT_SPAWN,
  stepMonsterAi,
} from '../game/monsterAi';
import { buildHollowKeeper, HollowKeeperRig } from '../monster/hollowKeeperBuilder';
import {
  buildFirstPersonFlashlight,
  FirstPersonFlashlightRig,
} from '../monster/playerHandBuilder';
import { buildTeammateAvatar, TeammateAvatarRig } from '../monster/teammateAvatarBuilder';
import type { CoopMonsterSnapshot, CoopPlayerState } from '../network/coopProtocol';
import { canRevivePlayer, selectVisibleRemotePlayers } from '../network/courseServerRules';

export interface TouchWalkInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
}

export type ViewportMode = 'inspector' | 'walk';
export type BuildingMode = 'campus' | 'plaza' | 'coe' | 'osas' | 'house';
export type AnyCameraId =
  | RoomId
  | OsasCameraId
  | CoeCameraId
  | PlazaCameraId
  | CampusCameraId;

export interface HorrorViewportHandle {
  exportGLB: () => Promise<void>;
  exportOBJ: () => void;
  capturePNG: () => void;
  resetWalkSpawn: (targetBuilding?: BuildingMode) => void;
  triggerMonsterNoise: (x: number, z: number, severity: 'soft' | 'loud') => void;
  respawnAtCheckpoint: () => void;
  resetMonster: () => void;
  syncRemoteMonster: (snapshot: CoopMonsterSnapshot) => void;
  getMonsterSnapshot: () => CoopMonsterSnapshot;
  setBatteryLevel: (val: number) => void;
  resetSurvivalMeters: () => void;
  triggerInteract: () => void;
  triggerToggleHide: () => void;
}

interface HorrorViewportProps {
  buildingMode: BuildingMode;
  mode: ViewportMode;
  lighting: LightingPresetId;
  flicker: boolean;
  floorFilter: FloorFilterId;
  roofCutaway: boolean;
  flashlightOn: boolean;
  cameraPreset: AnyCameraId;
  cameraRequestNonce: number;
  openedIds: string[];
  activeHidingSpot: InteractableSpec | null;
  exitUnlocked: boolean;
  studyDigit: string;
  keypadOpen: boolean;
  escaped: boolean;
  inputFrozen?: boolean;
  difficulty?: DifficultyId;
  localDowned?: boolean;
  rotatedLandscape?: boolean;
  touchInputRef?: React.MutableRefObject<TouchWalkInput>;
  campusLockState?: CampusLockState;
  collectedBagItems?: ReadonlySet<BagItemKind>;
  collectedClueIds?: ReadonlySet<string>;
  collectedKeyIds?: ReadonlySet<string>;
  solvedChallengeIds?: ReadonlySet<string>;
  collectedBatteryIds?: ReadonlySet<string>;
  flippedBreakerIds?: ReadonlySet<string>;
  coopActive?: boolean;
  coopIsHost?: boolean;
  coopPlayerId?: string | null;
  coopTeamId?: string | null;
  remotePlayers?: CoopPlayerState[];
  remoteMonster?: CoopMonsterSnapshot | null;
  onSceneStats?: (stats: { triangles: number }) => void;
  onWalkStatusChange?: (status: {
    currentRoom: string;
    activeFloor: FloorIndex;
    nearbyInteractable: InteractableSpec | null;
    walkedInSpot: InteractableSpec | null;
    escaped: boolean;
  }) => void;
  onInteract?: (item: InteractableSpec) => void;
  onToggleHide?: (item: InteractableSpec | null) => void;
  onCampusPromptChange?: (prompt: CampusInteractPrompt | null) => void;
  onCampusInteract?: (prompt: CampusInteractPrompt) => void;
  onMonsterThreat?: (threat: number, chasing: boolean) => void;
  onMonsterCapture?: () => void;
  onStaminaChange?: (stamina: number, exhausted: boolean) => void;
  onBatteryChange?: (battery: number) => void;
  onReviveTeammatePrompt?: (teammate: { id: string; name: string } | null) => void;
  onReviveTeammate?: (playerId: string, name: string) => void;
  onLocalPose?: (pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    floor: FloorIndex;
    flashlightOn: boolean;
    moving: boolean;
    downed?: boolean;
  }) => void;
  onMonsterBroadcast?: (snapshot: CoopMonsterSnapshot) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

function getCameraGoalForRoom(
  id: AnyCameraId,
  floorFilter: FloorFilterId,
  buildingMode: BuildingMode
): CameraGoal {
  if (buildingMode === 'campus') {
    const foundCampus = CAMPUS_CAMERA_VIEWS.find((v) => v.id === id) ?? CAMPUS_CAMERA_VIEWS[0];
    return {
      position: new THREE.Vector3(...foundCampus.position),
      target: new THREE.Vector3(...foundCampus.target),
    };
  }
  if (buildingMode === 'plaza') {
    if (id === 'plaza-front' && floorFilter === '1') {
      return {
        position: new THREE.Vector3(7.0, 5.4, 9.2),
        target: new THREE.Vector3(-1.2, 4.4, 1.2),
      };
    }
    if (id === 'plaza-front' && floorFilter === '0') {
      return {
        position: new THREE.Vector3(4.5, 2.6, 17.5),
        target: new THREE.Vector3(0.0, 1.8, 0.5),
      };
    }
    const foundPlaza = PLAZA_CAMERA_VIEWS.find((v) => v.id === id) ?? PLAZA_CAMERA_VIEWS[0];
    return {
      position: new THREE.Vector3(...foundPlaza.position),
      target: new THREE.Vector3(...foundPlaza.target),
    };
  }
  if (buildingMode === 'coe') {
    const foundCoe = COE_CAMERA_VIEWS.find((v) => v.id === id) ?? COE_CAMERA_VIEWS[0];
    return {
      position: new THREE.Vector3(...foundCoe.position),
      target: new THREE.Vector3(...foundCoe.target),
    };
  }
  if (buildingMode === 'osas') {
    const foundOsas = OSAS_CAMERA_VIEWS.find((v) => v.id === id) ?? OSAS_CAMERA_VIEWS[0];
    return {
      position: new THREE.Vector3(...foundOsas.position),
      target: new THREE.Vector3(...foundOsas.target),
    };
  }
  if (id === 'overview') {
    if (floorFilter === '2') {
      return {
        position: new THREE.Vector3(9.4, 11.4, 9.6),
        target: new THREE.Vector3(0.0, 6.2, 0.0),
      };
    }
    if (floorFilter === '1') {
      return {
        position: new THREE.Vector3(9.4, 8.4, 9.6),
        target: new THREE.Vector3(0.0, 3.2, 0.0),
      };
    }
    if (floorFilter === '0') {
      return {
        position: new THREE.Vector3(9.4, 5.4, 9.6),
        target: new THREE.Vector3(0.0, 0.2, 0.0),
      };
    }
  }
  const found = ROOM_VIEWS.find((r) => r.id === id) ?? ROOM_VIEWS[0];
  return {
    position: new THREE.Vector3(...found.position),
    target: new THREE.Vector3(...found.target),
  };
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _toItem = new THREE.Vector3();
const _hidePos = new THREE.Vector3();
const _hideLook = new THREE.Vector3();

export const HorrorViewport = forwardRef<HorrorViewportHandle, HorrorViewportProps>(
  function HorrorViewport(
    {
      buildingMode,
      mode,
      lighting,
      flicker,
      floorFilter,
      roofCutaway,
      flashlightOn,
      cameraPreset,
      cameraRequestNonce,
      openedIds,
      activeHidingSpot,
      exitUnlocked,
      studyDigit,
      keypadOpen,
      escaped,
      inputFrozen = false,
      difficulty = 'normal',
      localDowned = false,
      rotatedLandscape = false,
      touchInputRef,
      campusLockState,
      collectedBagItems,
      collectedClueIds,
      collectedKeyIds,
      solvedChallengeIds,
      collectedBatteryIds,
      flippedBreakerIds,
      coopActive = false,
      coopIsHost = true,
      coopPlayerId = null,
      coopTeamId = null,
      remotePlayers,
      remoteMonster = null,
      onSceneStats,
      onWalkStatusChange,
      onInteract,
      onToggleHide,
      onCampusPromptChange,
      onCampusInteract,
      onMonsterThreat,
      onMonsterCapture,
      onStaminaChange,
      onBatteryChange,
      onReviveTeammatePrompt,
      onReviveTeammate,
      onLocalPose,
      onMonsterBroadcast,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const buildingRef = useRef<BuildingMode>(buildingMode);
    buildingRef.current = buildingMode;
    const modeRef = useRef(mode);
    modeRef.current = mode;
    const lightingRef = useRef(lighting);
    lightingRef.current = lighting;
    const flickerRef = useRef(flicker);
    flickerRef.current = flicker;
    const flashlightOnRef = useRef(flashlightOn);
    flashlightOnRef.current = flashlightOn;
    const exitUnlockedRef = useRef(exitUnlocked);
    exitUnlockedRef.current = exitUnlocked;
    const keypadOpenRef = useRef(keypadOpen);
    keypadOpenRef.current = keypadOpen;
    const escapedRef = useRef(escaped);
    escapedRef.current = escaped;
    const inputFrozenRef = useRef(inputFrozen);
    inputFrozenRef.current = inputFrozen;
    const difficultyRef = useRef<DifficultyId>(difficulty);
    difficultyRef.current = difficulty;
    const localDownedRef = useRef(localDowned);
    localDownedRef.current = localDowned;
    const rotatedLandscapeRef = useRef(rotatedLandscape);
    rotatedLandscapeRef.current = rotatedLandscape;
    const touchRefProp = useRef(touchInputRef);
    touchRefProp.current = touchInputRef;
    const openedSetRef = useRef(new Set<string>(openedIds));
    openedSetRef.current = new Set(openedIds);
    const activeHidingSpotRef = useRef<InteractableSpec | null>(activeHidingSpot);
    activeHidingSpotRef.current = activeHidingSpot;

    const defaultLockState: CampusLockState = {
      gateUnlocked: false,
      unlockedDoors: new Set<string>(),
    };
    const emptyBagSet = new Set<BagItemKind>();
    const emptyStrSet = new Set<string>();
    const campusLockStateRef = useRef<CampusLockState>(campusLockState ?? defaultLockState);
    campusLockStateRef.current = campusLockState ?? defaultLockState;
    const collectedBagRef = useRef<ReadonlySet<BagItemKind>>(collectedBagItems ?? emptyBagSet);
    collectedBagRef.current = collectedBagItems ?? emptyBagSet;
    const collectedCluesRef = useRef<ReadonlySet<string>>(collectedClueIds ?? emptyStrSet);
    collectedCluesRef.current = collectedClueIds ?? emptyStrSet;
    const collectedKeysRef = useRef<ReadonlySet<string>>(collectedKeyIds ?? emptyStrSet);
    collectedKeysRef.current = collectedKeyIds ?? emptyStrSet;
    const solvedChallengesRef = useRef<ReadonlySet<string>>(solvedChallengeIds ?? emptyStrSet);
    solvedChallengesRef.current = solvedChallengeIds ?? emptyStrSet;
    const collectedBatteryRef = useRef<ReadonlySet<string>>(collectedBatteryIds ?? emptyStrSet);
    collectedBatteryRef.current = collectedBatteryIds ?? emptyStrSet;
    const flippedBreakerRef = useRef<ReadonlySet<string>>(flippedBreakerIds ?? emptyStrSet);
    flippedBreakerRef.current = flippedBreakerIds ?? emptyStrSet;
    const coopActiveRef = useRef(coopActive);
    coopActiveRef.current = coopActive;
    const coopIsHostRef = useRef(coopIsHost);
    coopIsHostRef.current = coopIsHost;
    const coopPlayerIdRef = useRef<string | null>(coopPlayerId);
    coopPlayerIdRef.current = coopPlayerId;
    const coopTeamIdRef = useRef<string | null>(coopTeamId);
    coopTeamIdRef.current = coopTeamId;
    const remotePlayersRef = useRef<CoopPlayerState[]>(remotePlayers ?? []);
    remotePlayersRef.current = remotePlayers ?? [];
    const remoteMonsterRef = useRef<CoopMonsterSnapshot | null>(remoteMonster);
    remoteMonsterRef.current = remoteMonster;
    const monsterStateRef = useRef<MonsterAiState>(createInitialMonsterState());
    const staminaStateRef = useRef<{ stamina: number; exhausted: boolean }>({
      stamina: 100,
      exhausted: false,
    });
    const batteryLevelRef = useRef<number>(100);

    const onStatsRef = useRef(onSceneStats);
    onStatsRef.current = onSceneStats;
    const onWalkStatusRef = useRef(onWalkStatusChange);
    onWalkStatusRef.current = onWalkStatusChange;
    const onInteractRef = useRef(onInteract);
    onInteractRef.current = onInteract;
    const onToggleHideRef = useRef(onToggleHide);
    onToggleHideRef.current = onToggleHide;
    const onCampusPromptRef = useRef(onCampusPromptChange);
    onCampusPromptRef.current = onCampusPromptChange;
    const onCampusInteractRef = useRef(onCampusInteract);
    onCampusInteractRef.current = onCampusInteract;
    const onMonsterThreatRef = useRef(onMonsterThreat);
    onMonsterThreatRef.current = onMonsterThreat;
    const onMonsterCaptureRef = useRef(onMonsterCapture);
    onMonsterCaptureRef.current = onMonsterCapture;
    const onStaminaChangeRef = useRef(onStaminaChange);
    onStaminaChangeRef.current = onStaminaChange;
    const onBatteryChangeRef = useRef(onBatteryChange);
    onBatteryChangeRef.current = onBatteryChange;
    const onRevivePromptRef = useRef(onReviveTeammatePrompt);
    onRevivePromptRef.current = onReviveTeammatePrompt;
    const onReviveTeammateRef = useRef(onReviveTeammate);
    onReviveTeammateRef.current = onReviveTeammate;
    const onLocalPoseRef = useRef(onLocalPose);
    onLocalPoseRef.current = onLocalPose;
    const onMonsterBroadcastRef = useRef(onMonsterBroadcast);
    onMonsterBroadcastRef.current = onMonsterBroadcast;

    const prevHidingSpotRef = useRef<InteractableSpec | null>(null);
    const playerRef = useRef({
      x: (buildingMode === 'campus'
        ? CAMPUS_CONSTANTS.spawnPosition[0]
        : buildingMode === 'plaza'
          ? PLAZA_CONSTANTS.spawnPosition[0]
          : buildingMode === 'coe'
            ? COE_CONSTANTS.spawnPosition[0]
            : buildingMode === 'osas'
              ? OSAS_CONSTANTS.spawnPosition[0]
              : HOUSE_CONSTANTS.spawnPosition[0]) as number,
      z: (buildingMode === 'campus'
        ? CAMPUS_CONSTANTS.spawnPosition[2]
        : buildingMode === 'plaza'
          ? PLAZA_CONSTANTS.spawnPosition[2]
          : buildingMode === 'coe'
            ? COE_CONSTANTS.spawnPosition[2]
            : buildingMode === 'osas'
              ? OSAS_CONSTANTS.spawnPosition[2]
              : HOUSE_CONSTANTS.spawnPosition[2]) as number,
      floor: (buildingMode === 'house' ? HOUSE_CONSTANTS.spawnFloor : 0) as FloorIndex,
      floorY: (buildingMode === 'campus'
        ? CAMPUS_CONSTANTS.sidewalkY
        : buildingMode === 'house'
          ? HOUSE_CONSTANTS.spawnFloor * HOUSE_CONSTANTS.floorHeight
          : PLAZA_CONSTANTS.groundY) as number,
      yaw: (buildingMode === 'campus'
        ? CAMPUS_CONSTANTS.spawnYaw
        : buildingMode === 'plaza'
          ? PLAZA_CONSTANTS.spawnYaw
          : buildingMode === 'coe'
            ? COE_CONSTANTS.spawnYaw
            : buildingMode === 'osas'
              ? OSAS_CONSTANTS.spawnYaw
              : HOUSE_CONSTANTS.spawnYaw) as number,
      pitch: buildingMode === 'house' ? -0.04 : -0.02,
      hidePeekYaw: 0,
      hidePeekPitch: 0,
      bobPhase: 0,
      lastRoom:
        buildingMode === 'campus'
          ? 'Main Entrance Avenue'
          : buildingMode === 'plaza'
            ? 'Spacious Campus Front Lawn'
            : buildingMode === 'coe'
              ? 'COE Campus Lawn'
              : buildingMode === 'osas'
                ? 'OSAS Lawn & Stepping Path'
                : '3F Bedroom',
      lastFloor: (buildingMode === 'house' ? HOUSE_CONSTANTS.spawnFloor : 0) as FloorIndex,
      lastNearbyId: '' as string,
      lastWalkedInId: '' as string,
      lastCampusPromptKey: '' as string,
      escapedReported: false,
    });

    const runtimeRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      controls: OrbitControls;
      lightingRig: HouseLightingRig;
      campusRig: CampusGroundsRig;
      campusInteractablesRig: CampusInteractablesRig;
      extraCampusRig: ExtraCampusBuildingsRig;
      houseRig: HorrorHouseRig;
      osasRig: OsasBuildingRig;
      coeRig: OsasStyleBuildingRig;
      plazaRig: PlazaBuildingRig;
      hollowKeeperRig: HollowKeeperRig;
      firstPersonFlashlightRig: FirstPersonFlashlightRig;
      teammateRigs: Map<string, { color: string; name: string; rig: TeammateAvatarRig }>;
      cameraTransition: { active: boolean; goal: CameraGoal };
      triggerInteractAction?: () => void;
      triggerToggleHideAction?: () => void;
    } | null>(null);

    const resetPlayerToSpawn = (target: BuildingMode) => {
      if (target === 'campus') {
        playerRef.current.x = CAMPUS_CONSTANTS.spawnPosition[0];
        playerRef.current.z = CAMPUS_CONSTANTS.spawnPosition[2];
        playerRef.current.floor = 0;
        playerRef.current.floorY = CAMPUS_CONSTANTS.sidewalkY;
        playerRef.current.yaw = CAMPUS_CONSTANTS.spawnYaw;
        playerRef.current.pitch = -0.02;
        playerRef.current.lastRoom = 'North Campus Sidewalk';
        playerRef.current.lastFloor = 0;
      } else if (target === 'plaza') {
        playerRef.current.x = PLAZA_CONSTANTS.spawnPosition[0];
        playerRef.current.z = PLAZA_CONSTANTS.spawnPosition[2];
        playerRef.current.floor = 0;
        playerRef.current.floorY = PLAZA_CONSTANTS.groundY;
        playerRef.current.yaw = PLAZA_CONSTANTS.spawnYaw;
        playerRef.current.pitch = -0.02;
        playerRef.current.lastRoom = 'Spacious Campus Front Lawn';
        playerRef.current.lastFloor = 0;
      } else if (target === 'coe') {
        playerRef.current.x = COE_CONSTANTS.spawnPosition[0];
        playerRef.current.z = COE_CONSTANTS.spawnPosition[2];
        playerRef.current.floor = 0;
        playerRef.current.floorY = COE_CONSTANTS.groundY;
        playerRef.current.yaw = COE_CONSTANTS.spawnYaw;
        playerRef.current.pitch = -0.02;
        playerRef.current.lastRoom = 'COE Campus Lawn';
        playerRef.current.lastFloor = 0;
      } else if (target === 'osas') {
        playerRef.current.x = OSAS_CONSTANTS.spawnPosition[0];
        playerRef.current.z = OSAS_CONSTANTS.spawnPosition[2];
        playerRef.current.floor = 0;
        playerRef.current.floorY = OSAS_CONSTANTS.groundY;
        playerRef.current.yaw = OSAS_CONSTANTS.spawnYaw;
        playerRef.current.pitch = -0.02;
        playerRef.current.lastRoom = 'OSAS Lawn & Stepping Path';
        playerRef.current.lastFloor = 0;
      } else {
        playerRef.current.x = HOUSE_CONSTANTS.spawnPosition[0];
        playerRef.current.z = HOUSE_CONSTANTS.spawnPosition[2];
        playerRef.current.floor = HOUSE_CONSTANTS.spawnFloor;
        playerRef.current.floorY = HOUSE_CONSTANTS.spawnFloor * HOUSE_CONSTANTS.floorHeight;
        playerRef.current.yaw = HOUSE_CONSTANTS.spawnYaw;
        playerRef.current.pitch = -0.04;
        playerRef.current.lastRoom = '3F Bedroom';
        playerRef.current.lastFloor = HOUSE_CONSTANTS.spawnFloor;
      }
      playerRef.current.hidePeekYaw = 0;
      playerRef.current.hidePeekPitch = 0;
      playerRef.current.bobPhase = 0;
      playerRef.current.lastNearbyId = '';
      playerRef.current.lastWalkedInId = '';
      playerRef.current.lastCampusPromptKey = '';
      playerRef.current.escapedReported = false;
      prevHidingSpotRef.current = null;
      const p = playerRef.current;
      document.body.dataset.playerPos = `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.yaw.toFixed(2)}`;
      const rt = runtimeRef.current;
      if (rt) {
        const eyeY = p.floorY + HOUSE_CONSTANTS.playerHeight;
        rt.camera.position.set(p.x, eyeY, p.z);
        rt.camera.lookAt(
          p.x - Math.sin(p.yaw) * Math.cos(p.pitch),
          eyeY + Math.sin(p.pitch),
          p.z - Math.cos(p.yaw) * Math.cos(p.pitch)
        );
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        exportGLB: async () => {
          const rt = runtimeRef.current;
          if (!rt) return;
          if (buildingRef.current === 'campus') {
            const bundle = new THREE.Group();
            bundle.name = 'DEBESMSCAT_Combined_Campus_With_Road';
            const rigs = [
              rt.campusRig.group,
              rt.extraCampusRig.group,
              rt.plazaRig.group,
              rt.coeRig.group,
              rt.osasRig.group,
              rt.houseRig.group,
            ];
            for (const g of rigs) bundle.add(g);
            try {
              await exportCharacterGLB(bundle, 'debesmscat_combined_campus.glb');
            } finally {
              for (const g of rigs) rt.scene.add(g);
            }
            return;
          }
          const activeExport =
            buildingRef.current === 'plaza'
              ? rt.plazaRig.exportGroup
              : buildingRef.current === 'coe'
                ? rt.coeRig.exportGroup
                : buildingRef.current === 'osas'
                  ? rt.osasRig.exportGroup
                  : rt.houseRig.exportGroup;
          const name =
            buildingRef.current === 'plaza'
              ? 'debesmscat_2story_plaza.glb'
              : buildingRef.current === 'coe'
                ? 'debesmscat_education_building.glb'
                : buildingRef.current === 'osas'
                  ? 'debesmscat_osas_building.glb'
                  : 'codeescape_3story_house.glb';
          await exportCharacterGLB(activeExport, name);
        },
        exportOBJ: () => {
          const rt = runtimeRef.current;
          if (!rt) return;
          if (buildingRef.current === 'campus') {
            const bundle = new THREE.Group();
            bundle.name = 'DEBESMSCAT_Combined_Campus_With_Road';
            const rigs = [
              rt.campusRig.group,
              rt.extraCampusRig.group,
              rt.plazaRig.group,
              rt.coeRig.group,
              rt.osasRig.group,
              rt.houseRig.group,
            ];
            for (const g of rigs) bundle.add(g);
            try {
              exportCharacterOBJ(bundle, 'debesmscat_combined_campus.obj');
            } finally {
              for (const g of rigs) rt.scene.add(g);
            }
            return;
          }
          const activeExport =
            buildingRef.current === 'plaza'
              ? rt.plazaRig.exportGroup
              : buildingRef.current === 'coe'
                ? rt.coeRig.exportGroup
                : buildingRef.current === 'osas'
                  ? rt.osasRig.exportGroup
                  : rt.houseRig.exportGroup;
          const name =
            buildingRef.current === 'plaza'
              ? 'debesmscat_2story_plaza.obj'
              : buildingRef.current === 'coe'
                ? 'debesmscat_education_building.obj'
                : buildingRef.current === 'osas'
                  ? 'debesmscat_osas_building.obj'
                  : 'codeescape_3story_house.obj';
          exportCharacterOBJ(activeExport, name);
        },
        capturePNG: () => {
          const rt = runtimeRef.current;
          if (!rt) return;
          const name =
            buildingRef.current === 'campus'
              ? 'debesmscat_combined_campus.png'
              : buildingRef.current === 'plaza'
                ? 'debesmscat_2story_plaza.png'
                : buildingRef.current === 'coe'
                  ? 'debesmscat_education_building.png'
                  : buildingRef.current === 'osas'
                    ? 'debesmscat_osas_building.png'
                    : 'codeescape_3story_house.png';
          captureViewportPNG(rt.renderer, rt.scene, rt.camera, name);
        },
        resetWalkSpawn: (targetBuilding) => {
          resetPlayerToSpawn(targetBuilding ?? buildingRef.current);
        },
        triggerMonsterNoise: (x, z, severity) => {
          notifyMonsterNoise(monsterStateRef.current, x, z, severity);
        },
        respawnAtCheckpoint: () => {
          const p = playerRef.current;
          p.x = SAFE_CHECKPOINT_SPAWN.x;
          p.z = SAFE_CHECKPOINT_SPAWN.z;
          p.floor = SAFE_CHECKPOINT_SPAWN.floor;
          p.floorY = CAMPUS_CONSTANTS.sidewalkY;
          p.yaw = SAFE_CHECKPOINT_SPAWN.yaw;
          p.pitch = -0.02;
          p.hidePeekYaw = 0;
          p.hidePeekPitch = 0;
          document.body.dataset.playerPos = `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.yaw.toFixed(2)}`;
          const rt = runtimeRef.current;
          if (rt) {
            const eyeY = p.floorY + HOUSE_CONSTANTS.playerHeight;
            rt.camera.position.set(p.x, eyeY, p.z);
            rt.camera.lookAt(
              p.x - Math.sin(p.yaw) * Math.cos(p.pitch),
              eyeY + Math.sin(p.pitch),
              p.z - Math.cos(p.yaw) * Math.cos(p.pitch)
            );
          }
        },
        resetMonster: () => {
          monsterStateRef.current = createInitialMonsterState();
        },
        syncRemoteMonster: (snapshot) => {
          remoteMonsterRef.current = snapshot;
        },
        getMonsterSnapshot: () => {
          const m = monsterStateRef.current;
          return {
            mode: m.mode,
            x: m.x,
            y: m.y,
            z: m.z,
            yaw: m.yaw,
            floor: m.floor,
            visible: m.visible,
            speed: m.speed,
            threatLevel: m.threatLevel,
            headTilt: m.headTilt,
          };
        },
        setBatteryLevel: (val: number) => {
          batteryLevelRef.current = Math.max(0, Math.min(100, val));
          onBatteryChangeRef.current?.(batteryLevelRef.current);
        },
        resetSurvivalMeters: () => {
          staminaStateRef.current = { stamina: 100, exhausted: false };
          batteryLevelRef.current = 100;
          onStaminaChangeRef.current?.(100, false);
          onBatteryChangeRef.current?.(100);
        },
        triggerInteract: () => {
          runtimeRef.current?.triggerInteractAction?.();
        },
        triggerToggleHide: () => {
          runtimeRef.current?.triggerToggleHideAction?.();
        },
      }),
      []
    );

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const isCoarseMobile =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches ||
          (navigator.maxTouchPoints ?? 0) > 0 ||
          window.innerWidth < 900);
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isCoarseMobile,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setPixelRatio(
        isSoftwareGl ? 0.75 : isCoarseMobile ? Math.min(window.devicePixelRatio, 1.0) : Math.min(window.devicePixelRatio, 1.5)
      );
      renderer.shadowMap.enabled = !isSoftwareGl && !isCoarseMobile;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = !isSoftwareGl && !isCoarseMobile;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.11;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(
        58,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.08,
        800
      );
      const initialGoal = getCameraGoalForRoom(cameraPreset, floorFilter, buildingRef.current);
      camera.position.copy(initialGoal.position);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(initialGoal.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 0.5;
      controls.maxDistance = buildingRef.current === 'campus' ? 480.0 : 42.0;
      controls.minPolarAngle = 0.1;
      controls.maxPolarAngle = Math.PI * 0.58;
      controls.update();

      const cameraTransition = {
        active: false,
        goal: initialGoal,
      };
      const cancelCameraTransition = () => {
        cameraTransition.active = false;
      };
      controls.addEventListener('start', cancelCameraTransition);

      const lightingRig = createHouseLighting(isSoftwareGl);
      scene.add(lightingRig.group);
      lightingRig.applyPreset(lightingRef.current, scene);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const campusRig = buildCampusGrounds(maxAnisotropy, isSoftwareGl);
      scene.add(campusRig.group);

      const campusInteractablesRig = buildCampusInteractables();
      scene.add(campusInteractablesRig.group);

      const extraCampusRig = buildExtraCampusBuildings(maxAnisotropy, isSoftwareGl);
      scene.add(extraCampusRig.group);

      const houseRig = buildHorrorHouse(maxAnisotropy, isSoftwareGl, studyDigit);
      houseRig.setFloorView('all', buildingRef.current === 'house');
      scene.add(houseRig.group);

      const osasRig = buildOsasBuilding(maxAnisotropy, isSoftwareGl);
      osasRig.setCutaway(false);
      scene.add(osasRig.group);

      const coeRig = buildCoeBuilding(maxAnisotropy, isSoftwareGl);
      coeRig.setCutaway(false);
      scene.add(coeRig.group);

      const plazaRig = buildPlazaBuilding(maxAnisotropy, isSoftwareGl);
      plazaRig.setFloorView('all', false);
      scene.add(plazaRig.group);

      const hollowKeeperRig = buildHollowKeeper();
      hollowKeeperRig.group.visible = false;
      scene.add(hollowKeeperRig.group);

      const firstPersonFlashlightRig = buildFirstPersonFlashlight();
      firstPersonFlashlightRig.group.visible = false;
      camera.add(firstPersonFlashlightRig.group);
      scene.add(camera);

      const teammateRigs = new Map<string, { color: string; name: string; rig: TeammateAvatarRig }>();

      const applyBuildingPlacement = (targetMode: BuildingMode) => {
        const isCampus = targetMode === 'campus';
        campusRig.group.visible = isCampus;
        campusInteractablesRig.group.visible = isCampus;
        extraCampusRig.group.visible = isCampus;
        houseRig.group.visible = isCampus || targetMode === 'house';
        osasRig.group.visible = isCampus || targetMode === 'osas';
        coeRig.group.visible = isCampus || targetMode === 'coe';
        plazaRig.group.visible = isCampus || targetMode === 'plaza';

        houseRig.setStandaloneGroundVisible(!isCampus);
        osasRig.setStandaloneGroundVisible(!isCampus);
        coeRig.setStandaloneGroundVisible(!isCampus);
        plazaRig.setStandaloneGroundVisible(!isCampus);

        // Disable standalone building PointLights in campus mode to avoid 30+ shader lights per pixel
        osasRig.setIndoorLightsVisible(!isCampus);
        coeRig.setIndoorLightsVisible(!isCampus);
        plazaRig.setIndoorLightsVisible(!isCampus);
        renderer.shadowMap.needsUpdate = !isSoftwareGl && !isCoarseMobile;

        if (isCampus) {
          plazaRig.group.position.set(
            CAMPUS_LOT_TRANSFORMS.plaza.x,
            CAMPUS_LOT_TRANSFORMS.plaza.y,
            CAMPUS_LOT_TRANSFORMS.plaza.z
          );
          plazaRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.plaza.rotY;

          coeRig.group.position.set(
            CAMPUS_LOT_TRANSFORMS.coe.x,
            CAMPUS_LOT_TRANSFORMS.coe.y,
            CAMPUS_LOT_TRANSFORMS.coe.z
          );
          coeRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.coe.rotY;

          osasRig.group.position.set(
            CAMPUS_LOT_TRANSFORMS.osas.x,
            CAMPUS_LOT_TRANSFORMS.osas.y,
            CAMPUS_LOT_TRANSFORMS.osas.z
          );
          osasRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.osas.rotY;

          houseRig.group.position.set(
            CAMPUS_LOT_TRANSFORMS.house.x,
            CAMPUS_LOT_TRANSFORMS.house.y,
            CAMPUS_LOT_TRANSFORMS.house.z
          );
          houseRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.house.rotY;
        } else {
          plazaRig.group.position.set(0, 0, 0);
          plazaRig.group.rotation.y = 0;
          coeRig.group.position.set(0, 0, 0);
          coeRig.group.rotation.y = 0;
          osasRig.group.position.set(0, 0, 0);
          osasRig.group.rotation.y = 0;
          houseRig.group.position.set(0, 0, 0);
          houseRig.group.rotation.y = 0;
        }

        lightingRig.configureForMode(targetMode);
        controls.maxDistance = isCampus ? 480.0 : 42.0;

        onStatsRef.current?.({
          triangles: isCampus
            ? campusRig.triangleCount +
              extraCampusRig.triangleCount +
              plazaRig.triangleCount +
              coeRig.triangleCount +
              osasRig.triangleCount +
              houseRig.triangleCount
            : targetMode === 'plaza'
              ? plazaRig.triangleCount
              : targetMode === 'coe'
                ? coeRig.triangleCount
                : targetMode === 'osas'
                  ? osasRig.triangleCount
                  : houseRig.triangleCount,
        });
      };

      applyBuildingPlacement(buildingRef.current);

      const colliders = buildHouseColliders();
      const osasColliders = buildOsasColliders();
      const coeColliders = buildCoeColliders();
      const plazaColliders = buildPlazaColliders();
      const campusColliders = buildCampusColliders();

      // Atmospheric floating dust across all 3 stories
      const moteCount = 180;
      const motePositions = new Float32Array(moteCount * 3);
      for (let i = 0; i < moteCount; i++) {
        motePositions[i * 3] = (Math.random() - 0.5) * 11.4;
        motePositions[i * 3 + 1] = 0.3 + Math.random() * 8.4;
        motePositions[i * 3 + 2] = (Math.random() - 0.5) * 10.6;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
      const moteMat = new THREE.PointsMaterial({
        color: 0x9ca3af,
        size: 0.018,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const motes = new THREE.Points(moteGeo, moteMat);
      scene.add(motes);

      const keysDown = new Set<string>();
      let draggingLook = false;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let currentNearby: InteractableSpec | null = null;
      let currentWalkedIn: InteractableSpec | null = null;
      let currentCampusPrompt: CampusInteractPrompt | null = null;
      let currentNearbyDowned: { id: string; name: string } | null = null;

      const performToggleHide = () => {
        if (
          modeRef.current !== 'walk' ||
          keypadOpenRef.current ||
          escapedRef.current ||
          inputFrozenRef.current ||
          localDownedRef.current
        ) {
          return;
        }
        if (activeHidingSpotRef.current) {
          onToggleHideRef.current?.(null);
        } else {
          const hideTarget = currentWalkedIn ?? (currentNearby?.canHide ? currentNearby : null);
          if (hideTarget) {
            playerRef.current.hidePeekYaw = 0;
            playerRef.current.hidePeekPitch = 0;
            onToggleHideRef.current?.(hideTarget);
          }
        }
      };

      const performInteract = () => {
        if (
          modeRef.current !== 'walk' ||
          keypadOpenRef.current ||
          escapedRef.current ||
          inputFrozenRef.current
        ) {
          return;
        }
        if (activeHidingSpotRef.current) {
          onToggleHideRef.current?.(null);
        } else if (buildingRef.current === 'campus' && currentNearbyDowned && !localDownedRef.current) {
          onReviveTeammateRef.current?.(currentNearbyDowned.id, currentNearbyDowned.name);
        } else if (buildingRef.current === 'campus' && currentCampusPrompt && !localDownedRef.current) {
          onCampusInteractRef.current?.(currentCampusPrompt);
        } else if (currentNearby && !localDownedRef.current) {
          if (
            currentNearby.kind === 'bed-hide' ||
            (buildingRef.current === 'campus' && currentNearby.canHide)
          ) {
            playerRef.current.hidePeekYaw = 0;
            playerRef.current.hidePeekPitch = 0;
            onToggleHideRef.current?.(currentNearby);
          } else if (buildingRef.current === 'house') {
            onInteractRef.current?.(currentNearby);
          }
        }
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        ) {
          return;
        }
        const k = e.key.toLowerCase();
        keysDown.add(k);

        if (
          modeRef.current !== 'walk' ||
          keypadOpenRef.current ||
          escapedRef.current ||
          inputFrozenRef.current
        ) {
          return;
        }

        if (k === 'c') {
          performToggleHide();
          return;
        }

        if (k === 'e') {
          performInteract();
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        keysDown.delete(e.key.toLowerCase());
      };
      const clearKeys = () => {
        keysDown.clear();
        draggingLook = false;
      };

      const onMouseDown = (e: MouseEvent) => {
        if (modeRef.current !== 'walk' || keypadOpenRef.current || inputFrozenRef.current) return;
        draggingLook = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      };

      const onMouseMove = (e: MouseEvent) => {
        if (modeRef.current !== 'walk' || keypadOpenRef.current || inputFrozenRef.current) return;
        let dx = 0;
        let dy = 0;
        if (document.pointerLockElement === renderer.domElement) {
          dx = e.movementX;
          dy = e.movementY;
        } else if (draggingLook) {
          dx = e.clientX - lastPointerX;
          dy = e.clientY - lastPointerY;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
        } else {
          return;
        }

        const sens = document.pointerLockElement === renderer.domElement ? 0.0028 : 0.0048;
        if (activeHidingSpotRef.current) {
          playerRef.current.hidePeekYaw = THREE.MathUtils.clamp(
            playerRef.current.hidePeekYaw - dx * sens,
            -0.32,
            0.32
          );
          playerRef.current.hidePeekPitch = THREE.MathUtils.clamp(
            playerRef.current.hidePeekPitch - dy * sens,
            -0.2,
            0.2
          );
        } else {
          playerRef.current.yaw -= dx * sens;
          playerRef.current.pitch = THREE.MathUtils.clamp(
            playerRef.current.pitch - dy * sens,
            -0.75,
            0.75
          );
        }
      };

      const onMouseUp = () => {
        draggingLook = false;
      };

      let lookTouchId: number | null = null;
      let lastTouchX = 0;
      let lastTouchY = 0;
      const onTouchStartLook = (e: TouchEvent) => {
        if (modeRef.current !== 'walk' || keypadOpenRef.current || inputFrozenRef.current) return;
        if (lookTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        lookTouchId = t.identifier;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
      };
      const onTouchMoveLook = (e: TouchEvent) => {
        if (lookTouchId === null || modeRef.current !== 'walk' || inputFrozenRef.current) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === lookTouchId) {
            if (e.cancelable) e.preventDefault();
            const mapped = mapScreenDeltaToLocal(
              t.clientX - lastTouchX,
              t.clientY - lastTouchY,
              rotatedLandscapeRef.current
            );
            lastTouchX = t.clientX;
            lastTouchY = t.clientY;
            const sens = 0.0085;
            if (activeHidingSpotRef.current) {
              playerRef.current.hidePeekYaw = THREE.MathUtils.clamp(
                playerRef.current.hidePeekYaw - mapped.dx * sens,
                -0.32,
                0.32
              );
            } else {
              playerRef.current.yaw -= mapped.dx * sens;
              playerRef.current.pitch = THREE.MathUtils.clamp(
                playerRef.current.pitch - mapped.dy * sens,
                -0.75,
                0.75
              );
            }
            break;
          }
        }
      };
      const onTouchEndLook = (e: TouchEvent) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === lookTouchId) {
            lookTouchId = null;
          }
        }
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', clearKeys);
      document.addEventListener('visibilitychange', clearKeys);
      renderer.domElement.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      renderer.domElement.addEventListener('touchstart', onTouchStartLook, { passive: true });
      renderer.domElement.addEventListener('touchmove', onTouchMoveLook, { passive: false });
      renderer.domElement.addEventListener('touchend', onTouchEndLook, { passive: true });
      renderer.domElement.addEventListener('touchcancel', onTouchEndLook, { passive: true });

      runtimeRef.current = {
        scene,
        camera,
        renderer,
        controls,
        lightingRig,
        campusRig,
        campusInteractablesRig,
        extraCampusRig,
        houseRig,
        osasRig,
        coeRig,
        plazaRig,
        hollowKeeperRig,
        firstPersonFlashlightRig,
        teammateRigs,
        cameraTransition,
        triggerInteractAction: performInteract,
        triggerToggleHideAction: performToggleHide,
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const handleResize = () => {
        if (!container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);
      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => handleResize())
          : null;
      resizeObserver?.observe(container);

      let frameId = 0;
      let disposed = false;
      const startTimeMs = performance.now();
      let lastTimeMs = startTimeMs;
      let lastGateUnlockedShadow = campusLockStateRef.current.gateUnlocked;
      let houseInitializedInCampus = false;
      let lastRestingCheckX = Number.NaN;
      let lastRestingCheckZ = Number.NaN;
      const campusHouseState = {
        openedIds: openedSetRef.current,
        hidingId: null as string | null,
        nearbyId: null as string | null,
        walkedInId: null as string | null,
        exitUnlocked: true,
      };
      const standaloneHouseState = {
        openedIds: openedSetRef.current,
        hidingId: null as string | null,
        nearbyId: null as string | null,
        walkedInId: null as string | null,
        exitUnlocked: false,
      };
      let lastThreatPushMs = 0;
      let lastReportedThreat = -1;
      let lastReportedChasing = false;
      let lastReportedMonsterMode = '';
      let lastPosePushMs = 0;
      let lastMonsterPushMs = 0;
      let lastStaminaPushMs = 0;
      let lastReportedStamina = 100;
      let lastReportedExhausted = false;
      let lastBatteryPushMs = 0;
      let lastReportedBattery = 100;
      let lastRevivePromptId = '';
      let lastStepCount = 0;
      let localMovingNow = false;
      let localSprintingNow = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            const idleDelay = inputFrozenRef.current ? 240 : keysDown.size > 0 ? 35 : 120;
            frameId = window.setTimeout(cb, idleDelay);
          }
        };
        frameId = window.setTimeout(poll, 10);
      }

      function tick() {
        if (disposed) return;
        const nowMs = performance.now();
        const rawDelta = Math.max(0.001, (nowMs - lastTimeMs) / 1000);
        const delta = Math.min(isSoftwareGl ? 0.24 : 0.05, rawDelta);
        const elapsed = (nowMs - startTimeMs) / 1000;
        lastTimeMs = nowMs;

        const hidingSpot = activeHidingSpotRef.current;
        const prevSpot = prevHidingSpotRef.current;
        if (prevSpot && !hidingSpot) {
          const p = playerRef.current;
          if (prevSpot.exitHidePosition) {
            p.x = prevSpot.exitHidePosition[0];
            p.z = prevSpot.exitHidePosition[2];
            p.floor = prevSpot.floor;
            p.floorY =
              buildingRef.current === 'campus'
                ? prevSpot.exitHidePosition[1]
                : prevSpot.floor * HOUSE_CONSTANTS.floorHeight;
          }
          if (prevSpot.hidePosition && prevSpot.hideLookTarget) {
            const dx = prevSpot.hideLookTarget[0] - prevSpot.hidePosition[0];
            const dz = prevSpot.hideLookTarget[2] - prevSpot.hidePosition[2];
            p.yaw = Math.atan2(-dx, -dz);
            p.pitch = -0.04;
          }
        }
        prevHidingSpotRef.current = hidingSpot;

        const isNight = lightingRef.current !== 'daylight';
        const focusX = modeRef.current === 'walk' ? camera.position.x : controls.target.x;
        const focusZ = modeRef.current === 'walk' ? camera.position.z : controls.target.z;
        lightingRig.updateFlicker(elapsed, flickerRef.current, lightingRef.current, focusX, focusZ);
        if (buildingRef.current === 'campus') {
          const gateNow = campusLockStateRef.current.gateUnlocked;
          if (gateNow !== lastGateUnlockedShadow) {
            lastGateUnlockedShadow = gateNow;
            renderer.shadowMap.needsUpdate = !isSoftwareGl && !isCoarseMobile;
          }
          campusRig.setGateUnlocked(gateNow);
          campusRig.update(elapsed, isNight, flickerRef.current);
          campusInteractablesRig.update(elapsed, {
            unlockedDoors: campusLockStateRef.current.unlockedDoors,
            collectedBagItems: collectedBagRef.current,
            collectedClueIds: collectedCluesRef.current,
            collectedKeyIds: collectedKeysRef.current,
            solvedChallengeIds: solvedChallengesRef.current,
            collectedBatteryIds: collectedBatteryRef.current,
            flippedBreakerIds: flippedBreakerRef.current,
          });
          extraCampusRig.update(elapsed, flickerRef.current, isNight, focusX, focusZ);
          const nearPlaza =
            Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.plaza.x, focusZ - CAMPUS_LOT_TRANSFORMS.plaza.z) < 58;
          const nearCoe =
            Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.coe.x, focusZ - CAMPUS_LOT_TRANSFORMS.coe.z) < 58;
          const nearOsas =
            Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.osas.x, focusZ - CAMPUS_LOT_TRANSFORMS.osas.z) < 58;
          const nearHouse =
            Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.house.x, focusZ - CAMPUS_LOT_TRANSFORMS.house.z) < 70;
          plazaRig.update(elapsed, flickerRef.current, isNight, nearPlaza);
          coeRig.update(elapsed, flickerRef.current, isNight, nearCoe);
          osasRig.update(elapsed, flickerRef.current, isNight, nearOsas);
          if (nearHouse || !houseInitializedInCampus) {
            houseInitializedInCampus = true;
            campusHouseState.openedIds = openedSetRef.current;
            houseRig.update(elapsed, delta, flickerRef.current, campusHouseState, isNight);
          }
        } else if (buildingRef.current === 'plaza') {
          plazaRig.update(elapsed, flickerRef.current, isNight, true);
        } else if (buildingRef.current === 'coe') {
          coeRig.update(elapsed, flickerRef.current, isNight, true);
        } else if (buildingRef.current === 'osas') {
          osasRig.update(elapsed, flickerRef.current, isNight, true);
        } else {
          standaloneHouseState.openedIds = openedSetRef.current;
          standaloneHouseState.hidingId = hidingSpot ? hidingSpot.id : null;
          standaloneHouseState.nearbyId = currentNearby ? currentNearby.id : null;
          standaloneHouseState.walkedInId = currentWalkedIn ? currentWalkedIn.id : null;
          standaloneHouseState.exitUnlocked = exitUnlockedRef.current;
          houseRig.update(elapsed, delta, flickerRef.current, standaloneHouseState, isNight);
        }
        motes.visible = buildingRef.current === 'house';
        if (motes.visible) {
          motes.rotation.y = Math.sin(elapsed * 0.08) * 0.03;
        }

        if (modeRef.current === 'walk') {
          controls.enabled = false;
          const p = playerRef.current;

          if (hidingSpot && hidingSpot.hidePosition && hidingSpot.hideLookTarget) {
            localMovingNow = false;
            localSprintingNow = false;
            if (!keypadOpenRef.current && !escapedRef.current && !inputFrozenRef.current) {
              if (keysDown.has('arrowleft')) {
                p.hidePeekYaw = THREE.MathUtils.clamp(p.hidePeekYaw + delta * 1.1, -0.32, 0.32);
              }
              if (keysDown.has('arrowright')) {
                p.hidePeekYaw = THREE.MathUtils.clamp(p.hidePeekYaw - delta * 1.1, -0.32, 0.32);
              }
            }

            _hidePos.set(...hidingSpot.hidePosition);
            _hideLook.set(...hidingSpot.hideLookTarget);
            const dx = _hideLook.x - _hidePos.x;
            const dz = _hideLook.z - _hidePos.z;
            const baseYaw = Math.atan2(-dx, -dz);
            const lookDist = Math.hypot(dx, dz);
            const peekYaw = baseYaw + p.hidePeekYaw;

            _lookTarget.set(
              _hidePos.x - Math.sin(peekYaw) * lookDist,
              _hideLook.y + Math.sin(p.hidePeekPitch) * lookDist,
              _hidePos.z - Math.cos(peekYaw) * lookDist
            );

            const camDt = isSoftwareGl ? Math.max(delta, 0.14) : delta;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _hidePos.x, 11, camDt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _hidePos.y, 11, camDt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _hidePos.z, 11, camDt);
            camera.lookAt(_lookTarget);

            // Subtle dim beam while hiding so crevices/floorboards remain visible without glare
            lightingRig.flashlight.intensity = flashlightOnRef.current ? 1.8 : 0;
            lightingRig.flashlight.position.copy(camera.position);
            lightingRig.flashlight.target.position.copy(_lookTarget);
            lightingRig.flashlightFill.intensity = flashlightOnRef.current ? 0.35 : 0;
            lightingRig.flashlightFill.position.copy(camera.position);
          } else {
            let onStairsNow = false;
            if (!keypadOpenRef.current && !escapedRef.current && !inputFrozenRef.current) {
              const subSteps = Math.min(2, Math.max(1, Math.ceil(delta / 0.05)));
              const stepDt = delta / subSteps;
              for (let s = 0; s < subSteps; s++) {
                if (keysDown.has('arrowleft')) p.yaw += stepDt * 2.35;
                if (keysDown.has('arrowright')) p.yaw -= stepDt * 2.35;

                _fwd.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
                _right.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));

                let moveForward = 0;
                let moveRight = 0;
                if (keysDown.has('w') || keysDown.has('arrowup')) moveForward += 1;
                if (keysDown.has('s') || keysDown.has('arrowdown')) moveForward -= 1;
                if (keysDown.has('d')) moveRight += 1;
                if (keysDown.has('a')) moveRight -= 1;

                const touchIn = touchRefProp.current?.current;
                if (touchIn) {
                  if (Math.abs(touchIn.moveX) > 0.08) moveRight += touchIn.moveX;
                  if (Math.abs(touchIn.moveY) > 0.08) moveForward += touchIn.moveY;
                }

                const movingCheck = Math.hypot(moveForward, moveRight) > 0.08;
                const wantsSprint =
                  !localDownedRef.current && (keysDown.has('shift') || Boolean(touchIn?.sprint));
                const nextStam = stepStamina({
                  stamina: staminaStateRef.current.stamina,
                  exhausted: staminaStateRef.current.exhausted,
                  dt: stepDt,
                  wantsSprint,
                  isMoving: movingCheck,
                  difficulty: difficultyRef.current,
                });
                staminaStateRef.current.stamina = nextStam.stamina;
                staminaStateRef.current.exhausted = nextStam.exhausted;

                if (movingCheck) {
                  localMovingNow = true;
                  localSprintingNow = nextStam.canSprint;
                  const isCampusNow = buildingRef.current === 'campus';
                  const speed = localDownedRef.current
                    ? 1.55
                    : nextStam.canSprint
                      ? isCampusNow
                        ? 8.8
                        : 5.4
                      : isCampusNow
                        ? 5.3
                        : 3.4;
                  const len = Math.max(1, Math.hypot(moveForward, moveRight));
                  const nf = moveForward / len;
                  const nr = moveRight / len;
                  const nextX = p.x + (_fwd.x * nf + _right.x * nr) * speed * stepDt;
                  const nextZ = p.z + (_fwd.z * nf + _right.z * nr) * speed * stepDt;
                  lastRestingCheckX = Number.NaN;
                  lastRestingCheckZ = Number.NaN;

                  if (buildingRef.current === 'campus') {
                    const stepped = stepCampusWalkMovement(
                      p.x,
                      p.z,
                      p.floor,
                      nextX,
                      nextZ,
                      CAMPUS_CONSTANTS.playerRadius,
                      campusColliders,
                      campusLockStateRef.current
                    );
                    const stepDist = Math.hypot(stepped.x - p.x, stepped.z - p.z);
                    p.bobPhase += stepDist * 2.9;
                    p.x = stepped.x;
                    p.z = stepped.z;
                    p.floor = stepped.floor;
                    onStairsNow = stepped.onStairs;
                    p.floorY = THREE.MathUtils.damp(p.floorY, stepped.floorY, 16, stepDt);
                  } else if (buildingRef.current === 'plaza') {
                    const stepped = stepPlazaWalkMovement(
                      p.x,
                      p.z,
                      p.floor,
                      nextX,
                      nextZ,
                      PLAZA_CONSTANTS.playerRadius,
                      plazaColliders
                    );
                    const stepDist = Math.hypot(stepped.x - p.x, stepped.z - p.z);
                    p.bobPhase += stepDist * 4.2;
                    p.x = stepped.x;
                    p.z = stepped.z;
                    p.floor = stepped.floor;
                    onStairsNow = stepped.onStairs;
                    p.floorY = THREE.MathUtils.damp(p.floorY, stepped.floorY, 16, stepDt);
                  } else if (buildingRef.current === 'coe') {
                    const stepped = stepCoeWalkMovement(
                      p.x,
                      p.z,
                      nextX,
                      nextZ,
                      COE_CONSTANTS.playerRadius,
                      coeColliders
                    );
                    const stepDist = Math.hypot(stepped.x - p.x, stepped.z - p.z);
                    p.bobPhase += stepDist * 4.2;
                    p.x = stepped.x;
                    p.z = stepped.z;
                    p.floor = 0;
                    onStairsNow = false;
                    p.floorY = THREE.MathUtils.damp(p.floorY, stepped.floorY, 16, stepDt);
                  } else if (buildingRef.current === 'osas') {
                    const stepped = stepOsasWalkMovement(
                      p.x,
                      p.z,
                      nextX,
                      nextZ,
                      OSAS_CONSTANTS.playerRadius,
                      osasColliders
                    );
                    const stepDist = Math.hypot(stepped.x - p.x, stepped.z - p.z);
                    p.bobPhase += stepDist * 4.2;
                    p.x = stepped.x;
                    p.z = stepped.z;
                    p.floor = 0;
                    onStairsNow = false;
                    p.floorY = THREE.MathUtils.damp(p.floorY, stepped.floorY, 16, stepDt);
                  } else {
                    const stepped = stepWalkMovement(
                      p.x,
                      p.z,
                      p.floor,
                      nextX,
                      nextZ,
                      HOUSE_CONSTANTS.playerRadius,
                      colliders,
                      exitUnlockedRef.current
                    );
                    const stepDist = Math.hypot(stepped.x - p.x, stepped.z - p.z);
                    p.bobPhase += stepDist * 4.2;
                    p.x = stepped.x;
                    p.z = stepped.z;
                    p.floor = stepped.floor;
                    onStairsNow = stepped.onStairs;
                    p.floorY = THREE.MathUtils.damp(p.floorY, stepped.floorY, 16, stepDt);
                  }
                } else if (
                  buildingRef.current === 'campus' &&
                  (Math.abs(p.x - lastRestingCheckX) > 0.001 ||
                    Math.abs(p.z - lastRestingCheckZ) > 0.001)
                ) {
                  localMovingNow = false;
                  localSprintingNow = false;
                  const nextStam = stepStamina({
                    stamina: staminaStateRef.current.stamina,
                    exhausted: staminaStateRef.current.exhausted,
                    dt: stepDt,
                    wantsSprint: false,
                    isMoving: false,
                    difficulty: difficultyRef.current,
                  });
                  staminaStateRef.current.stamina = nextStam.stamina;
                  staminaStateRef.current.exhausted = nextStam.exhausted;
                  const restStep = stepCampusWalkMovement(
                    p.x,
                    p.z,
                    p.floor,
                    p.x,
                    p.z,
                    CAMPUS_CONSTANTS.playerRadius,
                    campusColliders,
                    campusLockStateRef.current
                  );
                  onStairsNow = restStep.onStairs;
                  p.floorY = THREE.MathUtils.damp(p.floorY, restStep.floorY, 14, stepDt);
                  if (Math.abs(p.floorY - restStep.floorY) < 0.002) {
                    p.floorY = restStep.floorY;
                    lastRestingCheckX = p.x;
                    lastRestingCheckZ = p.z;
                  }
                } else if (buildingRef.current === 'plaza') {
                  const restStep = stepPlazaWalkMovement(
                    p.x,
                    p.z,
                    p.floor,
                    p.x,
                    p.z,
                    PLAZA_CONSTANTS.playerRadius,
                    plazaColliders
                  );
                  onStairsNow = restStep.onStairs;
                  p.floorY = THREE.MathUtils.damp(p.floorY, restStep.floorY, 14, stepDt);
                } else if (buildingRef.current === 'house') {
                  const restStep = stepWalkMovement(
                    p.x,
                    p.z,
                    p.floor,
                    p.x,
                    p.z,
                    HOUSE_CONSTANTS.playerRadius,
                    colliders,
                    exitUnlockedRef.current
                  );
                  onStairsNow = restStep.onStairs;
                  p.floorY = THREE.MathUtils.damp(p.floorY, restStep.floorY, 14, stepDt);
                }
              }
            }

            const stepCountNow = Math.floor(p.bobPhase / Math.PI);
            if (localMovingNow && stepCountNow > lastStepCount && !inputFrozenRef.current) {
              lastStepCount = stepCountNow;
              horrorAudio.playFootstep(localSprintingNow);
            } else if (!localMovingNow) {
              lastStepCount = stepCountNow;
            }

            const eyeY = p.floorY + HOUSE_CONSTANTS.playerHeight;
            const bobY = Math.sin(p.bobPhase) * 0.03;
            camera.position.set(p.x, eyeY + bobY, p.z);
            _lookTarget.set(
              p.x - Math.sin(p.yaw) * Math.cos(p.pitch),
              eyeY + bobY + Math.sin(p.pitch),
              p.z - Math.cos(p.yaw) * Math.cos(p.pitch)
            );
            camera.lookAt(_lookTarget);

            const hasLightTool =
              buildingRef.current !== 'campus' || collectedBagRef.current.has('flashlight');
            const flashUserActive =
              hasLightTool && flashlightOnRef.current && lightingRef.current !== 'daylight';
            if (buildingRef.current === 'campus' && !inputFrozenRef.current) {
              batteryLevelRef.current = stepBattery({
                battery: batteryLevelRef.current,
                dt: delta,
                flashlightActive: flashUserActive,
                difficulty: difficultyRef.current,
              });
            }
            const batPct = batteryLevelRef.current;
            const lowFlicker =
              batPct <= 0
                ? 0.06
                : batPct < 15
                  ? Math.sin(elapsed * 26) > -0.55
                    ? 0.65
                    : 0.14
                  : 1.0;
            const flashActive = flashUserActive && batPct > 0;
            lightingRig.flashlight.intensity = flashUserActive
              ? (buildingRef.current === 'campus' ? 30.0 : 16.0) * lowFlicker
              : 0;
            lightingRig.flashlight.position.set(p.x, eyeY - 0.14, p.z);
            lightingRig.flashlight.target.position.copy(_lookTarget);
            lightingRig.flashlightFill.intensity = flashUserActive
              ? (buildingRef.current === 'campus' ? 2.6 : 1.4) * lowFlicker
              : 0;
            lightingRig.flashlightFill.position.set(p.x, eyeY - 0.1, p.z);

            firstPersonFlashlightRig.update(
              elapsed,
              hasLightTool && !escapedRef.current,
              flashActive,
              localMovingNow,
              localSprintingNow,
              batPct
            );

            // Nearest interactable check filtered to current floor
            let bestItem: InteractableSpec | null = null;
            if (buildingRef.current === 'house' || buildingRef.current === 'campus') {
              const items =
                buildingRef.current === 'campus' ? CAMPUS_HIDE_CABINETS : HOUSE_INTERACTABLES;
              let bestScore = Infinity;
              _fwd.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)).normalize();

              for (const item of items) {
                if (item.floor !== p.floor) continue;
                const dx = item.position[0] - p.x;
                const dz = item.position[2] - p.z;
                const dist = Math.hypot(dx, dz);
                if (dist <= 2.45) {
                  _toItem.set(dx, 0, dz).normalize();
                  const facing = _fwd.dot(_toItem);
                  if (facing > 0.15 || dist < 1.45) {
                    const score = dist - facing * 0.45;
                    if (score < bestScore) {
                      bestScore = score;
                      bestItem = item;
                    }
                  }
                }
              }
            }
            currentNearby = bestItem;
            currentWalkedIn =
              buildingRef.current === 'house' ? getWalkedInHidingSpot(p.x, p.z, p.floor) : null;
            const walkedInId = currentWalkedIn ? currentWalkedIn.id : '';
            document.body.dataset.playerPos = `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.yaw.toFixed(2)}`;

            const roomLabel =
              buildingRef.current === 'campus'
                ? getCampusRoomLabelAt(p.x, p.z, p.floor, onStairsNow)
                : buildingRef.current === 'plaza'
                  ? getPlazaRoomLabelAt(p.x, p.z, p.floor, onStairsNow)
                  : buildingRef.current === 'coe'
                    ? getCoeRoomLabelAt(p.x, p.z)
                    : buildingRef.current === 'osas'
                      ? getOsasRoomLabelAt(p.x, p.z)
                      : getRoomLabelAt(p.x, p.z, p.floor, onStairsNow);
            currentCampusPrompt =
              buildingRef.current === 'campus'
                ? findNearestCampusPrompt(p.x, p.z, p.floor, {
                    collectedBagItems: collectedBagRef.current,
                    collectedClueIds: collectedCluesRef.current,
                    collectedKeyIds: collectedKeysRef.current,
                    unlockedDoorIds: campusLockStateRef.current.unlockedDoors,
                    solvedChallengeIds: solvedChallengesRef.current,
                    collectedBatteryIds: collectedBatteryRef.current,
                    flippedBreakerIds: flippedBreakerRef.current,
                    gateUnlocked: campusLockStateRef.current.gateUnlocked,
                  })
                : null;
            const campusPromptKey = !currentCampusPrompt
              ? ''
              : currentCampusPrompt.kind === 'bag-item'
                ? `bag:${currentCampusPrompt.item.id}`
                : currentCampusPrompt.kind === 'paper-clue'
                  ? `clue:${currentCampusPrompt.clue.id}`
                  : currentCampusPrompt.kind === 'battery-pack'
                    ? `bat:${currentCampusPrompt.batteryPack.id}`
                    : currentCampusPrompt.kind === 'breaker-box'
                      ? `brk:${currentCampusPrompt.breaker.id}:${currentCampusPrompt.flipped}`
                      : currentCampusPrompt.kind === 'key'
                        ? `key:${currentCampusPrompt.keyPickup.id}`
                        : currentCampusPrompt.kind === 'locked-door'
                          ? `door:${currentCampusPrompt.door.id}:${currentCampusPrompt.hasKey}`
                          : currentCampusPrompt.kind === 'main-gate'
                            ? `gate:${currentCampusPrompt.hasMasterKey}:${currentCampusPrompt.gateUnlocked}`
                            : `term:${currentCampusPrompt.challenge.id}:${currentCampusPrompt.solved}:${currentCampusPrompt.unlocked}:${Boolean(currentCampusPrompt.breakerTripped)}`;
            if (campusPromptKey !== p.lastCampusPromptKey) {
              p.lastCampusPromptKey = campusPromptKey;
              onCampusPromptRef.current?.(currentCampusPrompt);
            }

            if (
              nowMs - lastStaminaPushMs >= 160 &&
              (Math.abs(staminaStateRef.current.stamina - lastReportedStamina) >= 1.5 ||
                staminaStateRef.current.exhausted !== lastReportedExhausted)
            ) {
              lastStaminaPushMs = nowMs;
              lastReportedStamina = staminaStateRef.current.stamina;
              lastReportedExhausted = staminaStateRef.current.exhausted;
              onStaminaChangeRef.current?.(
                staminaStateRef.current.stamina,
                staminaStateRef.current.exhausted
              );
            }
            if (
              nowMs - lastBatteryPushMs >= 350 &&
              Math.abs(batteryLevelRef.current - lastReportedBattery) >= 1.0
            ) {
              lastBatteryPushMs = nowMs;
              lastReportedBattery = batteryLevelRef.current;
              onBatteryChangeRef.current?.(batteryLevelRef.current);
            }

            const hasEscapedNow =
              (buildingRef.current === 'house' &&
                exitUnlockedRef.current &&
                p.floor === 0 &&
                p.z > 5.65) ||
              (buildingRef.current === 'campus' &&
                campusLockStateRef.current.gateUnlocked &&
                p.floor === 0 &&
                p.z > CAMPUS_ROAD_BOUNDS.gateZ + 1.45);
            const nearbyId = bestItem ? bestItem.id : '';
            if (
              roomLabel !== p.lastRoom ||
              p.floor !== p.lastFloor ||
              nearbyId !== p.lastNearbyId ||
              walkedInId !== p.lastWalkedInId ||
              (hasEscapedNow && !p.escapedReported)
            ) {
              p.lastRoom = roomLabel;
              p.lastFloor = p.floor;
              p.lastNearbyId = nearbyId;
              p.lastWalkedInId = walkedInId;
              if (hasEscapedNow) p.escapedReported = true;
              onWalkStatusRef.current?.({
                currentRoom: roomLabel,
                activeFloor: p.floor,
                nearbyInteractable: bestItem,
                walkedInSpot: currentWalkedIn,
                escaped: hasEscapedNow,
              });
            }
          }
        } else {
          controls.enabled = true;
          lightingRig.flashlight.intensity = 0;
          lightingRig.flashlightFill.intensity = 0;
          firstPersonFlashlightRig.update(elapsed, false, false, false, false, 100);

          if (cameraTransition.active) {
            const { position, target } = cameraTransition.goal;
            const camDt = isSoftwareGl ? Math.max(delta, 0.25) : delta;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, position.x, 12.0, camDt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, position.y, 12.0, camDt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, position.z, 12.0, camDt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, target.x, 12.0, camDt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, target.y, 12.0, camDt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, target.z, 12.0, camDt);

            if (
              camera.position.distanceTo(position) < 0.05 &&
              controls.target.distanceTo(target) < 0.05
            ) {
              camera.position.copy(position);
              controls.target.copy(target);
              cameraTransition.active = false;
            }
          }
          controls.update();
        }

        const desiredNear = camera.position.y > 35 ? 2.5 : 0.08;
        const desiredFar =
          modeRef.current === 'walk' &&
          buildingRef.current === 'campus' &&
          lightingRef.current !== 'daylight'
            ? isSoftwareGl
              ? 125
              : 165
            : 800;
        if (Math.abs(camera.near - desiredNear) > 0.01 || Math.abs(camera.far - desiredFar) > 1) {
          camera.near = desiredNear;
          camera.far = desiredFar;
          camera.updateProjectionMatrix();
        }
        // Update Hollow Keeper monster & Co-op teammate avatars in Campus Walk Mode
        const inCampusPlay = buildingRef.current === 'campus' && modeRef.current === 'walk';
        if (inCampusPlay && !escapedRef.current) {
          const p = playerRef.current;
          const m = monsterStateRef.current;
          const isHostOrSolo = !coopActiveRef.current || coopIsHostRef.current;

          if (isHostOrSolo && !inputFrozenRef.current) {
            const clearedCount =
              solvedChallengesRef.current.size > 0
                ? Math.min(22, Math.floor((solvedChallengesRef.current.size / 24) * 22))
                : 0;
            const diffPreset = DIFFICULTY_PRESETS[difficultyRef.current];
            const prevMode = m.mode;
            const aiRes = stepMonsterAi(m, {
              dt: delta,
              elapsed,
              playerX: p.x,
              playerZ: p.z,
              playerFloor: p.floor,
              playerFlashlightOn:
                collectedBagRef.current.has('flashlight') &&
                flashlightOnRef.current &&
                batteryLevelRef.current > 0,
              playerIsSprinting: localSprintingNow && localMovingNow,
              playerIsHiding: Boolean(activeHidingSpotRef.current),
              hasFlashlightInBag: collectedBagRef.current.has('flashlight'),
              hasMainGateKey: collectedKeysRef.current.has('key-main-gate'),
              clearedBuildingsCount: clearedCount,
              gateUnlocked: campusLockStateRef.current.gateUnlocked,
              difficultySpeedMult: diffPreset.monsterSpeedMult,
              difficultyDetectMult: diffPreset.detectRangeMult,
            });
            if (aiRes.enteredChase) {
              horrorAudio.playChaseSting();
            } else if (prevMode === 'patrol' && m.mode === 'investigate') {
              horrorAudio.playMonsterGroan();
            }
            if (aiRes.didCapture) {
              onMonsterCaptureRef.current?.();
            }
            if (coopActiveRef.current && coopIsHostRef.current && nowMs - lastMonsterPushMs >= 110) {
              lastMonsterPushMs = nowMs;
              onMonsterBroadcastRef.current?.({
                mode: m.mode,
                x: m.x,
                y: m.y,
                z: m.z,
                yaw: m.yaw,
                floor: m.floor,
                visible: m.visible,
                speed: m.speed,
                threatLevel: m.threatLevel,
                headTilt: m.headTilt,
              });
            }
          } else if (!isHostOrSolo && remoteMonsterRef.current) {
            const rm = remoteMonsterRef.current;
            const lerpT = Math.min(1, delta * 10);
            m.x += (rm.x - m.x) * lerpT;
            m.y += (rm.y - m.y) * lerpT;
            m.z += (rm.z - m.z) * lerpT;
            m.yaw = rm.yaw;
            m.floor = rm.floor;
            m.mode = rm.mode;
            m.visible = rm.visible;
            m.speed = rm.speed;
            m.threatLevel = rm.threatLevel;
            m.headTilt = rm.headTilt;
          }

          hollowKeeperRig.update(elapsed, m);
          if (m.mode !== lastReportedMonsterMode) {
            lastReportedMonsterMode = m.mode;
            document.body.dataset.monsterMode = m.mode;
          }

          const chasingNow = m.mode === 'chase';
          if (!inputFrozenRef.current) {
            horrorAudio.updateTension(m.threatLevel, chasingNow);
          }

          if (
            nowMs - lastThreatPushMs >= 160 &&
            (Math.abs(m.threatLevel - lastReportedThreat) > 0.04 ||
              chasingNow !== lastReportedChasing)
          ) {
            lastThreatPushMs = nowMs;
            lastReportedThreat = m.threatLevel;
            lastReportedChasing = chasingNow;
            onMonsterThreatRef.current?.(m.threatLevel, chasingNow);
          }

          // Broadcast local player pose in co-op
          if (coopActiveRef.current && nowMs - lastPosePushMs >= 85) {
            lastPosePushMs = nowMs;
            onLocalPoseRef.current?.({
              x: p.x,
              y: p.floorY,
              z: p.z,
              yaw: p.yaw,
              floor: p.floor,
              flashlightOn:
                collectedBagRef.current.has('flashlight') &&
                flashlightOnRef.current &&
                batteryLevelRef.current > 0,
              moving: localMovingNow,
              downed: localDownedRef.current,
            });
          }

          // Sync 3D teammate & rival avatars with team-priority distance culling + same-team revive prompt
          const maxRenderedAvatars = isCoarseMobile ? 12 : 36;
          const visibleRemotes = selectVisibleRemotePlayers(
            coopPlayerIdRef.current,
            coopTeamIdRef.current ?? undefined,
            p.x,
            p.z,
            remotePlayersRef.current,
            maxRenderedAvatars,
            90
          );
          const activeRemoteIds = new Set<string>();
          let nearestDowned: { id: string; name: string; dist: number } | null = null;
          for (const rp of visibleRemotes) {
            activeRemoteIds.add(rp.id);
            const displayLabel = rp.teamName ? `[${rp.teamName}] ${rp.name}` : rp.name;
            const displayColor = rp.teamColor ?? rp.color;
            let entry = teammateRigs.get(rp.id);
            if (!entry || entry.color !== displayColor || entry.name !== displayLabel) {
              if (entry) {
                scene.remove(entry.rig.group);
                entry.rig.dispose();
              }
              const rig = buildTeammateAvatar(displayLabel, displayColor);
              scene.add(rig.group);
              entry = { color: displayColor, name: displayLabel, rig };
              teammateRigs.set(rp.id, entry);
            }
            entry.rig.group.visible = true;
            entry.rig.updatePose(
              elapsed,
              rp.x,
              rp.y,
              rp.z,
              rp.yaw,
              rp.moving,
              rp.flashlightOn,
              Boolean(rp.downed)
            );
            if (
              rp.floor === p.floor &&
              !localDownedRef.current &&
              canRevivePlayer(
                coopTeamIdRef.current ?? undefined,
                rp.teamId,
                rp.downed
              )
            ) {
              const d = Math.hypot(rp.x - p.x, rp.z - p.z);
              if (d <= 2.45 && (!nearestDowned || d < nearestDowned.dist)) {
                nearestDowned = { id: rp.id, name: rp.name, dist: d };
              }
            }
          }
          currentNearbyDowned = nearestDowned ? { id: nearestDowned.id, name: nearestDowned.name } : null;
          const nextReviveId = currentNearbyDowned ? currentNearbyDowned.id : '';
          if (nextReviveId !== lastRevivePromptId) {
            lastRevivePromptId = nextReviveId;
            onRevivePromptRef.current?.(currentNearbyDowned);
          }

          for (const [id, entry] of teammateRigs.entries()) {
            if (!activeRemoteIds.has(id)) {
              scene.remove(entry.rig.group);
              entry.rig.dispose();
              teammateRigs.delete(id);
            }
          }
        } else {
          hollowKeeperRig.group.visible = false;
          for (const entry of teammateRigs.values()) {
            entry.rig.group.visible = false;
          }
        }
        // Reset per-frame move flags if no key is currently held
        if (keysDown.size === 0) {
          localMovingNow = false;
          localSprintingNow = false;
        }

        lightingRig.updateAltitudeFog(camera.position.y);
        renderer.render(scene, camera);
        document.body.dataset.drawCalls = String(renderer.info.render.calls);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 30);
      } else {
        tick();
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearKeys);
        document.removeEventListener('visibilitychange', clearKeys);
        renderer.domElement.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        renderer.domElement.removeEventListener('touchstart', onTouchStartLook);
        renderer.domElement.removeEventListener('touchmove', onTouchMoveLook);
        renderer.domElement.removeEventListener('touchend', onTouchEndLook);
        renderer.domElement.removeEventListener('touchcancel', onTouchEndLook);
        controls.removeEventListener('start', cancelCameraTransition);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        campusRig.dispose();
        campusInteractablesRig.dispose();
        extraCampusRig.dispose();
        houseRig.dispose();
        osasRig.dispose();
        coeRig.dispose();
        plazaRig.dispose();
        hollowKeeperRig.dispose();
        camera.remove(firstPersonFlashlightRig.group);
        firstPersonFlashlightRig.dispose();
        for (const entry of teammateRigs.values()) {
          scene.remove(entry.rig.group);
          entry.rig.dispose();
        }
        teammateRigs.clear();
        moteGeo.dispose();
        moteMat.dispose();
        envTexture.dispose();
        renderer.dispose();

        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        runtimeRef.current = null;
      };
    }, []);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      const isCampus = buildingMode === 'campus';
      rt.campusRig.group.visible = isCampus;
      rt.campusInteractablesRig.group.visible = isCampus;
      rt.extraCampusRig.group.visible = isCampus;
      rt.houseRig.group.visible = isCampus || buildingMode === 'house';
      rt.osasRig.group.visible = isCampus || buildingMode === 'osas';
      rt.coeRig.group.visible = isCampus || buildingMode === 'coe';
      rt.plazaRig.group.visible = isCampus || buildingMode === 'plaza';

      rt.houseRig.setStandaloneGroundVisible(!isCampus);
      rt.osasRig.setStandaloneGroundVisible(!isCampus);
      rt.coeRig.setStandaloneGroundVisible(!isCampus);
      rt.plazaRig.setStandaloneGroundVisible(!isCampus);

      rt.osasRig.setIndoorLightsVisible(!isCampus);
      rt.coeRig.setIndoorLightsVisible(!isCampus);
      rt.plazaRig.setIndoorLightsVisible(!isCampus);
      rt.renderer.shadowMap.needsUpdate = rt.renderer.shadowMap.enabled;

      if (isCampus) {
        rt.plazaRig.group.position.set(
          CAMPUS_LOT_TRANSFORMS.plaza.x,
          CAMPUS_LOT_TRANSFORMS.plaza.y,
          CAMPUS_LOT_TRANSFORMS.plaza.z
        );
        rt.plazaRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.plaza.rotY;

        rt.coeRig.group.position.set(
          CAMPUS_LOT_TRANSFORMS.coe.x,
          CAMPUS_LOT_TRANSFORMS.coe.y,
          CAMPUS_LOT_TRANSFORMS.coe.z
        );
        rt.coeRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.coe.rotY;

        rt.osasRig.group.position.set(
          CAMPUS_LOT_TRANSFORMS.osas.x,
          CAMPUS_LOT_TRANSFORMS.osas.y,
          CAMPUS_LOT_TRANSFORMS.osas.z
        );
        rt.osasRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.osas.rotY;

        rt.houseRig.group.position.set(
          CAMPUS_LOT_TRANSFORMS.house.x,
          CAMPUS_LOT_TRANSFORMS.house.y,
          CAMPUS_LOT_TRANSFORMS.house.z
        );
        rt.houseRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.house.rotY;
      } else {
        rt.plazaRig.group.position.set(0, 0, 0);
        rt.plazaRig.group.rotation.y = 0;
        rt.coeRig.group.position.set(0, 0, 0);
        rt.coeRig.group.rotation.y = 0;
        rt.osasRig.group.position.set(0, 0, 0);
        rt.osasRig.group.rotation.y = 0;
        rt.houseRig.group.position.set(0, 0, 0);
        rt.houseRig.group.rotation.y = 0;
      }

      rt.lightingRig.configureForMode(buildingMode);
      rt.controls.maxDistance = isCampus ? 480.0 : 42.0;

      onStatsRef.current?.({
        triangles: isCampus
          ? rt.campusRig.triangleCount +
            rt.extraCampusRig.triangleCount +
            rt.plazaRig.triangleCount +
            rt.coeRig.triangleCount +
            rt.osasRig.triangleCount +
            rt.houseRig.triangleCount
          : buildingMode === 'plaza'
            ? rt.plazaRig.triangleCount
            : buildingMode === 'coe'
              ? rt.coeRig.triangleCount
              : buildingMode === 'osas'
                ? rt.osasRig.triangleCount
                : rt.houseRig.triangleCount,
      });
      const goal = getCameraGoalForRoom(cameraPreset, floorFilter, buildingMode);
      rt.camera.position.copy(goal.position);
      rt.controls.target.copy(goal.target);
      rt.controls.update();
      rt.cameraTransition.active = false;
    }, [buildingMode]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      rt.houseRig.setStudyDigit(studyDigit);
    }, [studyDigit]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      rt.lightingRig.applyPreset(lighting, rt.scene);
    }, [lighting]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      if (mode === 'walk') {
        rt.houseRig.setFloorView('all', false);
        rt.osasRig.setCutaway(false);
        rt.coeRig.setCutaway(false);
        rt.plazaRig.setFloorView('all', false);
        rt.extraCampusRig.setCutaway(false);
        const p = playerRef.current;
        const eyeY = p.floorY + HOUSE_CONSTANTS.playerHeight;
        rt.camera.position.set(p.x, eyeY, p.z);
        rt.camera.lookAt(
          p.x - Math.sin(p.yaw) * Math.cos(p.pitch),
          eyeY + Math.sin(p.pitch),
          p.z - Math.cos(p.yaw) * Math.cos(p.pitch)
        );
      } else {
        rt.houseRig.setFloorView(floorFilter, roofCutaway);
        rt.osasRig.setCutaway(roofCutaway);
        rt.coeRig.setCutaway(roofCutaway);
        rt.plazaRig.setFloorView(floorFilter, roofCutaway);
        rt.extraCampusRig.setCutaway(roofCutaway);
      }
      rt.renderer.shadowMap.needsUpdate = rt.renderer.shadowMap.enabled;
    }, [floorFilter, roofCutaway, mode, buildingMode]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt || mode === 'walk' || cameraRequestNonce === 0) return;
      rt.cameraTransition.goal = getCameraGoalForRoom(cameraPreset, floorFilter, buildingMode);
      rt.cameraTransition.active = true;
    }, [cameraPreset, floorFilter, cameraRequestNonce, mode, buildingMode]);

    return (
      <div className="relative w-full h-full bg-[#08090b]" data-testid="horror-viewport">
        <div ref={mountRef} className="w-full h-full" />
        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#08090b]/95 text-[#e6e4e0] p-6">
            <div className="max-w-sm text-center space-y-2">
              <p className="font-display text-lg">WebGL Context Interrupted</p>
              <p className="text-sm text-[#9c9993]">
                Your browser temporarily suspended 3D rendering. Reload the page to restore the viewport.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
