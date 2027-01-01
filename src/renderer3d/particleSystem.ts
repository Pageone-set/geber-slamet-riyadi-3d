import * as THREE from 'three';
import { createCrackedAsphaltTexture, createGlowSpriteTexture } from './textures';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  gravity: number;
}

interface CrackDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export class RaceVfxPools {
  private sparkMesh: THREE.InstancedMesh;
  private dustMesh: THREE.InstancedMesh;
  private sparks: Particle[] = [];
  private dust: Particle[] = [];
  private decals: CrackDecal[] = [];
  private decalCursor = 0;
  private dummy = new THREE.Object3D();
  private group = new THREE.Group();
  private textures: THREE.Texture[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    const glowTex = createGlowSpriteTexture();
    const crackTex = createCrackedAsphaltTexture();
    this.textures.push(glowTex, crackTex);

    // Spark streaks pool (96 additive glowing streaks)
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.55);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.geometries.push(sparkGeo);
    this.materials.push(sparkMat);
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, 96);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 96;
    for (let i = 0; i < 96; i += 1) {
      this.sparks.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        scale: 1,
        color: new THREE.Color(0xffb703),
        gravity: -16,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      this.sparkMesh.setColorAt(i, new THREE.Color(0xffb703));
    }
    this.group.add(this.sparkMesh);

    // Dust puffs pool (64 soft sprites)
    const dustGeo = new THREE.PlaneGeometry(1.4, 1.4);
    const dustMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xd6d3d1,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.geometries.push(dustGeo);
    this.materials.push(dustMat);
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, 64);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.count = 64;
    for (let i = 0; i < 64; i += 1) {
      this.dust.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        scale: 1,
        color: new THREE.Color(0xd6d3d1),
        gravity: 1.5,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.group.add(this.dustMesh);

    // Cracked asphalt decals pool (16 recycled quads with polygonOffset!)
    const decalGeo = new THREE.PlaneGeometry(3.4, 3.4);
    decalGeo.rotateX(-Math.PI / 2);
    this.geometries.push(decalGeo);
    for (let i = 0; i < 16; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        map: crackTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.materials.push(mat);
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.position.set(0, -100, 0);
      this.group.add(mesh);
      this.decals.push({ mesh, mat, life: 0, maxLife: 6.0 });
    }

    scene.add(this.group);
  }

  emitSparks(pos: THREE.Vector3, count = 12, colorHex = 0xffa500): void {
    let spawned = 0;
    for (const p of this.sparks) {
      if (p.active) continue;
      p.active = true;
      p.pos.copy(pos);
      p.vel.set(
        (Math.random() - 0.5) * 14,
        3.5 + Math.random() * 8.5,
        (Math.random() - 0.5) * 10 - 6,
      );
      p.life = 0.28 + Math.random() * 0.26;
      p.maxLife = p.life;
      p.scale = 0.7 + Math.random() * 0.9;
      p.color.setHex(colorHex);
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  emitDust(pos: THREE.Vector3, count = 10): void {
    let spawned = 0;
    for (const p of this.dust) {
      if (p.active) continue;
      p.active = true;
      p.pos.set(
        pos.x + (Math.random() - 0.5) * 1.4,
        pos.y + 0.2,
        pos.z + (Math.random() - 0.5) * 1.4,
      );
      p.vel.set((Math.random() - 0.5) * 4, 1.8 + Math.random() * 2.5, (Math.random() - 0.5) * 3 - 4);
      p.life = 0.5 + Math.random() * 0.3;
      p.maxLife = p.life;
      p.scale = 0.6 + Math.random() * 0.9;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  stampCrackDecal(x: number, y: number, z: number): void {
    const decal = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;
    if (!decal) return;
    decal.mesh.position.set(x, y + 0.06, z);
    decal.mesh.rotation.y = Math.random() * Math.PI * 2;
    decal.life = decal.maxLife;
    decal.mat.opacity = 0.9;
  }

  update(dt: number, camPos: THREE.Vector3): void {
    let sparksDirty = false;
    for (let i = 0; i < this.sparks.length; i += 1) {
      const p = this.sparks[i]!;
      if (!p.active) continue;
      sparksDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      this.dummy.position.copy(p.pos);
      this.dummy.lookAt(
        p.pos.x + p.vel.x,
        p.pos.y + p.vel.y,
        p.pos.z + p.vel.z,
      );
      this.dummy.scale.set(p.scale * t, p.scale * t, p.scale * (0.8 + t * 1.4));
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      this.sparkMesh.setColorAt(i, p.color);
    }
    if (sparksDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }

    let dustDirty = false;
    for (let i = 0; i < this.dust.length; i += 1) {
      const p = this.dust[i]!;
      if (!p.active) continue;
      dustDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.dustMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const grow = 1.0 + (1 - p.life / p.maxLife) * 2.2;
      const fade = p.life / p.maxLife;
      this.dummy.position.copy(p.pos);
      this.dummy.lookAt(camPos);
      this.dummy.scale.setScalar(p.scale * grow * fade);
      this.dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dustDirty) {
      this.dustMesh.instanceMatrix.needsUpdate = true;
    }

    for (const d of this.decals) {
      if (d.life <= 0) continue;
      d.life = Math.max(0, d.life - dt);
      d.mat.opacity = Math.min(0.9, (d.life / d.maxLife) * 1.25);
      if (d.life === 0) d.mesh.position.set(0, -100, 0);
    }
  }

  dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.group.parent?.remove(this.group);
  }
}
