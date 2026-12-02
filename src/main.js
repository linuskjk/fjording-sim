import * as THREE from 'three';
import './style.css';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91bec4);
scene.fog = new THREE.FogExp2(0x91bec4, 0.0018);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1400);
camera.position.set(0, 8, 15);

const renderer = new THREE.WebGL3DRenderer({ antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(devicePixelRatio, 2);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xcdeeff, 0x315c63, 1.45));
const sun = new THREE.DirectionalLight(0xffedb5, 3.1);
sun.position.set(-90, 120, 55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.camera.far = 300;
scene.add(sun);

oceanGeometry.rotateX(-Math.PI / 2);
const oceanMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x1b7282,
  roughness: 0.28,
  metalness: 0.05,
  clearcoat: 0.85,
  clearcoatRoughness: 0.22,
  flatShading: false,
  transparent: true,
  opacity: 0.96
});
const ocean = new THREE.Mesh(oceanGeometry, oceanMaterial);
ocean.receiveShadow = true;
scene.add(ocean);
const basePositions = oceanGeometry.attributes.position.array.slice();

function  waveHeight(x, z, t){
  const swell = Math.sin(x * 0.038 + t * 0.72) * 0.38;
  const crossSwell = Math.cos(z * 0.032 - t * 0.55) * 0.31;
  const chop = Math.sin((x * 0.7 + z) * 0.055 + t * 1.18) * 0.12;
  return swell + crossSwell + chop;
}

function makeHullGeometry() {
  const verts = [];
  const indices = [];
  const rings = [
    { z: -length / 2, w: 0.05, d: 0.05 },
    { z: -length * 0.38, w: beam * 0.78, d: depth * 0.78 },
    { z: length * 0.25, w: beam, d: depth },
    { z: length * 0.46, w: beam * 0.62, d: depth * 0.72 },
  ];
  const segs = 8;
  rings.forEach((ring, r) => {
    for (let s = 0; s < segs; s++) {
      const angle = (s / segs) * Math.PI * 2;
      const x = Math.cos(angle) * ring.w;
      let y;
      if (Math.sin(angle) < 0) y = ring.d * Math.sin(angle) - depth * 0.18;
      else y = ring.d * Math.sin(angle) * 0.42;
      verts.push(x, y, ring.z);
    }
  });
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const n = (s + 1) % segs;
      const a = r * segs + s;
      const b = r * segs + n;
      const c = (r + 1) * segs + n;
      const d = (r + 1) * segs + s;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const boat = new THREE.Group();
scene.add(boat);

const hullMat = new THREE.MeshStandardMaterial({ color: 0x4b2832, roughness: 0.48, metalness: 0.08, flatShading: true });
const creamMat = new THREE.MeshStandardMaterial({ color: 0xe5dbc1, roughness: 0.72, flatShading: true });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x5a4634, roughness: 0.82 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xb99a5a, roughness: 0.36, metalness: 0.75 });
const sailMat = new THREE.MeshStandardMaterial({ color: 0xf5f1df, side: THREE.DoubleSide, roughness: 0.85, flatShading: true });

const hull = new THREE.Mesh(makeHullGeometry(5.4, 1.18, 0.95), hullMat);
hull.position.y = 0.08;
hull.castShadow = true;
hull.receiveShadow = true;
boat.add(hull);

const deck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 3.35), creamMat);
deck.position.set(0, 0.58, 0.15);
deck.castShadow = true;
boat.add(deck);

for (let z = -1.15; z <= 1.35; z += 0.5) {
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 6), woodMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0.82, 0.84, z);
  boat.add(rail);
  const railLeft = rail.clone(); railLeft.position.x = -0.82; boat.add(railLeft);
}

const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 1.08), woodMat);
cockpit.position.set(0, 0.78, 0.55);
cockpit.castShadow = true;
boat.add(cockpit);

const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 4.45, 9), woodMat);
mast.position.set(0, 2.72, 0.05);
mast.castShadow = true;
boat.add(mast);

const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.05, 8), woodMat);
boom.rotation.x = Math.PI / 2;
boom.position.set(0, 1.05, -0.1);
boat.add(boom);

function makeSail(side = 1) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0.02, 4.78, 0.05,
    0.02, 0.82, 0.05,
    1.95 * side, 1.15, 0.05,
  ], 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, sailMat);
}
const sail = makeSail(1); sail.castShadow = true; boat.add(sail);
const jib = makeSail(-1); jib.scale.x = 0.58; jib.position.z = 0.03; boat.add(jib);

