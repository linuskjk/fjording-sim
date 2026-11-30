import * as THREE from 'three';
import './style.css';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9acbd0);
scene.fog = new THREE.Fog(0x9acbd0, 90, 430);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 900);
camera.position.set(0, 7, 13);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd8f5ff, 0x17465a, 2.0));
const sun = new THREE.DirectionalLight(0xffedc4, 2.4);
sun.position.set(-35, 60, 25);
sun.castShadow = true;
scene.add(sun);

const oceanGeometry = new THREE.PlaneGeometry(900, 900, 220, 220);
oceanGeometry.rotateX(-Math.PI / 2);
const oceanMaterial = new THREE.MeshStandardMaterial({
  color: 0x167b91,
  roughness: 0.34,
  metalness: 0.12,
  flatShading: true
});
const ocean = new THREE.Mesh(oceanGeometry, oceanMaterial);
ocean.receiveShadow = true;
scene.add(ocean);
const basePositions = oceanGeometry.attributes.position.array.slice();

function waveHeight(x, z, t) {
  return Math.sin(x * 0.055 + t * 1.15) * 0.28
    + Math.cos(z * 0.047 - t * 0.82) * 0.22
    + Math.sin((x + z) * 0.025 + t * 0.65) * 0.18;
}

const boat = new THREE.Group();
scene.add(boat);

const hullMat = new THREE.MeshStandardMaterial({ color: 0x5b3540, roughness: 0.72, flatShading: true });
const deckMat = new THREE.MeshStandardMaterial({ color: 0xe7d5ad, roughness: 0.8, flatShading: true });
const mastMat = new THREE.MeshStandardMaterial({ color: 0x493d32, roughness: 0.9 });
const sailMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, side: THREE.DoubleSide, roughness: 0.9, flatShading: true });

const hull = new THREE.Mesh(new THREE.ConeGeometry(0.82, 4.4, 5), hullMat);
hull.rotation.x = Math.PI / 2;
hull.rotation.z = Math.PI;
hull.scale.set(0.8, 1, 0.55);
hull.position.y = 0.05;
hull.castShadow = true;
boat.add(hull);

const deck = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 2.5), deckMat);
deck.position.set(0, 0.27, 0.15);
deck.castShadow = true;
boat.add(deck);

const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.9, 7), mastMat);
mast.position.set(0, 2.18, 0.15);
mast.castShadow = true;
boat.add(mast);

const sailShape = new THREE.BufferGeometry();
const sailVertices = new Float32Array([
  0.08, 3.95, 0.12,
  0.08, 0.52, 0.12,
  1.7, 0.75, 0.12
]);
sailShape.setAttribute('position', new THREE.BufferAttribute(sailVertices, 3));
sailShape.computeVertexNormals();
const sail = new THREE.Mesh(sailShape, sailMat);
sail.castShadow = true;
boat.add(sail);

const jibGeo = new THREE.BufferGeometry();
jibGeo.setAttribute('position', new THREE.Float32BufferAttribute([
  0.08, 3.65, 0.1, 0.08, 0.55, 0.1, -0.75, 0.8, 0.1
], 3));
jibGeo.computeVertexNormals();
boat.add(new THREE.Mesh(jibGeo, new THREE.MeshStandardMaterial({ color: 0xd7e6df, side: THREE.DoubleSide })));

const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.18), mastMat);
rudder.position.set(0, -0.12, -1.95);
boat.add(rudder);

function makeIsland(x, z, scale = 1) {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(5 * scale, 1),
    new THREE.MeshStandardMaterial({ color: 0x557c67, flatShading: true, roughness: 1 })
  );
  rock.scale.set(1.8, 0.55, 1);
  rock.position.y = 1.5 * scale;
  group.add(rock);
  const peak = new THREE.Mesh(
    new THREE.ConeGeometry(2.4 * scale, 7 * scale, 5),
    new THREE.MeshStandardMaterial({ color: 0x365d55, flatShading: true })
  );
  peak.position.set(1.5 * scale, 5 * scale, -1.5 * scale);
  group.add(peak);
  group.position.set(x, -1.0, z);
  scene.add(group);
}
makeIsland(-68, -105, 2.1);
makeIsland(105, -175, 2.8);
makeIsland(175, 35, 1.5);

const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.key.toLowerCase());
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

let heading = 0;
let speed = 5;
let boatX = 0;
let boatZ = 0;
let time = 0;
const clock = new THREE.Clock();
const speedLabel = document.querySelector('#speed');

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  time += dt;

  const forward = keys.has('w') || keys.has('arrowup');
  const reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const boost = keys.has('shift');

  const targetSpeed = forward ? (boost ? 15 : 10) : reverse ? 1.5 : 5;
  speed = THREE.MathUtils.damp(speed, targetSpeed, 1.1, dt);
  if (left) heading += 0.85 * dt;
  if (right) heading -= 0.85 * dt;

  boatX += Math.sin(heading) * speed * dt;
  boatZ -= Math.cos(heading) * speed * dt;
  boat.position.set(boatX, 0.15 + Math.sin(time * 1.7) * 0.12, boatZ);
  boat.rotation.y = heading;
  boat.rotation.z = Math.sin(time * 1.5) * 0.035 + (left ? 0.04 : right ? -0.04 : 0);

  const positions = oceanGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = basePositions[i * 3];
    const z = basePositions[i * 3 + 2];
    positions.array[i * 3 + 1] = waveHeight(x + boatX * 0.18, z + boatZ * 0.18, time);
  }
  positions.needsUpdate = true;
  oceanGeometry.computeVertexNormals();

  const behind = new THREE.Vector3(Math.sin(heading) * 12, 6.5, Math.cos(heading) * 12);
  const desiredCamera = new THREE.Vector3(boatX, 0, boatZ).add(behind);
  camera.position.lerp(desiredCamera, 1 - Math.exp(-3.2 * dt));
  camera.lookAt(boatX, 1.1, boatZ - 2);

  speedLabel.textContent = (speed * 0.72).toFixed(1);
  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});
