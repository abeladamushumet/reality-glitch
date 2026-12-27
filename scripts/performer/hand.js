import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const SEGMENTS = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const THUMB = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'];

/** How far each joint bends at curl = 1, in radians (knuckle, middle, end). */
const CURL_ANGLES = [1.45, 1.75, 1.15];

/**
 * The WebXR generic hand ships with every joint parented directly to the
 * armature, so bending a finger means rotating each joint about its parent's
 * pivot ourselves instead of relying on the scene graph.
 */
export class RiggedHand {
  static async load(side, url, material) {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new RiggedHand(side, gltf.scene, material);
  }

  constructor(side, scene, material) {
    this.side = side;
    this.bones = new Map();
    this.rest = new Map();
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (node.isSkinnedMesh) {
        node.material = material;
        node.frustumCulled = false;
      }
      if (node.name && /wrist|finger|thumb/.test(node.name)) {
        this.bones.set(node.name, node);
        this.rest.set(node.name, node.matrix.clone());
        node.matrixAutoUpdate = false;
      }
    });

    this.palmNormal = new THREE.Vector3(side === 'right' ? -1 : 1, 0, 0);
    this.root = new THREE.Group();
    this.root.matrixAutoUpdate = false;
    this.root.add(scene);
    this.wrist = this.restPosition('wrist');
  }

  restPosition(name) {
    return new THREE.Vector3().setFromMatrixPosition(this.rest.get(name));
  }

  bendChain(names, angles, axis) {
    const accumulated = new THREE.Matrix4();
    names.forEach((name, i) => {
      if (angles[i]) {
        const pivot = this.restPosition(name);
        accumulated
          .multiply(new THREE.Matrix4().makeTranslation(pivot))
          .multiply(new THREE.Matrix4().makeRotationAxis(axis, angles[i]))
          .multiply(new THREE.Matrix4().makeTranslation(pivot.negate()));
      }
      this.bones.get(name).matrix.multiplyMatrices(accumulated, this.rest.get(name));
    });
  }

  /** curls: [index, middle, ring, pinky] and thumb, each 0 (straight) to 1 (closed). */
  pose({ curls, thumb = 0, thumbIn = 0, spread = 0 }) {
    FINGERS.forEach((finger, f) => {
      const names = SEGMENTS.map((s) => `${finger}-${s}`);
      const direction = this.restPosition(names[1]).sub(this.restPosition(names[0])).normalize();
      const hinge = direction.clone().cross(this.palmNormal).normalize();
      this.bendChain(
        names,
        CURL_ANGLES.map((a) => a * curls[f]),
        hinge,
      );

      if (spread) {
        const pivot = this.restPosition(names[0]);
        const fan = (1.5 - f) * spread * (this.side === 'right' ? 1 : -1);
        const splay = new THREE.Matrix4()
          .makeTranslation(pivot)
          .multiply(new THREE.Matrix4().makeRotationX(fan))
          .multiply(new THREE.Matrix4().makeTranslation(pivot.clone().negate()));
        for (const name of names) this.bones.get(name).matrix.premultiply(splay);
      }
    });

    const base = this.restPosition(THUMB[0]);
    const alongThumb = this.restPosition(THUMB[2]).sub(this.restPosition(THUMB[1])).normalize();
    const across = new THREE.Vector3(0, -0.25, 1).normalize();
    const hinge = alongThumb.clone().cross(across).normalize();
    this.bendChain(THUMB, [thumb * 0.35, thumb * 0.75, thumb * 0.95, 0], hinge);
    if (thumbIn) {
      const opposition = new THREE.Matrix4()
        .makeTranslation(base)
        .multiply(new THREE.Matrix4().makeRotationY(thumbIn * (this.side === 'right' ? 1 : -1)))
        .multiply(new THREE.Matrix4().makeTranslation(base.clone().negate()));
      for (const name of THUMB) this.bones.get(name).matrix.premultiply(opposition);
    }
    for (const bone of this.bones.values()) bone.matrixWorldNeedsUpdate = true;
  }

  /** Places the wrist at `position` with fingers along `fingers` and the palm facing `palm`. */
  place(position, fingers, palm, scale = 1.12) {
    const up = fingers.clone().normalize();
    const normal = palm.clone().addScaledVector(up, -palm.dot(up)).normalize();
    const localUp = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Matrix4().makeBasis(
      localUp,
      this.palmNormal,
      localUp.clone().cross(this.palmNormal),
    );
    const to = new THREE.Matrix4().makeBasis(up, normal, up.clone().cross(normal));
    this.root.matrix
      .makeTranslation(position)
      .multiply(to)
      .multiply(from.transpose())
      .multiply(new THREE.Matrix4().makeScale(scale, scale, scale))
      .multiply(new THREE.Matrix4().makeTranslation(this.wrist.clone().negate()));
    this.root.matrixWorldNeedsUpdate = true;
  }
}