const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.026, 8, 24), brassMat);
wheel.position.set(0, 1.18, 0.42);
wheel.rotation.x = Math.PI / 2;
boat.add(wheel);

const wakeGeometry = new THREE.BufferGeometry();
const wakePositions = new Float32Array(90 * 3);
wakeGeometry.setAttribute('position', new THREE.BufferAttribute(wakePositions, 3));
const wakeMaterial = new THREE.PointsMaterial({ color: 0xdaf5ef, size: 0.22, transparent: true, opacity: 0.38, depthWrite: false });
const wake = new THREE.Points(wakeGeometry, wakeMaterial);
scene.add(wake);

function makeIsland(x, z, scale = 1, accent = 0x557c67) {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(5.4 * scale, 2), new THREE.MeshStandardMaterial({ color: accent, flatShading: true, roughness: 0.96 }));
  rock.scale.set(1.9, 0.62, 1.15);
  rock.position.y = 1.25 * scale;
  rock.castShadow = true;
  rock.receiveShadow = true;
  group.add(rock);

  const peak = new THREE.Mesh(new THREE.ConeGeometry(2.8 * scale, 8 * scale, 7), new THREE.MeshStandardMaterial({ color: 0x3d6658, flatShading: true, roughness: 1 }));
  peak.position.set(1.4 * scale, 5.4 * scale, -1.2 * scale);
  peak.castShadow = true;
  group.add(peak);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(0.65 * scale, 2.1 * scale, 7), new THREE.MeshStandardMaterial({ color: 0xe8eee2, roughness: 0.9 }));
  snow.position.copy(peak.position).add(new THREE.Vector3(0, 3.4 * scale, 0));
  snow.scale.set(1, 1, 1);
  group.add(snow);
  group.position.set(x, -1.0, z);
  scene.add(group);
  return group;
}

makeIsland(-78, -125, 2.2, 0x567963);
makeIsland(120, -185, 2.9, 0x647a62);
makeIsland(175, 55, 1.7, 0x4f7969);
makeIsland(-155, 85, 1.35, 0x66816c);

const checkpoints = [
  new THREE.Vector3(-55, 0, -65),
  new THREE.Vector3(20, 0, -120),
  new THREE.Vector3(105, 0, -95),
];
const waypointMarkers = [];
checkpoints.forEach((p, i) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: i === 0 ? 0xf6c66f : 0x9de1d8, transparent: true, opacity: 0.85 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(p).setY(3.4);
  scene.add(ring);
  waypointMarkers.push(ring);
  const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0xd96c55, roughness: 0.45 }));
  buoy.position.copy(p).setY(0.35);
  buoy.castShadow = true;
  scene.add(buoy);
});

let heading = 0;
let speed = 5;
let boatX = 0;
let boatZ = 0;
let time = 0;
let currentCheckpoint = 0;
let raceStarted = false;
let elapsed = 0;
let windDirection = -0.35;
const clock = new THREE.Clock();
const speedLabel = document.querySelector('#speed');
const objectiveLabel = document.querySelector('#objective');
const objectiveDistance = document.querySelector('#objective-distance');
const timerLabel = document.querySelector('#timer');
const windLabel = document.querySelector('#wind');
const compassLabel = document.querySelector('#compass');
const routeCount = document.querySelector('#route-count');

