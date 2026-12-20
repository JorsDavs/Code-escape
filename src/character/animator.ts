import * as THREE from 'three';
import { PoseId } from './dna';
import { CharacterRig } from './sculptor';

export interface AnimatorState {
  twitchPulse: number;
  nextTwitchAt: number;
  twitchHeadZ: number;
  twitchHeadY: number;
  twitchJawBoost: number;
}

export function createAnimatorState(): AnimatorState {
  return {
    twitchPulse: 0,
    nextTwitchAt: 1.8,
    twitchHeadZ: 0,
    twitchHeadY: 0,
    twitchJawBoost: 0,
  };
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

export function updateCharacterPose(
  rig: CharacterRig,
  pose: PoseId,
  elapsed: number,
  delta: number,
  state: AnimatorState,
  instant = false
) {
  const dt = Math.min(0.05, Math.max(0.001, delta));
  const lambda = instant ? 60 : 9.5;
  const { metrics } = rig;

  // Trigger erratic horror neck twitches during 'twitch' pose
  if (pose === 'twitch') {
    if (elapsed >= state.nextTwitchAt) {
      state.twitchPulse = 1.0;
      const dir = Math.sin(elapsed * 71.3) > 0 ? 1 : -1;
      state.twitchHeadZ = dir * (0.28 + Math.abs(Math.cos(elapsed * 19.7)) * 0.34);
      state.twitchHeadY = -dir * (0.18 + Math.abs(Math.sin(elapsed * 33.1)) * 0.25);
      state.twitchJawBoost = 0.26;
      state.nextTwitchAt = elapsed + 2.2 + ((Math.sin(elapsed * 13.7) + 1) * 1.1);
    }
    state.twitchPulse = THREE.MathUtils.damp(state.twitchPulse, 0, 12, dt);
  } else {
    state.twitchPulse = 0;
  }

  const breath = Math.sin(elapsed * 2.1);
  const fastTremor = Math.sin(elapsed * 29.0) * 0.025 * state.twitchPulse;

  let pelvisY = rig.basePelvisY;
  let pelvisRx = 0;
  let pelvisRy = 0;
  let pelvisRz = 0;

  let spineLowerRx = metrics.hunchForwardRad * 0.45;
  let spineLowerRz = 0;
  let spineUpperRx = metrics.hunchForwardRad * 0.55;
  let spineUpperRy = 0;
  let spineUpperRz = metrics.shoulderAsymmetryRad * 0.35;

  let neckRx = -metrics.hunchForwardRad * 0.4;
  let headRx = -0.1;
  let headRy = 0;
  let headRz = metrics.headTiltRad;

  let jawRx = metrics.jawDropAngleRad;

  let shLRx = 0.14;
  let shLRz = -0.18;
  let elLRx = -0.35;
  let wrLRx = 0.2;

  let shRRx = 0.14;
  let shRRz = 0.18;
  let elRRx = -0.35;
  let wrRRx = 0.2;

  let hipLRx = -0.08;
  let kneeLRx = 0.16;
  let ankleLRx = -0.08;

  let hipRRx = -0.08;
  let kneeRRx = 0.16;
  let ankleRRx = -0.08;

  let fingerCurl = 0.42;

  if (pose === 'twitch') {
    pelvisY = rig.basePelvisY - 0.16 + breath * 0.015;
    pelvisRx = 0.1;
    pelvisRy = Math.sin(elapsed * 0.7) * 0.08;

    spineLowerRx = metrics.hunchForwardRad * 0.72 + breath * 0.05;
    spineUpperRx = metrics.hunchForwardRad * 0.85 + 0.24 + breath * 0.06;
    spineUpperRy = Math.sin(elapsed * 0.85) * 0.1;

    neckRx = -0.42 + fastTremor;
    headRx = -0.36 + Math.sin(elapsed * 1.5) * 0.05;
    headRy = state.twitchHeadY * state.twitchPulse + Math.sin(elapsed * 0.95) * 0.12;
    headRz = metrics.headTiltRad * 1.35 + state.twitchHeadZ * state.twitchPulse + fastTremor * 1.6;

    jawRx = metrics.jawDropAngleRad * 1.05 + breath * 0.05 + state.twitchJawBoost * state.twitchPulse;

    // Predatory forward-dangling arms & asymmetric hunched shoulders
    shLRx = -0.32 + Math.sin(elapsed * 1.4) * 0.05;
    shLRz = -0.22;
    elLRx = -0.78 + breath * 0.07;
    wrLRx = 0.42;

    shRRx = -0.18 - Math.sin(elapsed * 1.4) * 0.05;
    shRRz = 0.26;
    elRRx = -0.54 - breath * 0.06;
    wrRRx = 0.52;

    // Deep crouched predatory stance
    hipLRx = -0.44;
    kneeLRx = 0.78;
    ankleLRx = -0.34;
    hipRRx = -0.34;
    kneeRRx = 0.62;
    ankleRRx = -0.28;
    fingerCurl = 0.42 + Math.sin(elapsed * 5.2) * 0.14;
  } else if (pose === 'stalk') {
    const cycle = elapsed * 2.8;
    const stride = Math.sin(cycle);
    const liftL = Math.max(0, Math.cos(cycle));
    const liftR = Math.max(0, -Math.cos(cycle));
    // Asymmetric limping horror gait: right leg drags slightly heavier
    const doubleStep = Math.abs(Math.sin(cycle));

    pelvisY = rig.basePelvisY - 0.14 + doubleStep * 0.045;
    pelvisRx = 0.17;
    pelvisRy = stride * 0.2;
    pelvisRz = Math.cos(cycle) * 0.075;

    spineLowerRx = metrics.hunchForwardRad * 0.85 + doubleStep * 0.04;
    spineLowerRz = -Math.cos(cycle) * 0.11;
    spineUpperRx = metrics.hunchForwardRad * 0.92 + 0.18;
    spineUpperRy = -stride * 0.26;

    neckRx = -0.44;
    headRx = -0.3 + doubleStep * 0.06;
    headRy = stride * 0.09;
    headRz = metrics.headTiltRad * 1.05 + Math.cos(cycle) * 0.06;
    jawRx = metrics.jawDropAngleRad * 0.92 + doubleStep * 0.12;

    shLRx = 0.18 - stride * 0.44;
    shLRz = -0.24;
    elLRx = -0.78 + stride * 0.24;
    wrLRx = 0.34 - stride * 0.12;

    shRRx = 0.22 + stride * 0.42;
    shRRz = 0.26;
    elRRx = -0.72 - stride * 0.24;
    wrRRx = 0.38 + stride * 0.12;

    hipLRx = -0.34 + stride * 0.44;
    kneeLRx = 0.54 + liftL * 0.48;
    ankleLRx = -0.2 - liftL * 0.22;

    hipRRx = -0.36 - stride * 0.42;
    kneeRRx = 0.58 + liftR * 0.44;
    ankleRRx = -0.22 - liftR * 0.2;
    fingerCurl = 0.52 + doubleStep * 0.08;
  } else if (pose === 'lunge') {
    const shriekVib = Math.sin(elapsed * 42.0) * 0.025;
    pelvisY = rig.basePelvisY - 0.19;
    pelvisRx = 0.28;
    pelvisRy = -0.14;

    spineLowerRx = 0.18;
    spineUpperRx = 0.08 + shriekVib;
    spineUpperRy = 0.18;

    neckRx = -0.34;
    headRx = -0.44 + shriekVib;
    headRz = metrics.headTiltRad * 0.6 + shriekVib * 1.8;

    // Maximum jaw unhinge shriek without clipping back into throat
    jawRx = Math.min(0.84, metrics.jawDropAngleRad + 0.18 + Math.sin(elapsed * 20.0) * 0.04);

    // Predatory flared claws reaching forward
    shLRx = -1.18;
    shLRz = -0.42;
    elLRx = -0.58;
    wrLRx = -0.18;

    shRRx = -1.06;
    shRRz = 0.44;
    elRRx = -0.68;
    wrRRx = -0.2;

    hipLRx = -0.54;
    kneeLRx = 0.86;
    ankleLRx = -0.32;

    hipRRx = -0.28;
    kneeRRx = 0.58;
    ankleRRx = -0.3;

    fingerCurl = 0.16; // wide splayed sickle claws
  } else if (pose === 'bind') {
    // Neutral A/T bind pose for rigging & game engine inspection
    pelvisY = rig.basePelvisY;
    pelvisRx = 0;
    pelvisRy = 0;
    pelvisRz = 0;
    spineLowerRx = 0.04;
    spineLowerRz = 0;
    spineUpperRx = 0.04;
    spineUpperRy = 0;
    spineUpperRz = 0;
    neckRx = 0;
    headRx = 0;
    headRy = 0;
    headRz = 0;
    jawRx = metrics.jawDropAngleRad * 0.35;

    shLRx = 0;
    shLRz = -1.15;
    elLRx = -0.08;
    wrLRx = 0;

    shRRx = 0;
    shRRz = 1.15;
    elRRx = -0.08;
    wrRRx = 0;

    hipLRx = 0;
    kneeLRx = 0;
    ankleLRx = 0;
    hipRRx = 0;
    kneeRRx = 0;
    ankleRRx = 0;
    fingerCurl = 0.15;
  }

  rig.pelvisPivot.position.y = dampAngle(rig.pelvisPivot.position.y, pelvisY, lambda, dt);
  rig.pelvisPivot.rotation.x = dampAngle(rig.pelvisPivot.rotation.x, pelvisRx, lambda, dt);
  rig.pelvisPivot.rotation.y = dampAngle(rig.pelvisPivot.rotation.y, pelvisRy, lambda, dt);
  rig.pelvisPivot.rotation.z = dampAngle(rig.pelvisPivot.rotation.z, pelvisRz, lambda, dt);

  rig.spineLowerPivot.rotation.x = dampAngle(rig.spineLowerPivot.rotation.x, spineLowerRx, lambda, dt);
  rig.spineLowerPivot.rotation.z = dampAngle(rig.spineLowerPivot.rotation.z, spineLowerRz, lambda, dt);

  rig.spineUpperPivot.rotation.x = dampAngle(rig.spineUpperPivot.rotation.x, spineUpperRx, lambda, dt);
  rig.spineUpperPivot.rotation.y = dampAngle(rig.spineUpperPivot.rotation.y, spineUpperRy, lambda, dt);
  rig.spineUpperPivot.rotation.z = dampAngle(rig.spineUpperPivot.rotation.z, spineUpperRz, lambda, dt);

  rig.neckPivot.rotation.x = dampAngle(rig.neckPivot.rotation.x, neckRx, lambda, dt);
  rig.headPivot.rotation.x = dampAngle(rig.headPivot.rotation.x, headRx, lambda * 1.4, dt);
  rig.headPivot.rotation.y = dampAngle(rig.headPivot.rotation.y, headRy, lambda * 1.5, dt);
  rig.headPivot.rotation.z = dampAngle(rig.headPivot.rotation.z, headRz, lambda * 1.5, dt);

  rig.jawPivot.rotation.x = dampAngle(rig.jawPivot.rotation.x, jawRx, lambda * 1.3, dt);
  rig.jawPivot.scale.y = THREE.MathUtils.damp(
    rig.jawPivot.scale.y,
    metrics.jawStretchY,
    lambda,
    dt
  );

  rig.shoulderLPivot.rotation.x = dampAngle(rig.shoulderLPivot.rotation.x, shLRx, lambda, dt);
  rig.shoulderLPivot.rotation.z = dampAngle(rig.shoulderLPivot.rotation.z, shLRz, lambda, dt);
  rig.elbowLPivot.rotation.x = dampAngle(rig.elbowLPivot.rotation.x, elLRx, lambda, dt);
  rig.wristLPivot.rotation.x = dampAngle(rig.wristLPivot.rotation.x, wrLRx, lambda, dt);

  rig.shoulderRPivot.rotation.x = dampAngle(rig.shoulderRPivot.rotation.x, shRRx, lambda, dt);
  rig.shoulderRPivot.rotation.z = dampAngle(rig.shoulderRPivot.rotation.z, shRRz, lambda, dt);
  rig.elbowRPivot.rotation.x = dampAngle(rig.elbowRPivot.rotation.x, elRRx, lambda, dt);
  rig.wristRPivot.rotation.x = dampAngle(rig.wristRPivot.rotation.x, wrRRx, lambda, dt);

  rig.hipLPivot.rotation.x = dampAngle(rig.hipLPivot.rotation.x, hipLRx, lambda, dt);
  rig.kneeLPivot.rotation.x = dampAngle(rig.kneeLPivot.rotation.x, kneeLRx, lambda, dt);
  rig.ankleLPivot.rotation.x = dampAngle(rig.ankleLPivot.rotation.x, ankleLRx, lambda, dt);

  rig.hipRPivot.rotation.x = dampAngle(rig.hipRPivot.rotation.x, hipRRx, lambda, dt);
  rig.kneeRPivot.rotation.x = dampAngle(rig.kneeRPivot.rotation.x, kneeRRx, lambda, dt);
  rig.ankleRPivot.rotation.x = dampAngle(rig.ankleRPivot.rotation.x, ankleRRx, lambda, dt);

  for (let i = 0; i < rig.fingersL.length; i++) {
    const f = rig.fingersL[i];
    const spasm = pose === 'twitch' ? Math.sin(elapsed * 7 + i * 1.7) * 0.11 : 0;
    f.rotation.x = dampAngle(f.rotation.x, fingerCurl + spasm, lambda, dt);
  }
  for (let i = 0; i < rig.fingersR.length; i++) {
    const f = rig.fingersR[i];
    const spasm = pose === 'twitch' ? Math.cos(elapsed * 6.3 + i * 2.1) * 0.11 : 0;
    f.rotation.x = dampAngle(f.rotation.x, fingerCurl + spasm, lambda, dt);
  }

  // Dying PC cooling fan sputter & crimson hardware fault LED pulse
  if (rig.fanHubPivot) {
    const fanSpeed = pose === 'lunge' ? 22.0 : pose === 'bind' ? 0.5 : 7.5;
    const stutter = Math.sin(elapsed * 11.3) > -0.35 ? 1.0 : 0.15;
    rig.fanHubPivot.rotation.z -= dt * fanSpeed * stutter;
  }
  const ledStrobe =
    pose === 'lunge'
      ? 1.4 + Math.abs(Math.sin(elapsed * 24.0)) * 1.4
      : 0.7 + Math.max(0, Math.sin(elapsed * 6.2 + state.twitchPulse * 8.0)) * 1.3;
  for (const led of rig.faultLeds) {
    led.emissiveIntensity = ledStrobe;
  }
}

export function bakeCharacterAnimationClips(rig: CharacterRig): THREE.AnimationClip[] {
  const animatedBones: THREE.Object3D[] = [
    rig.pelvisPivot,
    rig.spineLowerPivot,
    rig.spineUpperPivot,
    rig.neckPivot,
    rig.headPivot,
    rig.jawPivot,
    rig.shoulderLPivot,
    rig.elbowLPivot,
    rig.wristLPivot,
    rig.shoulderRPivot,
    rig.elbowRPivot,
    rig.wristRPivot,
    rig.hipLPivot,
    rig.kneeLPivot,
    rig.ankleLPivot,
    rig.hipRPivot,
    rig.kneeRPivot,
    rig.ankleRPivot,
  ];
  if (rig.fanHubPivot) {
    animatedBones.push(rig.fanHubPivot);
  }

  // Snapshot live transforms so baking never disturbs viewport state
  const saved = animatedBones.map((b) => ({
    pos: b.position.clone(),
    quat: b.quaternion.clone(),
    scale: b.scale.clone(),
  }));

  const sampleClip = (
    clipName: string,
    pose: PoseId,
    durationSec: number,
    fps = 24
  ): THREE.AnimationClip => {
    const steps = Math.max(8, Math.round(durationSec * fps));
    const times: number[] = [];
    const posValues: number[] = [];
    const quatMaps = new Map<string, number[]>();
    for (const b of animatedBones) {
      quatMaps.set(b.name, []);
    }

    const tempState = createAnimatorState();
    if (rig.fanHubPivot) {
      rig.fanHubPivot.rotation.z = 0;
    }

    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * durationSec;
      times.push(t);
      updateCharacterPose(rig, pose, t, 1 / fps, tempState, true);
      if (rig.fanHubPivot) {
        rig.fanHubPivot.rotation.z = -(s / steps) * Math.PI * 2;
      }

      posValues.push(
        rig.pelvisPivot.position.x,
        rig.pelvisPivot.position.y,
        rig.pelvisPivot.position.z
      );

      for (const b of animatedBones) {
        const arr = quatMaps.get(b.name)!;
        arr.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      }
    }

    const tracks: THREE.KeyframeTrack[] = [
      new THREE.VectorKeyframeTrack(`${rig.pelvisPivot.name}.position`, times, posValues),
    ];
    for (const b of animatedBones) {
      tracks.push(
        new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, quatMaps.get(b.name)!)
      );
    }
    return new THREE.AnimationClip(clipName, durationSec, tracks);
  };

  // Exact full cycle duration for seamless Walk loop: 2 * PI / 2.8 rad/s
  const walkPeriod = (Math.PI * 2) / 2.8;
  const clips = [
    sampleClip('Walk', 'stalk', walkPeriod, 24),
    sampleClip('IdleTwitch', 'twitch', 2.4, 24),
    sampleClip('LungeShriek', 'lunge', 1.4, 24),
  ];

  // Restore exact live state
  for (let i = 0; i < animatedBones.length; i++) {
    animatedBones[i].position.copy(saved[i].pos);
    animatedBones[i].quaternion.copy(saved[i].quat);
    animatedBones[i].scale.copy(saved[i].scale);
  }

  return clips;
}
