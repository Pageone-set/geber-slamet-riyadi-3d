import * as THREE from 'three';
import type { BikeType } from '../shared/types';
import {
  buildCurvedTube,
  buildFlatRibbon,
  buildSculptedLimbGeo,
  MAT,
  orientLimbSegment,
  solveTwoBoneIK,
  type BikeAnchors,
} from './bikeParts';
import {
  createBatikScarfTexture,
  createRiderFaceTexture,
  createRiderOutfitTexture,
} from './textures';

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
 * Build a V-tapered athletic 1:6 torso using LatheGeometry (non-capsule!).
 */
function buildAthleticTorsoGeo(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.142, 0.14), // waist
    new THREE.Vector2(0.165, 0.28), // ribcage
    new THREE.Vector2(0.198, 0.42), // broad chest
    new THREE.Vector2(0.185, 0.5),  // shoulders slope
    new THREE.Vector2(0.09, 0.53),  // neck base
    new THREE.Vector2(0.0, 0.53),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.06, 1.0, 0.72);
  return geo;
}

/**
 * Build a 2-segment articulated limb anchored EXACTLY from `rootPos` → `targetPos`
 * using analytic 2-bone IK (`solveTwoBoneIK`).
 * Upper & lower joints rest at rotation (0,0,0) so melee swings pivot cleanly!
 */
function buildIKLimb(opts: {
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

  // Shoulder / hip ball joint
  upperGroup.add(new THREE.Mesh(new THREE.SphereGeometry(opts.upperRadiusTop * 1.04, 10, 8), opts.upperMat));

  // Sculpted anatomical Lathe upper limb segment (muscle / sleeve / pant contour!)
  const uLen = Math.max(0.05, vUpper.length());
  const upperMesh = new THREE.Mesh(
    buildSculptedLimbGeo(uLen, opts.upperRadiusBot, opts.upperRadiusMid, opts.upperRadiusTop, 0.58, 12),
    opts.upperMat,
  );
  orientLimbSegment(upperMesh, new THREE.Vector3(0, 0, 0), vUpper);
  upperGroup.add(upperMesh);

  // Lower pivot anchored at exact solved elbow / knee position
  const lowerGroup = new THREE.Group();
  lowerGroup.position.copy(vUpper);

  // Elbow / knee joint sphere
  lowerGroup.add(new THREE.Mesh(new THREE.SphereGeometry(opts.upperRadiusBot * 1.02, 10, 8), opts.jointMat));

  if (opts.kneeSliderSide) {
    const slider = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.052, 4, 8), MAT.carbon);
    slider.position.set(opts.kneeSliderSide * 0.06, 0.0, 0.035);
    lowerGroup.add(slider);
  }

  // Sculpted anatomical Lathe lower limb segment
  const lLen = Math.max(0.05, vLower.length());
  const lowerMesh = new THREE.Mesh(
    buildSculptedLimbGeo(lLen, opts.lowerRadiusBot, opts.lowerRadiusMid, opts.lowerRadiusTop, 0.64, 12),
    opts.lowerMat,
  );
  orientLimbSegment(lowerMesh, new THREE.Vector3(0, 0, 0), vLower);
  lowerGroup.add(lowerMesh);

  // Hand / glove OR 2-part boot/sneaker locked squarely onto target anchor!
  const endObj = opts.endDecorator(vLower, vLower.clone().normalize());
  lowerGroup.add(endObj);

  upperGroup.add(lowerGroup);
  return { upperGroup, lowerGroup };
}

/**
 * 4 High-Craft Hybrid 1:6 Lokal Road Rash Riders matching docs/assets/char_var_b_lokal_roadrash.jpg!
 * - True front-facing curved visors centered dead-on +Z (ZERO sideways visor bug!)
 * - Analytic 2-bone IK arms & legs locked onto each bike's exact grips & footpegs!
 * - ZERO new THREE.BoxGeometry!
 */