const keys = new Set();
addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd'].includes(key)) e.preventDefault();
  if (key === 'p') document.querySelector('#pause-overlay')?.classList.toggle('hidden');
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function setTouchControl(id, key) {
  const el = document.querySelector(id);
  if (!el) return;
  const down = (e) => { e.preventDefault(); keys.add(key); };
  const up = (e) => { e.preventEvent?.(); keys.delete(key); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}
setTouchControl('#touch-left', 'a');
setTouchControl('#touch-right', 'd');
setTouchControl('#touch-throttle', 'w');
setTouchControl('#touch-brake', 's');

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  time += dt;

  const forward = keys.has('w') || keys.has('arrowup');
  const reverse = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const boost = keys.has('shift');
  if (forward || reverse || left || right) raceStarted = true;
  if (raceStarted) elapsed += dt;

  const targetSpeed = forward ? (boost ? 16 : 10.5) : reverse ? 2 : 4.5;
  speed = THREE.MathUtils.damp(speed, targetSpeed, 1.05, dt);
  if (left) heading += 0.78 * dt;
  if (right) heading -= 0.78 * dt;

  boatX += Math.sin(heading) * speed * dt;
  boatZ -= Math.cos(heading) * speed * dt;
  
  const localWave = waveHeight(boatX, boatZ, time);
  boat.position.set(boatX, localWave + 0.28, boatZ);
  boat.rotation.y = heading;
    boat.rotation.z = THREE.MathUtils.damp(boat.rotation.z, Math.sin(time * 1.35) * 0.025 + (left ? 0.06 : right ? -0.06 : 0), 3.2, dt);
  boat.rotation.x = THREE.MathUtils.damp(boat.rotation.x, Math.sin(time * 1.1) * 0.018, 3.2, dt);
  wheel.rotation.z += ((left ? 0.03 : right ? -0.03 : 0) - wheel.rotation.z) * dt * 3;
    const positions = oceanGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = basePositions[i * 3];
    const z = basePositions[i * 3 + 2];
    positions.array[i * 3 + 1] = waveHeight(x + boatX * 0.18, z + boatZ * 0.18, time);
  }
  positions.needsUpdate = true;
  oceanGeometry.computeVertexNormals();
    const wakeArray = wakeGeometry.attributes.position.array;
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1;
    const back = 1.8 + (i / 90) * 15;
    const jitter = Math.sin(i * 7.31 + time * 2.2) * 0.18;
    wakeArray[i * 3] = boatX - Math.sin(heading) * back + Math.cos(heading) * side * (0.45 + i * 0.006) + jitter;
    wakeArray[i * 3 + 1] = waveHeight(wakeArray[i * 3], boatZ - Math.cos(heading) * back, time) + 0.12;
    wakeArray[i * 3 + 2] = boatZ + Math.cos(heading) * back + Math.sin(heading) * side * (0.45 + i * 0.006);
  }
  wakeGeometry.attributes.position.needsUpdate = true;
  wakeMaterial.opacity = THREE.MathUtils.clamp(speed / 18, 0.08, 0.48);

  const behind = new THREE.Vector3(Math.sin(heading) * 13.5, 7.2, Math.cos(heading) * 13.5);
  const desiredCamera = new THREE.Vector3(boatX, 0, boatZ).add(behind);
  camera.position.lerp(desiredCamera, 1 - Math.exp(-3.4 * dt));
  camera.lookAt(boatX + Math.sin(heading) * 4, 1.3, boatZ - Math.cos(heading) * 4);

  if (currentCheckpoint < checkpoints.length) {
    const target = checkpoints[currentCheckpoint];
    const dx = target.x - boatX;
    const dz = target.z - boatZ;
    const distance = Math.hypot(dx, dz);
    objectiveDistance.textContent = `${Math.round(distance)} m`;
    const targetBearing = (Math.atan2(dx, -dz) - heading) * 180 / Math.PI;
    waypointMarkers[currentCheckpoint].rotation.z = time * 0.5;
    if (distance < 7) {
      waypointMarkers[currentCheckpoint].visible = false;
      currentCheckpoint++;
      if (currentCheckpoint >= checkpoints.length) {
        objectiveLabel.textContent = 'Route complete';
        objectiveDistance.textContent = 'FINISHED';
        document.querySelector('#finish-card')?.classList.remove('hidden');
        document.querySelector('#finish-time').textContent = formatTime(elapsed);
      } else {
        objectiveLabel.textContent = `Next marker ${currentCheckpoint + 1}`;
        routeCount.textContent = `${currentCheckpoint}/${checkpoints.length}`;
      }
    }
  }

  const knotSpeed = speed * 0.72;
  speedLabel.textContent = knotSpeed.toFixed(1);
  windLabel.textContent = (11 + Math.sin(time * 0.08) * 2).toFixed(0);
  timerLabel.textContent = formatTime(elapsed);
  const degrees = ((heading * -180 / Math.PI) + 360) % 360;
  compassLabel.textContent = `${String(Math.round(degrees)).padStart(3, '0')}°`;
  document.querySelector('#wind-arrow')?.style.setProperty('--wind-angle', `${windDirection * 180 / Math.PI + 90}deg`);
  document.querySelector('#minimap-boat')?.style.setProperty('--boat-heading', `${degrees}deg`);

  renderer.render(scene, camera);
}
animate();

document.querySelector('#restart-button')?.addEventListener('click', () => location.reload());
document.querySelector('#resume-button')?.addEventListener('click', () => document.querySelector('#pause-overlay')?.classList.add('hidden'));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});
