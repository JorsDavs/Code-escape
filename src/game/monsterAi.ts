import type { FloorIndex } from '../house/layout';

export type MonsterAiMode = 'tease' | 'patrol' | 'investigate' | 'chase' | 'cooldown';

export interface MonsterWaypoint {
  x: number;
  z: number;
  floor: FloorIndex;
}

export interface MonsterAiState {
  mode: MonsterAiMode;
  x: number;
  y: number;
  z: number;
  yaw: number;
  floor: FloorIndex;
  waypointIndex: number;
  investigateX: number;
  investigateZ: number;
  investigateTimer: number;
  chaseLoseTimer: number;
  cooldownTimer: number;
  teaseTimer: number;
  teaseIndex: number;
  visible: boolean;
  speed: number;
  threatLevel: number; // 0..1 proximity & chase tension
  headTilt: number;
  hitFlashTimer: number;
}

export interface MonsterTickInput {
  dt: number;
  elapsed: number;
  playerX: number;
  playerZ: number;
  playerFloor: FloorIndex;
  playerFlashlightOn: boolean;
  playerIsSprinting: boolean;
  playerIsHiding: boolean;
  hasFlashlightInBag: boolean;
  hasMainGateKey: boolean;
  clearedBuildingsCount: number;
  gateUnlocked: boolean;
  difficultySpeedMult?: number;
  difficultyDetectMult?: number;
}

export interface MonsterTickResult {
  didCapture: boolean;
  enteredChase: boolean;
  teaseVanished: boolean;
  distanceToPlayer: number;
}

export const MONSTER_PATROL_WAYPOINTS: readonly MonsterWaypoint[] = [
  { x: 0, z: 286, floor: 0 },
  { x: 0, z: 240, floor: 0 },
  { x: 0, z: 194, floor: 0 },
  { x: 0, z: 148, floor: 0 },
  { x: 0, z: 112, floor: 0 },
  { x: 0, z: 76, floor: 0 },
  { x: 0, z: 34, floor: 0 },
  { x: -16, z: 34, floor: 0 },
  { x: 0, z: 18, floor: 0 },
  { x: 16, z: 34, floor: 0 },
  { x: 0, z: 91, floor: 0 },
  { x: 24, z: 91, floor: 0 },
  { x: 34, z: 91, floor: 0 },
  { x: 0, z: -18.5, floor: 0 },
  { x: -56, z: -18.5, floor: 0 },
  { x: 0, z: -114, floor: 0 },
  { x: 56, z: -18.5, floor: 0 },
];

export const MONSTER_TEASE_SPOTS: readonly MonsterWaypoint[] = [
  { x: 0, z: 294, floor: 0 },
  { x: 12.5, z: 260, floor: 0 },
  { x: -2.2, z: 218, floor: 0 },
];

export const SAFE_CHECKPOINT_SPAWN = {
  x: 0,
  z: 318,
  floor: 0 as FloorIndex,
  yaw: 0,
};

export function createInitialMonsterState(): MonsterAiState {
  const tease = MONSTER_TEASE_SPOTS[0];
  return {
    mode: 'tease',
    x: tease.x,
    y: 0,
    z: tease.z,
    yaw: 0,
    floor: 0,
    waypointIndex: 1,
    investigateX: 0,
    investigateZ: 91,
    investigateTimer: 0,
    chaseLoseTimer: 0,
    cooldownTimer: 0,
    teaseTimer: 0,
    teaseIndex: 0,
    visible: true,
    speed: 0,
    threatLevel: 0,
    headTilt: 0,
    hitFlashTimer: 0,
  };
}

export function notifyMonsterNoise(
  state: MonsterAiState,
  x: number,
  z: number,
  severity: 'soft' | 'loud'
): void {
  if (state.mode === 'tease' || state.mode === 'cooldown') return;
  const dist = Math.hypot(x - state.x, z - state.z);
  const hearingRadius = severity === 'loud' ? 88 : 42;
  if (dist > hearingRadius && severity !== 'loud') return;

  state.investigateX = x;
  state.investigateZ = z;
  state.investigateTimer = severity === 'loud' ? 9.5 : 5.5;
  if (state.mode === 'patrol') {
    state.mode = 'investigate';
  }
  if (severity === 'loud' && dist < 38) {
    state.mode = 'chase';
    state.chaseLoseTimer = 5.5;
  }
}

