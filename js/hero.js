import * as THREE from "three";
import { fbm3 } from "./noise.js";

const GLOBE = 1.22;

const CITIES = [
  ["London", 51.5, -0.12],
  ["New York", 40.71, -74.0],
  ["San Francisco", 37.77, -122.42],
  ["Sao Paulo", -23.55, -46.63],
  ["Lagos", 6.52, 3.38],
  ["Dubai", 25.2, 55.27],
  ["Mumbai", 19.08, 72.88],
  ["Singapore", 1.35, 103.82],
  ["Tokyo", 35.68, 139.69],
  ["Sydney", -33.87, 151.21],
  ["Johannesburg", -26.2, 28.05],
  ["Frankfurt", 50.11, 8.68],
];

const ARCS = [
  [0, 1],
  [0, 5],
  [5, 7],
  [7, 8],
  [8, 2],
  [1, 3],
  [4, 0],
  [6, 7],
  [11, 5],
  [9, 7],
  [4, 10],
];

function mix(a, b, t) {
  return a + (b - a) * t;
}

function latLonToVector(lat, lon, radius) {
  const phi = (90 - lat) * THREE.MathUtils.DEG2RAD;
  const theta = (lon + 180) * THREE.MathUtils.DEG2RAD;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function earthColor(land, lat) {
  const pole = Math.min(1, Math.abs(lat) / (Math.PI / 2));
  if (pole > 0.8 && land > 0.45) return [232, 242, 238];
  if (land < 0.5) {
    const t = land / 0.5;
    return [mix(7, 18, t), mix(30, 86, t), mix(48, 98, t)];
  }
  if (land < 0.555) return [214, 184, 128];
  const t = Math.min(1, (land - 0.555) / 0.4);
  if (t < 0.55) {
    const k = t / 0.55;
    return [mix(18, 62, k), mix(118, 170, k), mix(108, 142, k)];
  }
  const k = (t - 0.55) / 0.45;
  return [mix(62, 214, k), mix(170, 196, k), mix(142, 140, k)];
}

function makeEarthTexture() {
  const width = 420;
  const height = 210;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(width, height);
  const data = image.data;

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const lat = (0.5 - v) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let x = 0; x < width; x += 1) {
      const lon = (x / width) * Math.PI * 2;
      const sx = cosLat * Math.cos(lon);
      const sy = sinLat;
      const sz = cosLat * Math.sin(lon);
      const broad = fbm3(sx * 1.65 + 1.4, sy * 1.65 - 0.3, sz * 1.65 + 0.6);
      const detail = fbm3(sx * 3.3 + 4.0, sy * 3.3, sz * 3.3 - 2.0);
      const land = broad * 0.8 + detail * 0.2;
      const rgb = earthColor(land, lat);
      const i = (y * width + x) * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(140,246,226,0.85)");
  gradient.addColorStop(1, "rgba(94,234,212,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addGraticule(parent) {
  const faint = new THREE.LineBasicMaterial({
    color: 0xb7fff2,
    transparent: true,
    opacity: 0.28,
  });
  const equatorMaterial = new THREE.LineBasicMaterial({
    color: 0xf2d7a4,
    transparent: true,
    opacity: 0.9,
  });

  const addLine = (points, material) => {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    parent.add(new THREE.Line(geometry, material));
  };

  for (let lat = -60; lat <= 60; lat += 30) {
    const points = [];
    for (let lon = -180; lon <= 180; lon += 4) {
      points.push(latLonToVector(lat, lon, GLOBE + 0.012));
    }
    addLine(points, lat === 0 ? equatorMaterial : faint);
  }

  for (let lon = -180; lon < 180; lon += 30) {
    const points = [];
    for (let lat = -80; lat <= 80; lat += 4) {
      points.push(latLonToVector(lat, lon, GLOBE + 0.012));
    }
    addLine(points, faint);
  }
}

function addArc(parent, start, end) {
  const points = [];
  const steps = 48;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const point = new THREE.Vector3().copy(start).lerp(end, t);
    const lift = Math.sin(Math.PI * t) * 0.34;
    point.normalize().multiplyScalar(GLOBE + 0.02 + lift);
    points.push(point);
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: 0xf2d7a4,
    transparent: true,
    opacity: 0.72,
  });
  parent.add(new THREE.Line(geometry, material));
}

function makeStars() {
  const count = 420;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 7 + Math.random() * 8;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi) * 0.72;
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xe7fff8,
    size: 0.028,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  return new THREE.Points(geometry, material);
}

function showFallback(canvas) {
  const note = canvas.parentElement?.querySelector(".webgl-fallback");
  if (note) note.hidden = false;
}