export function buildRiderForBike(
  bikeType: BikeType,
  anchors: BikeAnchors,
): RiderRigParts {
  const isSport = bikeType === 'sport';
  const isMatic = bikeType === 'matic';
  const isVespa = bikeType === 'vespa';

  const riderGroup = new THREE.Group();

  const outfitTex = createRiderOutfitTexture(bikeType);
  const jacketMat = new THREE.MeshStandardMaterial({
    map: outfitTex,
    roughness: bikeType === 'bebek' ? 0.34 : 0.72,
    metalness: bikeType === 'bebek' ? 0.2 : 0.06,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: isSport ? 0x161922 : isMatic ? 0x0f766e : isVespa ? 0x52613a : 0xdc2626,
    roughness: isSport ? 0.8 : isMatic ? 0.48 : isVespa ? 0.84 : 0.34,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isVespa ? 0x26416b : bikeType === 'bebek' ? 0x1c212c : 0x161922,
    roughness: 0.78,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: isSport ? 0x1c1917 : isMatic ? 0xf8fafc : isVespa ? 0x78350f : 0xdc2626,
    roughness: isSport ? 0.62 : 0.42,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: isMatic || isVespa ? 0xe2e8f0 : 0x11151d,
    roughness: 0.82,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1f29, roughness: 0.58 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9936d, roughness: 0.64 });

  // Seated Pelvis anchored directly on bike's seatPos
  const seatV = new THREE.Vector3(...anchors.seatPos);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.16, 8, 12), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.84, 1.0, 0.92);
  pelvis.position.set(seatV.x, seatV.y + 0.08, seatV.z);
  riderGroup.add(pelvis);

  // V-tapered Athletic Torso Pivot
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(seatV.x, seatV.y + 0.12, seatV.z + 0.02);
  torsoGroup.rotation.x = anchors.torsoLean;
  riderGroup.add(torsoGroup);

  const torsoGeo = buildAthleticTorsoGeo();
  const chest = new THREE.Mesh(torsoGeo, jacketMat);
  torsoGroup.add(chest);

  // Neck cylinder
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.13, 12), skinMat);
  neck.position.set(0, 0.56, 0.015);
  torsoGroup.add(neck);

  // -------------------------------------------------------------------------
  // Helmet Shell (Exact Front-Facing +Z Geometry — Visor Centered at phi=PI/2!)
  // Dome surface front +Z = 0.195 * 1.07 = 0.2086m
  // Visor surface front +Z = 0.204 * 1.11 = 0.2264m (+1.8cm proud of dome!)
  // -------------------------------------------------------------------------
  const helmetColor = isSport ? 0x1b1e26 : isMatic ? 0x06b6d4 : isVespa ? 0x4f301b : 0xdc2626;
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetColor,
    roughness: isSport ? 0.58 : 0.14,
    metalness: isSport ? 0.24 : 0.36,
    clearcoat: isSport ? 0.18 : 0.95,
    clearcoatRoughness: 0.06,
  });
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.72, 0.03);
  // Counter-tilt helmet slightly forward/up so rider looks ahead down Slamet Riyadi!
  helmetGroup.rotation.x = -anchors.torsoLean * 0.72;
  torsoGroup.add(helmetGroup);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.195, 22, 18), helmetMat);
  helmetShell.scale.set(0.94, 1.0, 1.07);
  helmetGroup.add(helmetShell);

  const visorHex = isSport ? 0xff6a00 : isMatic ? 0x22d3ee : isVespa ? 0xfbbf24 : 0xfbbf24;
  const visorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(visorHex).multiplyScalar(1.95),
    toneMapped: false,
  });
  let flutterGroup: THREE.Group | null = null;

  if (isSport) {
    // RIDER 1 — Streetfighter Cakil (matte-black Cakil + orange goggles + denim vest/hoodie)
    const chinBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.15, 6, 10), helmetMat);
    chinBar.rotation.z = Math.PI / 2;
    chinBar.position.set(0, -0.095, 0.17);
    helmetGroup.add(chinBar);
    // Chin vent slats
    for (const vx of [-0.045, 0, 0.045]) {
      const slat = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.036, 4, 6), MAT.darkMetal);
      slat.position.set(vx, -0.095, 0.236);
      helmetGroup.add(slat);
    }
    const peak = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 8), helmetMat);
    peak.scale.set(1.02, 0.2, 0.56);
    peak.position.set(0, 0.12, 0.15);
    helmetGroup.add(peak);

    // Goggle strap around shell + proud dual-frame HDR orange goggles facing +Z!
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.022, 6, 22), MAT.darkMetal);
    strap.rotation.x = Math.PI / 2;
    strap.scale.set(0.95, 1.08, 1.0);
    strap.position.set(0, 0.02, 0.0);
    helmetGroup.add(strap);
    const frame = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 18, 10, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.24),
      MAT.darkMetal,
    );
    frame.scale.set(0.96, 1.0, 1.11);
    helmetGroup.add(frame);
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.209, 18, 10, Math.PI * 0.26, Math.PI * 0.48, Math.PI * 0.38, Math.PI * 0.16),
      visorGlowMat,
    );
    lens.scale.set(0.96, 1.0, 1.13);
    helmetGroup.add(lens);

    // Bunched charcoal hoodie behind neck + layered denim vest collar, lapels & frayed armholes
    const hoodRoll = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.044, 8, 16, Math.PI * 1.45), sleeveMat);
    hoodRoll.rotation.x = Math.PI / 2 + 0.3;
    hoodRoll.rotation.z = Math.PI * 0.78;
    hoodRoll.position.set(0, 0.52, -0.04);
    torsoGroup.add(hoodRoll);
    const denimMat = new THREE.MeshStandardMaterial({ color: 0x2c3e55, roughness: 0.84 });
    const vestCollar = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.19, 6, 8), denimMat);
    vestCollar.rotation.z = Math.PI / 2;
    vestCollar.position.set(0, 0.48, -0.13);
    torsoGroup.add(vestCollar);
    for (const sx of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 4, 6), denimMat);
      lapel.position.set(sx * 0.085, 0.36, 0.125);
      lapel.rotation.z = sx * 0.25;
      torsoGroup.add(lapel);
      const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.06, 4, 6), denimMat);
      pocket.rotation.z = Math.PI / 2;
      pocket.scale.set(1, 1, 0.45);
      pocket.position.set(sx * 0.095, 0.29, 0.138);
      torsoGroup.add(pocket);
      const armTrim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 6, 12), denimMat);
      armTrim.rotation.y = Math.PI / 2;
      armTrim.position.set(sx * 0.205, 0.42, 0.0);
      torsoGroup.add(armTrim);
    }
  } else if (isMatic) {
    // RIDER 2 — Sunmori Techwear (cyan glossy + proud dark visor + FLAT cyan ribbons + sling bag)
    const darkVisor = new THREE.Mesh(
      new THREE.SphereGeometry(0.204, 20, 12, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.30, Math.PI * 0.30),
      MAT.carbon,
    );
    darkVisor.scale.set(0.96, 1.0, 1.11);
    helmetGroup.add(darkVisor);
    const browGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.208, 18, 8, Math.PI * 0.24, Math.PI * 0.52, Math.PI * 0.36, Math.PI * 0.065),
      visorGlowMat,
    );
    browGlow.scale.set(0.96, 1.0, 1.12);
    helmetGroup.add(browGlow);

    // Standing techwear collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.09, 14), sleeveMat);
    collar.position.set(0, 0.52, 0.01);
    torsoGroup.add(collar);

    // Chunky diagonal black crossbody sling bag on back + strap + chrome buckle
    torsoGroup.add(
      buildCurvedTube(
        [
          [0.16, 0.5, -0.05],
          [0.01, 0.29, -0.155],
          [-0.17, 0.12, -0.09],
        ],
        0.022,
        MAT.darkMetal,
        10,
        6,
      ),
    );
    const buckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.03, 4, 8), MAT.chrome);
    buckle.position.set(0.1, 0.42, -0.12);
    buckle.rotation.z = -0.6;
    torsoGroup.add(buckle);
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.21, 8, 12), MAT.carbon);
    pack.rotation.z = -0.58;
    pack.scale.set(0.9, 1.0, 0.68);
    pack.position.set(-0.04, 0.27, -0.16);
    torsoGroup.add(pack);
    const zip = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.17, 4, 6), visorGlowMat);
    zip.rotation.z = -0.58;
    zip.position.set(-0.04, 0.27, -0.21);
    torsoGroup.add(zip);

    // Dual flat fluttering cyan silk ribbons off rear helmet (NOT stiff worm tubes!)
    flutterGroup = new THREE.Group();
    flutterGroup.position.set(0, 0.05, -0.19);
    const ribMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.75),
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const whiteRibMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    flutterGroup.add(
      buildFlatRibbon(
        [
          [0.02, 0, 0],
          [0.06, -0.03, -0.28],
          [-0.04, -0.09, -0.6],
          [0.04, -0.05, -0.9],
        ],
        0.055,
        0.032,
        ribMat,
      ),
    );
    flutterGroup.add(
      buildFlatRibbon(
        [
          [-0.03, -0.02, 0],
          [-0.06, -0.07, -0.22],
          [0.03, -0.13, -0.52],
        ],
        0.042,
        0.022,
        whiteRibMat,
      ),
    );
    helmetGroup.add(flutterGroup);
  } else if (isVespa) {
    // RIDER 4 — Scooterist Bogo Solo (espresso Bogo + aviator goggles + Indonesian face + FLAT Batik scarf!)
    const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
    headBase.scale.set(0.84, 0.94, 0.88);
    headBase.position.set(0, -0.045, 0.055);
    helmetGroup.add(headBase);

    // Dedicated front face hemisphere mapped cleanly with createRiderFaceTexture() dead-on +Z!
    const faceTex = createRiderFaceTexture();
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62 });
    const facePatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 12, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.24, Math.PI * 0.54),
      faceMat,
    );
    facePatch.scale.set(0.84, 0.94, 0.92);
    facePatch.position.set(0, -0.045, 0.062);
    helmetGroup.add(facePatch);

    // Bogo stitched cheek pads & rim beading
    const bogoTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.192, 0.016, 6, 22),
      new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.72 }),
    );
    bogoTrim.rotation.x = Math.PI * 0.64;
    bogoTrim.position.set(0, -0.02, 0.04);
    helmetGroup.add(bogoTrim);
    const peak = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 8), MAT.darkMetal);
    peak.scale.set(1.04, 0.22, 0.48);
    peak.position.set(0, 0.085, 0.17);
    helmetGroup.add(peak);

    // Chrome twin-pod aviator goggles perched on brow (+Z front!)
    for (const gx of [-0.064, 0.064]) {
      const pod = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.012, 6, 14), MAT.chrome);
      pod.position.set(gx, 0.1, 0.195);
      helmetGroup.add(pod);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), visorGlowMat);
      lens.position.set(gx, 0.1, 0.2);
      helmetGroup.add(lens);
    }

    // Olive military parka: folded collar, 4 3D flap pockets, storm placket & shoulder tabs!
    const parkaCollar = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.032, 8, 16), sleeveMat);
    parkaCollar.rotation.x = Math.PI / 2 + 0.18;
    parkaCollar.position.set(0, 0.5, 0.0);
    torsoGroup.add(parkaCollar);
    const placket = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.42, 4, 6), sleeveMat);
    placket.scale.set(1.1, 1.0, 0.42);
    placket.position.set(0, 0.26, 0.135);
    torsoGroup.add(placket);
    for (const sx of [-1, 1]) {
      const tab = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 6), sleeveMat);
      tab.rotation.z = Math.PI / 2;
      tab.position.set(sx * 0.14, 0.48, 0.0);
      torsoGroup.add(tab);
      for (const py of [0.32, 0.14]) {
        const pkt = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 4, 6), sleeveMat);
        pkt.rotation.z = Math.PI / 2;
        pkt.scale.set(1, 1, 0.45);
        pkt.position.set(sx * 0.095, py, 0.13);
        torsoGroup.add(pkt);
      }
    }

    // Draped Solo Batik triangular neckerchief bib on chest + FLAT fluttering ribbon tails!
    const batikTex = createBatikScarfTexture();
    const scarfMat = new THREE.MeshStandardMaterial({
      map: batikTex,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.034, 8, 16), scarfMat);
    wrap.rotation.x = Math.PI / 2 + 0.18;
    wrap.position.set(0, 0.525, 0.01);
    torsoGroup.add(wrap);

    const bibGeo = new THREE.ConeGeometry(0.11, 0.16, 3);
    bibGeo.rotateX(Math.PI);
    bibGeo.scale(1.15, 1.0, 0.28);
    const bib = new THREE.Mesh(bibGeo, scarfMat);
    bib.position.set(0, 0.44, 0.125);
    torsoGroup.add(bib);

    flutterGroup = new THREE.Group();
    flutterGroup.position.set(0, 0.52, -0.1);
    flutterGroup.add(
      buildFlatRibbon(
        [
          [0.03, 0, 0],
          [0.08, -0.04, -0.26],
          [-0.02, -0.1, -0.56],
          [0.05, -0.06, -0.82],
        ],
        0.095,
        0.065,
        scarfMat,
      ),
    );
    flutterGroup.add(
      buildFlatRibbon(
        [
          [-0.04, -0.02, -0.01],
          [-0.08, -0.08, -0.24],
          [0.02, -0.14, -0.52],
        ],
        0.072,
        0.048,
        scarfMat,
      ),
    );
    torsoGroup.add(flutterGroup);
  } else {
    // RIDER 3 — Joki Road Race (crimson aero + proud curved dark visor + amber HDR glint + flush rear spoiler + speed hump!)
    const darkVisor = new THREE.Mesh(
      new THREE.SphereGeometry(0.204, 20, 12, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.30, Math.PI * 0.30),
      MAT.carbon,
    );
    darkVisor.scale.set(0.96, 1.0, 1.11);
    helmetGroup.add(darkVisor);

    // Subtle warm amber HDR visor reflection strip
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.208, 18, 8, Math.PI * 0.23, Math.PI * 0.54, Math.PI * 0.36, Math.PI * 0.065),
      visorGlowMat,
    );
    glint.scale.set(0.96, 1.0, 1.12);
    helmetGroup.add(glint);

    // Chin intake vent
    const chinVent = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.075, 4, 8), MAT.darkMetal);
    chinVent.rotation.z = Math.PI / 2;
    chinVent.position.set(0, -0.095, 0.195);
    helmetGroup.add(chinVent);

    // Flush integrated aero rear spoiler blended onto helmet crown (NO floating fin!)
    const spoiler = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 8), helmetMat);
    spoiler.scale.set(0.84, 0.28, 1.28);
    spoiler.position.set(0, 0.105, -0.13);
    spoiler.rotation.x = 0.24;
    helmetGroup.add(spoiler);
    const spoilerTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.11, 4, 8), MAT.goldBright);
    spoilerTrim.rotation.z = Math.PI / 2;
    spoilerTrim.position.set(0, 0.125, -0.255);
    helmetGroup.add(spoilerTrim);

    // Carbon shoulder armor caps + blended aerodynamic back speed hump ("punuk balap")
    for (const sx of [-1, 1]) {
      const armor = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), MAT.carbon);
      armor.scale.set(0.95, 0.65, 1.15);
      armor.position.set(sx * 0.2, 0.45, 0.0);
      torsoGroup.add(armor);
    }
    const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 8, 10), jacketMat);
    hump.scale.set(0.96, 1.0, 0.62);
    hump.position.set(0, 0.38, -0.145);
    torsoGroup.add(hump);
  }

  // -------------------------------------------------------------------------
  // Analytic 2-Bone IK Arms (transform exact handlebar grips into torsoGroup local space!)
  // -------------------------------------------------------------------------
  torsoGroup.updateMatrix();
  const invTorso = new THREE.Matrix4().copy(torsoGroup.matrix).invert();
  const upperArmMat = sleeveMat;
  const forearmMat = isSport ? skinMat : sleeveMat;

  const leftGripLocal = new THREE.Vector3(...anchors.leftGripPos).applyMatrix4(invTorso);
  const rightGripLocal = new THREE.Vector3(...anchors.rightGripPos).applyMatrix4(invTorso);

  const buildHandDecorator = (side: 1 | -1) => (tip: THREE.Vector3) => {
    const hg = new THREE.Group();
    hg.position.copy(tip);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), gloveMat);
    glove.scale.set(0.92, 0.85, 1.15);
    hg.add(glove);
    if (isSport) {
      const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.055, 4, 6), MAT.goldBright);
      knuckle.rotation.z = Math.PI / 2;
      knuckle.position.set(side * 0.0, 0.046, 0.0);
      hg.add(knuckle);
    }
    return hg;
  };

  // Per-character anatomical limb contour tuning
  const armBulge = isMatic ? 1.18 : isSport ? 1.06 : 1.0;
  const leftArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.2, 0.44, 0.0),
    targetPos: leftGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062 * armBulge,
    upperRadiusMid: 0.068 * armBulge,
    upperRadiusBot: 0.05 * armBulge,
    lowerRadiusTop: 0.052 * armBulge,
    lowerRadiusMid: 0.056 * armBulge,
    lowerRadiusBot: 0.038,
    upperMat: upperArmMat,
    lowerMat: forearmMat,
    jointMat: bikeType === 'bebek' ? MAT.carbon : forearmMat,
    endDecorator: buildHandDecorator(1),
  });
  torsoGroup.add(leftArmIK.upperGroup);

  const rightArmIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.2, 0.44, 0.0),
    targetPos: rightGripLocal,
    upperLen: 0.31,
    lowerLen: 0.3,
    poleDir: new THREE.Vector3(-anchors.elbowOutX, -0.14, -0.12),
    upperRadiusTop: 0.062 * armBulge,
    upperRadiusMid: 0.068 * armBulge,
    upperRadiusBot: 0.05 * armBulge,
    lowerRadiusTop: 0.052 * armBulge,
    lowerRadiusMid: 0.056 * armBulge,
    lowerRadiusBot: 0.038,
    upperMat: upperArmMat,
    lowerMat: forearmMat,
    jointMat: bikeType === 'bebek' ? MAT.carbon : forearmMat,
    endDecorator: buildHandDecorator(-1),
  });
  torsoGroup.add(rightArmIK.upperGroup);

  // -------------------------------------------------------------------------
  // Analytic 2-Bone IK Legs (hip → knee → ankle boot/sneaker locked squarely on footpeg!)
  // -------------------------------------------------------------------------
  const denimCuffMat = new THREE.MeshStandardMaterial({ color: 0x607fa8, roughness: 0.8 });
  const buildBootDecorator = () => (tip: THREE.Vector3) => {
    const bg = new THREE.Group();
    bg.position.copy(tip);
    if (isVespa) {
      // Cuffed blue denim turn-up + canvas sneaker with white rubber toe-cap!
      const turnup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.04, 10), denimCuffMat);
      turnup.position.set(0, 0.088, -0.005);
      bg.add(turnup);
    }
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(bikeType === 'bebek' ? 0.058 : 0.052, 0.058, bikeType === 'bebek' ? 0.13 : 0.08, 10),
      bootMat,
    );
    cuff.position.set(0, bikeType === 'bebek' ? 0.06 : 0.036, -0.01);
    bg.add(cuff);
    if (bikeType === 'bebek') {
      // Racing boot white shin guard plate
      const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 4, 6), MAT.plate);
      guard.position.set(0, 0.08, 0.042);
      bg.add(guard);
    }
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.13, 6, 8), bootMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(0.95, 0.78, 1.0);
    foot.position.set(0, 0.015, 0.06);
    bg.add(foot);
    if (isVespa) {
      // Classic canvas sneaker white rubber toe cap
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), MAT.plate);
      toeCap.scale.set(0.95, 0.62, 0.85);
      toeCap.position.set(0, 0.012, 0.13);
      bg.add(toeCap);
    }
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(isMatic ? 1.06 : 0.98, isMatic ? 0.44 : 0.32, 1.0);
    sole.position.set(0, -0.015, 0.06);
    bg.add(sole);
    return bg;
  };

  const legBulge = isSport ? 1.08 : 1.0;
  const leftLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(0.15, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.leftPegPos[0], anchors.leftPegPos[1] + 0.04, anchors.leftPegPos[2]),
    upperLen: 0.4,
    lowerLen: 0.38,
    poleDir: new THREE.Vector3(anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.084 * legBulge,
    upperRadiusMid: 0.088 * legBulge,
    upperRadiusBot: 0.064,
    lowerRadiusTop: 0.064,
    lowerRadiusMid: 0.068,
    lowerRadiusBot: 0.048,
    upperMat: pantsMat,
    lowerMat: pantsMat,
    jointMat: bikeType === 'bebek' ? MAT.carbon : pantsMat,
    endDecorator: buildBootDecorator(),
    kneeSliderSide: bikeType === 'bebek' ? 1 : undefined,
  });
  riderGroup.add(leftLegIK.upperGroup);

  const rightLegIK = buildIKLimb({
    rootPos: new THREE.Vector3(-0.15, seatV.y + 0.05, seatV.z + 0.02),
    targetPos: new THREE.Vector3(anchors.rightPegPos[0], anchors.rightPegPos[1] + 0.04, anchors.rightPegPos[2]),
    upperLen: 0.4,
    lowerLen: 0.38,
    poleDir: new THREE.Vector3(-anchors.kneeOutX, 0.18, 0.9),
    upperRadiusTop: 0.084 * legBulge,
    upperRadiusMid: 0.088 * legBulge,
    upperRadiusBot: 0.064,
    lowerRadiusTop: 0.064,
    lowerRadiusMid: 0.068,
    lowerRadiusBot: 0.048,
    upperMat: pantsMat,
    lowerMat: pantsMat,
    jointMat: bikeType === 'bebek' ? MAT.carbon : pantsMat,
    endDecorator: buildBootDecorator(),
    kneeSliderSide: bikeType === 'bebek' ? -1 : undefined,
  });
  riderGroup.add(rightLegIK.upperGroup);

  const restTransforms: LimbRestTransforms = {
    leftArm: leftArmIK.upperGroup.rotation.clone(),
    rightArm: rightArmIK.upperGroup.rotation.clone(),
    leftElbow: leftArmIK.lowerGroup.rotation.clone(),
    rightElbow: rightArmIK.lowerGroup.rotation.clone(),
    leftLeg: leftLegIK.upperGroup.rotation.clone(),
    rightLeg: rightLegIK.upperGroup.rotation.clone(),
    leftKnee: leftLegIK.lowerGroup.rotation.clone(),
    rightKnee: rightLegIK.lowerGroup.rotation.clone(),
  };

  return {
    riderGroup,
    torsoGroup,
    leftArm: leftArmIK.upperGroup,
    rightArm: rightArmIK.upperGroup,
    leftElbow: leftArmIK.lowerGroup,
    rightElbow: rightArmIK.lowerGroup,
    leftLeg: leftLegIK.upperGroup,
    rightLeg: rightLegIK.upperGroup,
    leftKnee: leftLegIK.lowerGroup,
    rightKnee: rightLegIK.lowerGroup,
    flutterGroup,
    visorGlowMat,
    restTransforms,
  };
}
