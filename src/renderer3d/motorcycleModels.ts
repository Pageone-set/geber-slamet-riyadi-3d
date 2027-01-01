import * as THREE from 'three';
import type { BikeType } from '../shared/types';
import type { BikeAnchors } from './bikeParts';
import { buildBebekBike } from './bikes/bebekBike';
import { buildMaticBike } from './bikes/maticBike';
import { buildSportBike } from './bikes/sportBike';
import { buildVespaBike } from './bikes/vespaBike';

export interface MotorcycleBuildResult {
  frontWheel: THREE.Object3D;
  rearWheel: THREE.Object3D;
  forkGroup: THREE.Group;
  rimGlowMat: THREE.MeshBasicMaterial;
  baseRimGlowHex: number;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  flameMat: THREE.MeshBasicMaterial;
  exhaustY: number;
  exhaustZ: number;
  exhaustX: number;
  anchors: BikeAnchors;
}

/**
 * Clean 1-file-per-motorcycle dispatcher (ZERO raw BoxGeometry constructors).
 */
export function buildMotorcycle(
  bikeType: BikeType,
  riderColorHex: string,
  modelGroup: THREE.Group,
): MotorcycleBuildResult {
  const core =
    bikeType === 'bebek'
      ? buildBebekBike(riderColorHex, modelGroup)
      : bikeType === 'matic'
        ? buildMaticBike(riderColorHex, modelGroup)
        : bikeType === 'sport'
          ? buildSportBike(riderColorHex, modelGroup)
          : buildVespaBike(riderColorHex, modelGroup);

  // Shared 3-Tier NOS Exhaust Flames
  const flameGeo = new THREE.ConeGeometry(0.14, 1.35, 10);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, -0.68);
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(2.5),
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(-core.exhaustX, core.exhaustY, core.exhaustZ);
  flameRight.scale.setScalar(0.001);
  modelGroup.add(flameRight);

  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(core.exhaustX, core.exhaustY, core.exhaustZ);
  flameLeft.scale.setScalar(0.001);
  modelGroup.add(flameLeft);

  return {
    ...core,
    flameLeft,
    flameRight,
    flameMat,
  };
}