export function initHero(canvas) {
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    if (!renderer.getContext()) throw new Error("WebGL unavailable");
  } catch (error) {
    console.error(error);
    showFallback(canvas);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 0.15, 6.15);

  scene.add(new THREE.AmbientLight(0xc5d8ea, 0.62));
  const sun = new THREE.DirectionalLight(0xfff6e6, 2.7);
  sun.position.set(4.2, 2.4, 3.6);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x3ddecb, 1.05);
  fill.position.set(-4.5, -1.2, -2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xf2d7a4, 0.55);
  rim.position.set(-2.2, 3.2, -4);
  scene.add(rim);

  const stars = makeStars();
  scene.add(stars);

  const sway = new THREE.Group();
  scene.add(sway);

  const tilt = new THREE.Group();
  tilt.rotation.z = 0.32;
  sway.add(tilt);

  const yaw = new THREE.Group();
  tilt.add(yaw);

  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE, 72, 72),
    new THREE.MeshStandardMaterial({
      map: makeEarthTexture(),
      roughness: 0.52,
      metalness: 0.16,
      emissive: new THREE.Color(0x062830),
      emissiveIntensity: 0.28,
    }),
  );
  yaw.add(globe);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE + 0.14, 48, 48),
    new THREE.MeshBasicMaterial({
      color: 0x7ef0dc,
      transparent: true,
      opacity: 0.11,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  tilt.add(atmosphere);
  addGraticule(yaw);

  const cityVectors = CITIES.map(([, lat, lon]) => latLonToVector(lat, lon, GLOBE + 0.02));
  const glow = makeGlowTexture();
  cityVectors.forEach((position, index) => {
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 16),
      new THREE.MeshBasicMaterial({ color: index % 2 ? 0xf2d7a4 : 0xe8fff9 }),
    );
    marker.position.copy(position);
    yaw.add(marker);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      }),
    );
    sprite.position.copy(position);
    sprite.scale.setScalar(0.16);
    yaw.add(sprite);
  });

  ARCS.forEach(([from, to]) => addArc(yaw, cityVectors[from], cityVectors[to]));

  const orbits = new THREE.Group();
  sway.add(orbits);

  const ringSpecs = [
    { radius: 1.68, color: 0x5eead4, tilt: 0.08, roll: 0 },
    { radius: 1.92, color: 0xe0b15c, tilt: 0.62, roll: 0.45 },
    { radius: 2.12, color: 0x8d86ef, tilt: -0.42, roll: 0.7 },
  ];

  ringSpecs.forEach((spec) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius, 0.011, 12, 180),
      new THREE.MeshBasicMaterial({ color: spec.color }),
    );
    ring.rotation.x = Math.PI / 2 + spec.tilt;
    ring.rotation.y = spec.roll;
    orbits.add(ring);
  });

  const agentSpecs = [
    { radius: 1.68, speed: 0.42, phase: 0.4, incline: 0.08, color: 0x5eead4 },
    { radius: 1.68, speed: 0.42, phase: 2.7, incline: 0.08, color: 0xf2d7a4 },
    { radius: 1.92, speed: -0.3, phase: 1.0, incline: 0.62, color: 0xe0b15c },
    { radius: 1.92, speed: -0.3, phase: 3.5, incline: 0.62, color: 0xfff8ea },
    { radius: 2.12, speed: 0.24, phase: 0.8, incline: -0.42, color: 0xb7b4ff },
    { radius: 2.12, speed: 0.24, phase: 2.9, incline: -0.42, color: 0x5eead4 },
  ];

  const agents = agentSpecs.map((spec) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 18, 18),
      new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.65,
        roughness: 0.28,
        metalness: 0.2,
      }),
    );
    orbits.add(mesh);
    return { mesh, ...spec };
  });

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = { y: 0.95, x: 0.08 };
  const current = { y: 0.95, x: 0.08 };
  const swayTarget = { x: 0, y: 0 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let running = true;

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement || canvas);

  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    swayTarget.y = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    swayTarget.x = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    target.y += dx * 0.006;
    target.x = Math.max(-0.35, Math.min(0.45, target.x + dy * 0.003));
  });

  const endDrag = () => {
    dragging = false;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  const visibility = new IntersectionObserver(([entry]) => {
    running = entry.isIntersecting;
  });
  visibility.observe(canvas);

  renderer.setAnimationLoop((time) => {
    if (!running) return;
    const t = time * 0.001;
    if (!dragging && !reduce) target.y += 0.00115;
    current.y += (target.y - current.y) * 0.08;
    current.x += (target.x - current.x) * 0.08;
    yaw.rotation.y = current.y;
    yaw.rotation.x = current.x;

    sway.rotation.y += (swayTarget.y * 0.1 - sway.rotation.y) * 0.04;
    sway.rotation.x += (swayTarget.x * -0.06 - sway.rotation.x) * 0.04;

    if (!reduce) {
      orbits.rotation.y = t * 0.18;
      stars.rotation.y = t * 0.012;
    }

    agents.forEach((agent) => {
      const angle = t * agent.speed + agent.phase;
      const x = Math.cos(angle) * agent.radius;
      const z = Math.sin(angle) * agent.radius;
      const s = Math.sin(agent.incline);
      const c = Math.cos(agent.incline);
      agent.mesh.position.set(x, z * s, z * c);
    });

    renderer.render(scene, camera);
  });
}
