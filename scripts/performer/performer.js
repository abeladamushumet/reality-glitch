import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import rightUrl from '@webxr-input-profiles/assets/dist/profiles/generic-hand/right.glb?url';
import leftUrl from '@webxr-input-profiles/assets/dist/profiles/generic-hand/left.glb?url';
import { RiggedHand } from './hand.js';
import { leftHandAt, rightHandAt } from './choreography.js';

const WIDTH = 1280;
const HEIGHT = 720;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(WIDTH, HEIGHT);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.35;
const camera = new THREE.PerspectiveCamera(44, WIDTH / HEIGHT, 0.1, 20);
camera.position.set(0, 1.43, 1.22);
camera.lookAt(0, 1.4, 0);

const skin = new THREE.MeshStandardMaterial({ color: 0xa9714f, roughness: 0.62 });
const handSkin = skin.clone();
const hair = new THREE.MeshStandardMaterial({ color: 0x17120f, roughness: 0.9 });
const cloth = new THREE.MeshStandardMaterial({ color: 0xcdbfa6, roughness: 0.95 });
const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xe9e4dc, roughness: 0.3 });
const iris = new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.2 });
const lips = new THREE.MeshStandardMaterial({ color: 0x8a4a3e, roughness: 0.55 });

function mesh(geometry, material, position, scale = [1, 1, 1], parent = scene) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}

function buildRoom() {
  const wall = new THREE.MeshStandardMaterial({ color: 0x2b2938, roughness: 1 });
  mesh(new THREE.PlaneGeometry(8, 5), wall, [0, 1.5, -1.5]);
  const shelf = new THREE.MeshStandardMaterial({ color: 0x6d5a4c, roughness: 0.8 });
  mesh(new THREE.BoxGeometry(1.1, 0.04, 0.25), shelf, [1.25, 1.72, -1.35]);
  mesh(new THREE.BoxGeometry(1.1, 0.04, 0.25), shelf, [1.25, 1.3, -1.35]);
  const spines = [0x8f6bff, 0x3b8d92, 0xd9d2c5, 0x3a3550, 0xc48a4a, 0x4fb9c0];
  for (let i = 0; i < 11; i++) {
    const material = new THREE.MeshStandardMaterial({ color: spines[i % spines.length] });
    const height = 0.2 + ((i * 37) % 9) * 0.01;
    mesh(new THREE.BoxGeometry(0.045, height, 0.17), material, [
      0.85 + i * 0.055,
      1.32 + height / 2,
      -1.34,
    ]);
  }
  mesh(
    new THREE.SphereGeometry(0.09, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x5fae9a }),
    [1.4, 1.83, -1.33],
  );
  mesh(
    new THREE.PlaneGeometry(0.7, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x4a3f73 }),
    [-1.25, 1.65, -1.48],
  );
  mesh(
    new THREE.CircleGeometry(0.2, 40),
    new THREE.MeshStandardMaterial({ color: 0xe0a86a }),
    [-1.25, 1.72, -1.47],
  );
}

