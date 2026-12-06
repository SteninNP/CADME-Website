import * as THREE from "three";
import { fbm2 } from "./noise.js";

function mix(a, b, t) {
  return a + (b - a) * t;
}

function srgbToLinear(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function heightAt(x, z) {
  const n = fbm2(x * 0.46 + 1.7, z * 0.46 - 0.4);
  const ridge = 1 - Math.abs(fbm2(x * 0.95 + 4.2, z * 0.95) * 2 - 1);
  return n ** 1.45 * 0.72 + ridge * 0.38;
}

function terrainColor(height) {
  const t = Math.max(0, Math.min(1, height / 1.15));
  const stops = [
    [0, [8, 42, 54]],
    [0.22, [14, 96, 104]],
    [0.48, [36, 158, 138]],
    [0.7, [196, 168, 112]],
    [1, [246, 241, 230]],
  ];
  let lower = stops[0];
  let upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i += 1) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) {
      lower = stops[i];
      upper = stops[i + 1];
      break;
    }
  }
  const span = upper[0] - lower[0] || 1;
  const k = (t - lower[0]) / span;
  return [0, 1, 2].map((channel) => srgbToLinear(mix(lower[1][channel], upper[1][channel], k)));
}

function showFallback(canvas) {
  const note = canvas.parentElement?.querySelector(".webgl-fallback");
  if (note) note.hidden = false;
}

export function initTerrain(canvas) {
  if (!canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    if (!renderer.getContext()) throw new Error("WebGL unavailable");
  } catch (error) {
    console.error(error);
    showFallback(canvas);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x071820, 6.2, 10.5);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(3.15, 2.05, 3.25);
  camera.lookAt(0, 0.28, 0);

  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x0b3c44, 1.15));
  const sun = new THREE.DirectionalLight(0xfff3dd, 2.5);
  sun.position.set(4, 6, 2);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x5eead4, 0.85);
  rim.position.set(-5, 2, -3);
  scene.add(rim);

  const geometry = new THREE.PlaneGeometry(5.6, 4.4, 110, 86);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);

  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const height = heightAt(x, z);
    positions.setY(i, height);
    const rgb = terrainColor(height);
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const group = new THREE.Group();
  scene.add(group);

  const terrain = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.06,
    }),
  );
  group.add(terrain);

  const wire = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: 0xd8fff6,
      wireframe: true,
      transparent: true,
      opacity: 0.07,
    }),
  );
  group.add(wire);

  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0xf6e2b4 });
  const headMaterial = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
  [
    [0.35, -0.25],
    [-1.25, 0.55],
    [1.35, 0.85],
    [-0.4, -1.15],
  ].forEach(([x, z]) => {
    const height = heightAt(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, height + 0.28, 8), beaconMaterial);
    pole.position.set(x, (height + 0.28) / 2, z);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 16), headMaterial);
    head.position.set(x, height + 0.32, z);
    group.add(pole, head);
  });

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

  const visibility = new IntersectionObserver(([entry]) => {
    running = entry.isIntersecting;
  });
  visibility.observe(canvas);

  if (reduce) group.rotation.y = -0.45;

  renderer.setAnimationLoop((time) => {
    if (!running) return;
    if (!reduce) {
      const t = time * 0.001;
      group.rotation.y = Math.sin(t * 0.22) * 0.42;
      group.rotation.z = Math.sin(t * 0.16) * 0.035;
    }
    renderer.render(scene, camera);
  });
}
