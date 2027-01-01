import * as THREE from 'three';
import {
  buildSculptedLimbGeo,
  MAT,
  orientLimbSegment,
  solveTwoBoneIK,
} from '../bikeParts';

export interface LimbRestTransforms {
  leftArm: THREE.Euler;
  rightArm: THREE.Euler;
  leftElbow: THREE.Euler;
  rightElbow: THREE.Euler;
  leftLeg: THREE.Euler;
  rightLeg: THREE.Euler;
  leftKnee: THREE.Euler;
  rightKnee: THREE.Euler;
}

export interface RiderRigParts {
  riderGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  flutterGroup: THREE.Group | null;
  visorGlowMat: THREE.MeshBasicMaterial;
  restTransforms: LimbRestTransforms;
}

/**
 * Analytic 2-bone IK limb builder using sculpted LatheGeometry contours.
 * Upper & lower pivots rest at rotation (0,0,0) so melee swings pivot cleanly!
 */
export function buildIKLimb(opts: {
  rootPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  upperLen: number;
  lowerLen: number;
  poleDir: THREE.Vector3;
  upperRadiusTop: number;
  upperRadiusMid: number;
  upperRadiusBot: number;
  lowerRadiusTop: number;
  lowerRadiusMid: number;
  lowerRadiusBot: number;
  upperMat: THREE.Material;
  lowerMat: THREE.Material;
  jointMat: THREE.Material;
  endDecorator: (localTip: THREE.Vector3, dir: THREE.Vector3) => THREE.Object3D;
  kneeSliderSide?: 1 | -1;
}): { upperGroup: THREE.Group; lowerGroup: THREE.Group } {
  const { jointPos, clampedTarget } = solveTwoBoneIK(
    opts.rootPos,
    opts.targetPos,
    opts.upperLen,
    opts.lowerLen,
    opts.poleDir,
  );

  const vUpper = jointPos.clone().sub(opts.rootPos);
  const vLower = clampedTarget.clone().sub(jointPos);

  const upperGroup = new THREE.Group();
  upperGroup.position.copy(opts.rootPos);
  upperGroup.add(
    new THREE.Mesh(new THREE.SphereGeometry(opts.upperRadiusTop * 1.04, 10, 8), opts.upperMat),
  );

  const uLen = Math.max(0.05, vUpper.length());
  const upperMesh = new THREE.Mesh(
    buildSculptedLimbGeo(uLen, opts.upperRadiusBot, opts.upperRadiusMid, opts.upperRadiusTop, 0.58, 12),
    opts.upperMat,
  );
  orientLimbSegment(upperMesh, new THREE.Vector3(0, 0, 0), vUpper);
  upperGroup.add(upperMesh);

  const lowerGroup = new THREE.Group();
  lowerGroup.position.copy(vUpper);
  lowerGroup.add(
    new THREE.Mesh(new THREE.SphereGeometry(opts.upperRadiusBot * 1.02, 10, 8), opts.jointMat),
  );

  if (opts.kneeSliderSide) {
    const slider = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.052, 4, 8), MAT.carbon);
    slider.position.set(opts.kneeSliderSide * 0.06, 0.0, 0.035);
    lowerGroup.add(slider);
  }

  const lLen = Math.max(0.05, vLower.length());
  const lowerMesh = new THREE.Mesh(
    buildSculptedLimbGeo(lLen, opts.lowerRadiusBot, opts.lowerRadiusMid, opts.lowerRadiusTop, 0.64, 12),
    opts.lowerMat,
  );
  orientLimbSegment(lowerMesh, new THREE.Vector3(0, 0, 0), vLower);
  lowerGroup.add(lowerMesh);

  lowerGroup.add(opts.endDecorator(vLower, vLower.clone().normalize()));
  upperGroup.add(lowerGroup);
  return { upperGroup, lowerGroup };
}

export function captureRestTransforms(
  leftArm: THREE.Group,
  rightArm: THREE.Group,
  leftElbow: THREE.Group,
  rightElbow: THREE.Group,
  leftLeg: THREE.Group,
  rightLeg: THREE.Group,
  leftKnee: THREE.Group,
  rightKnee: THREE.Group,
): LimbRestTransforms {
  return {
    leftArm: leftArm.rotation.clone(),
    rightArm: rightArm.rotation.clone(),
    leftElbow: leftElbow.rotation.clone(),
    rightElbow: rightElbow.rotation.clone(),
    leftLeg: leftLeg.rotation.clone(),
    rightLeg: rightLeg.rotation.clone(),
    leftKnee: leftKnee.rotation.clone(),
    rightKnee: rightKnee.rotation.clone(),
  };
}