/** An egg-shaped skull: a sphere narrowed towards the jaw and flattened at the back. */
function headGeometry() {
  const geometry = new THREE.SphereGeometry(1, 64, 48);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    let [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const jaw = THREE.MathUtils.smoothstep(-y, -0.1, 1);
    x *= 1 - jaw * 0.3;
    z = z * (1 - jaw * 0.12) + jaw * 0.12;
    if (z < 0) z *= 1.08;
    position.setXYZ(i, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildHead() {
  const head = new THREE.Group();
  head.position.set(0, 1.575, 0);
  scene.add(head);
  const ball = new THREE.SphereGeometry(1, 48, 32);
  mesh(headGeometry(), skin, [0, 0, 0], [0.08, 0.122, 0.095], head);
  const cap = new THREE.SphereGeometry(1, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.56);
  mesh(cap, hair, [0, 0.022, -0.012], [0.089, 0.112, 0.101], head).rotation.x = -0.42;
  mesh(ball, skin, [0, -0.016, 0.097], [0.0125, 0.018, 0.016], head);
  mesh(ball, skin, [0, 0.004, 0.092], [0.0075, 0.026, 0.011], head);
  for (const side of [-1, 1]) {
    mesh(ball, skin, [side * 0.081, -0.005, -0.004], [0.012, 0.027, 0.018], head);
    mesh(ball, eyeWhite, [side * 0.031, 0.018, 0.082], [0.0135, 0.0075, 0.0085], head);
    mesh(ball, iris, [side * 0.031, 0.018, 0.0868], [0.0062, 0.0068, 0.0052], head);
    mesh(ball, hair, [side * 0.031, 0.04, 0.0885], [0.018, 0.0032, 0.0065], head);
  }
  mesh(ball, lips, [0, -0.057, 0.093], [0.02, 0.006, 0.008], head);
  return head;
}

function buildTorso() {
  mesh(new THREE.CylinderGeometry(0.047, 0.056, 0.14, 32), skin, [0, 1.46, -0.012]);
  const profile = [
    [0.05, 0.47],
    [0.064, 0.462],
    [0.085, 0.446],
    [0.125, 0.43],
    [0.165, 0.408],
    [0.194, 0.372],
    [0.205, 0.32],
    [0.2, 0.2],
    [0.186, 0.05],
    [0.178, -0.15],
    [0.18, -0.4],
  ]
    .map(([x, y]) => new THREE.Vector2(x, y))
    .reverse();
  mesh(new THREE.LatheGeometry(profile, 64), cloth, [0, 0.98, -0.02], [1, 1, 0.62]);
  mesh(new THREE.TorusGeometry(0.06, 0.011, 16, 48), cloth, [0, 1.447, -0.012]).rotation.x =
    Math.PI / 2;
}

/** A tapered cylinder with spherical caps, so stretching it never flattens the joints. */
function limb(startRadius, endRadius, material) {
  const group = new THREE.Group();
  scene.add(group);
  const tube = mesh(
    new THREE.CylinderGeometry(endRadius, startRadius, 1, 32),
    material,
    [0, 0, 0],
    [1, 1, 1],
    group,
  );
  const start = mesh(new THREE.SphereGeometry(startRadius, 32, 24), material, [0, 0, 0]);
  const end = mesh(new THREE.SphereGeometry(endRadius, 32, 24), material, [0, 0, 0]);
  return (from, to) => {
    const axis = to.clone().sub(from);
    tube.position.copy(from).addScaledVector(axis, 0.5);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    tube.scale.y = axis.length();
    start.position.copy(from);
    end.position.copy(to);
  };
}

/** Two-bone IK with the elbow biased down and outward. */
function solveElbow(shoulder, wrist, side) {
  const upper = 0.27;
  const lower = 0.25;
  const reach = wrist.clone().sub(shoulder);
  const distance = Math.min(reach.length(), upper + lower - 0.002);
  const direction = reach.normalize();
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  const pole = new THREE.Vector3(side * 0.55, -1, -0.25);
  pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  return shoulder.clone().addScaledVector(direction, along).addScaledVector(pole, height);
}

class Arm {
  constructor(side, hand) {
    this.side = side;
    this.hand = hand;
    this.shoulder = new THREE.Vector3(side * 0.162, 1.345, -0.02);
    this.upper = limb(0.06, 0.048, cloth);
    this.fore = limb(0.048, 0.036, cloth);
    this.wristLimb = limb(0.029, 0.025, skin);
    scene.add(hand.root);
  }

  update({ position, shape }) {
    const wrist = new THREE.Vector3(...position);
    const elbow = solveElbow(this.shoulder, wrist, this.side);
    const foreArm = wrist.clone().sub(elbow).normalize();
    this.upper(this.shoulder, elbow);
    this.fore(elbow, wrist.clone().addScaledVector(foreArm, -0.06));
    this.wristLimb(
      wrist.clone().addScaledVector(foreArm, -0.09),
      wrist.clone().addScaledVector(foreArm, 0.012),
    );
    const raised = THREE.MathUtils.smoothstep(position[1], 0.85, 1.25);
    const fingers = foreArm
      .clone()
      .lerp(new THREE.Vector3(0, 1, 0.08), raised * 0.75)
      .normalize();
    const palm = new THREE.Vector3(-this.side * (1 - raised), 0, raised + 0.05);
    this.hand.pose(shape);
    this.hand.place(wrist, fingers, palm);
  }
}

function buildLights() {
  const key = new THREE.DirectionalLight(0xfff1e2, 2.6);
  key.position.set(-1.6, 2.8, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.4, bottom: -1.4 });
  scene.add(key);
  const cool = new THREE.PointLight(0x58dfe6, 4, 5);
  cool.position.set(1.5, 1.9, -0.4);
  scene.add(cool);
  const warm = new THREE.PointLight(0x9a78ff, 4, 5);
  warm.position.set(-1.5, 1.7, -0.5);
  scene.add(warm);
}

buildRoom();
buildTorso();
buildLights();
const head = buildHead();
// The performer's right side sits at negative x because the figure faces the camera.
const right = new Arm(-1, await RiggedHand.load('right', rightUrl, handSkin));
const left = new Arm(1, await RiggedHand.load('left', leftUrl, handSkin));

window.renderAt = (time) => {
  const sway = Math.sin(time * 1.1) * 0.012;
  head.position.x = sway;
  head.rotation.set(
    Math.sin(time * 0.7) * 0.05,
    Math.sin(time * 0.9) * 0.14,
    Math.sin(time * 0.6) * 0.03,
  );
  right.update(rightHandAt(time));
  left.update(leftHandAt(time));
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.93);
};
window.performerReady = true;