export function respawnMonsterAfterCapture(state: MonsterAiState): void {
  state.mode = 'cooldown';
  state.cooldownTimer = 9.0;
  state.visible = false;
  state.x = 0;
  state.z = 52;
  state.y = 0;
  state.floor = 0;
  state.speed = 0;
  state.threatLevel = 0;
  state.chaseLoseTimer = 0;
  state.investigateTimer = 0;
}

function moveToward(
  state: MonsterAiState,
  targetX: number,
  targetZ: number,
  moveSpeed: number,
  dt: number
): number {
  const dx = targetX - state.x;
  const dz = targetZ - state.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.05) {
    const step = Math.min(dist, moveSpeed * dt);
    state.x += (dx / dist) * step;
    state.z += (dz / dist) * step;
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - state.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.yaw += diff * Math.min(1, dt * 6.5);
  }
  state.speed = moveSpeed;
  return dist;
}

export function stepMonsterAi(state: MonsterAiState, input: MonsterTickInput): MonsterTickResult {
  const {
    dt,
    elapsed,
    playerX,
    playerZ,
    playerFloor,
    playerFlashlightOn,
    playerIsSprinting,
    playerIsHiding,
    hasFlashlightInBag,
    hasMainGateKey,
    clearedBuildingsCount,
    gateUnlocked,
  } = input;

  let didCapture = false;
  let enteredChase = false;
  let teaseVanished = false;

  const dx = playerX - state.x;
  const dz = playerZ - state.z;
  const dist = Math.hypot(dx, dz);
  const sameFloor = state.floor === playerFloor;

  // Gentle escalation: gets faster & keener as player clears more stages
  const speedMult = input.difficultySpeedMult ?? 1.0;
  const detectMult = input.difficultyDetectMult ?? 1.0;
  const escalation = Math.min(1, clearedBuildingsCount / 22);
  const patrolSpeed = (2.6 + escalation * 1.1) * speedMult;
  const investigateSpeed = (3.9 + escalation * 1.3) * speedMult;
  const chaseSpeed = (hasMainGateKey
    ? 6.15 // Final Gate Sprint climax
    : 4.85 + escalation * 1.3) * speedMult;

  // Flashlight dilemma: bright light doubles detection distance!
  const baseDetectRange = playerFlashlightOn ? 23.5 : 9.0;
  const detectRange = (baseDetectRange + escalation * 5.0 + (playerIsSprinting ? 4.5 : 0)) * detectMult;

  if (state.hitFlashTimer > 0) {
    state.hitFlashTimer = Math.max(0, state.hitFlashTimer - dt);
  }

  // TEASE PHASE (Before player grabs the flashlight): creepy distant sightings, no chase/death
  if (state.mode === 'tease') {
    if (hasFlashlightInBag || clearedBuildingsCount > 0) {
      // Transition cleanly into real stalking far north of the player
      state.mode = 'patrol';
      state.visible = true;
      state.x = 0;
      state.z = 92;
      state.y = 0;
      state.waypointIndex = 5;
      state.speed = patrolSpeed;
      state.threatLevel = 0;
      return { didCapture: false, enteredChase: false, teaseVanished: false, distanceToPlayer: Math.hypot(playerX - state.x, playerZ - state.z) };
    } else {
      state.visible = true;
      state.speed = 0;
      const spot = MONSTER_TEASE_SPOTS[state.teaseIndex % MONSTER_TEASE_SPOTS.length];
      state.x = spot.x;
      state.z = spot.z;
      state.y = 0;
      state.yaw = Math.atan2(playerX - state.x, playerZ - state.z);
      state.headTilt = Math.sin(elapsed * 0.9) * 0.28 + 0.12;
      state.teaseTimer += dt;
      if (dist < 18.5) {
        teaseVanished = true;
        state.teaseIndex = (state.teaseIndex + 1) % MONSTER_TEASE_SPOTS.length;
        state.teaseTimer = 0;
        const nextSpot = MONSTER_TEASE_SPOTS[state.teaseIndex];
        state.x = nextSpot.x;
        state.z = nextSpot.z;
      }
      state.threatLevel = Math.max(0, Math.min(0.42, (48 - dist) / 60));
      return { didCapture: false, enteredChase: false, teaseVanished, distanceToPlayer: dist };
    }
  }

  // COOLDOWN after capture (safe grace period)
  if (state.mode === 'cooldown') {
    state.cooldownTimer -= dt;
    state.visible = false;
    state.speed = 0;
    state.threatLevel = 0;
    if (state.cooldownTimer <= 0) {
      state.mode = 'patrol';
      state.visible = true;
      state.waypointIndex = playerZ > 90 ? 3 : 1;
      const wp = MONSTER_PATROL_WAYPOINTS[state.waypointIndex];
      state.x = wp.x;
      state.z = wp.z;
    }
    return { didCapture: false, enteredChase: false, teaseVanished: false, distanceToPlayer: dist };
  }

  // Final Gate Sprint Twist: once Main Gate Master Key is held (and gate still shut), stalk hard toward player!
  if (hasMainGateKey && !gateUnlocked && !playerIsHiding) {
    if (state.mode !== 'chase') {
      enteredChase = true;
      state.mode = 'chase';
      state.visible = true;
      // Place fairly behind player along avenue if super far away
      if (dist > 65) {
        state.x = playerX;
        state.z = Math.max(20, playerZ - 34);
        state.floor = 0;
      }
    }
    state.chaseLoseTimer = 8.0;
  }

  // Detection logic
  const canSeePlayer =
    sameFloor &&
    (!playerIsHiding || (state.mode === 'chase' && dist < 2.2)) &&
    dist <= detectRange;

  if (canSeePlayer && state.mode !== 'chase') {
    state.mode = 'chase';
    state.chaseLoseTimer = 4.6 + escalation * 2.0;
    enteredChase = true;
  } else if (playerIsSprinting && sameFloor && !playerIsHiding && dist < 28 && state.mode === 'patrol') {
    notifyMonsterNoise(state, playerX, playerZ, 'soft');
  }

  if (state.mode === 'patrol') {
    state.visible = true;
    state.headTilt = Math.sin(elapsed * 0.7) * 0.14;
    const wp = MONSTER_PATROL_WAYPOINTS[state.waypointIndex % MONSTER_PATROL_WAYPOINTS.length];
    state.floor = wp.floor;
    const dWp = moveToward(state, wp.x, wp.z, patrolSpeed, dt);
    if (dWp < 1.8) {
      state.waypointIndex = (state.waypointIndex + 1) % MONSTER_PATROL_WAYPOINTS.length;
    }
  } else if (state.mode === 'investigate') {
    state.visible = true;
    state.headTilt = Math.sin(elapsed * 2.1) * 0.25;
    state.investigateTimer -= dt;
    const dInv = moveToward(state, state.investigateX, state.investigateZ, investigateSpeed, dt);
    if (dInv < 1.6 || state.investigateTimer <= 0) {
      state.mode = 'patrol';
    }
  } else if (state.mode === 'chase') {
    state.visible = true;
    state.headTilt = 0.24 + Math.sin(elapsed * 6.5) * 0.1;
    if (playerIsHiding && dist > 2.6) {
      // Hiding breaks pursuit faster!
      state.chaseLoseTimer -= dt * 1.9;
    } else if (canSeePlayer) {
      state.chaseLoseTimer = 4.2 + escalation * 1.8;
    } else {
      state.chaseLoseTimer -= dt;
    }

    moveToward(state, playerX, playerZ, chaseSpeed, dt);

    // Check capture (fair close range, never captures through hiding unless right on top)
    if (sameFloor && dist < 1.55 && (!playerIsHiding || dist < 0.9)) {
      didCapture = true;
      state.hitFlashTimer = 0.9;
      respawnMonsterAfterCapture(state);
    } else if (state.chaseLoseTimer <= 0) {
      state.mode = 'investigate';
      state.investigateX = playerX;
      state.investigateZ = playerZ;
      state.investigateTimer = 4.5;
    }
  }

  // Smooth threat tension meter (0..1) for heartbeat / screen vignette / audio
  const proximityThreat = sameFloor ? Math.max(0, Math.min(1, (30 - dist) / 26)) : 0;
  const targetThreat =
    state.mode === 'chase'
      ? Math.max(0.55, Math.min(1, 0.55 + proximityThreat * 0.45))
      : state.mode === 'investigate'
        ? proximityThreat * 0.72
        : proximityThreat * 0.45;
  state.threatLevel += (targetThreat - state.threatLevel) * Math.min(1, dt * 4.5);

  return {
    didCapture,
    enteredChase,
    teaseVanished,
    distanceToPlayer: Math.hypot(playerX - state.x, playerZ - state.z),
  };
}
