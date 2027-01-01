import * as THREE from 'three';

/**
 * Lightweight Clipped Planar Reflection Renderer for flat Y = 0 Jalan Slamet Riyadi.
 * Renders a mirrored pass of bikes, flames, neon, lanterns & buildings into a compact
 * offscreen texture which is sampled ONLY inside wet puddles on the 100% opaque road mesh!
 * Zero floating rectangle leaking onto sidewalks or grass.
 */
export class PlanarMirrorRenderer {
  private rt: THREE.WebGLRenderTarget;
  private mirrorCam: THREE.PerspectiveCamera;
  private lookDir = new THREE.Vector3();
  private targetPos = new THREE.Vector3();

  constructor(size = 512) {
    this.rt = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    this.mirrorCam = new THREE.PerspectiveCamera();
  }

  public get texture(): THREE.Texture {
    return this.rt.texture;
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mainCam: THREE.PerspectiveCamera,
    hiddenObjects: THREE.Object3D[],
  ): void {
    // Sync projection intrinsics
    this.mirrorCam.fov = mainCam.fov;
    this.mirrorCam.aspect = mainCam.aspect;
    this.mirrorCam.near = mainCam.near;
    this.mirrorCam.far = mainCam.far;
    this.mirrorCam.updateProjectionMatrix();

    // Mirror camera position & look target across Y = 0 plane
    mainCam.getWorldDirection(this.lookDir);
    this.targetPos.copy(mainCam.position).add(this.lookDir);

    this.mirrorCam.position.set(mainCam.position.x, -mainCam.position.y, mainCam.position.z);
    this.mirrorCam.up.set(0, 1, 0);
    this.mirrorCam.lookAt(this.targetPos.x, -this.targetPos.y, this.targetPos.z);

    // Hide opaque road & ground blob shadows during mirror pass
    const prevVis = hiddenObjects.map((o) => o.visible);
    for (const o of hiddenObjects) o.visible = false;

    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, this.mirrorCam);
    renderer.setRenderTarget(prevRT);

    for (let i = 0; i < hiddenObjects.length; i += 1) {
      hiddenObjects[i]!.visible = prevVis[i] ?? true;
    }
  }

  public dispose(): void {
    this.rt.dispose();
  }
}
