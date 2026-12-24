// 3D 小猫组件 —— three.js r170 + 开源 CC0 小猫模型（Vuena / free-low-poly-animals-cc0）
// 只在用户点「3D 小猫」时才动态 import 本模块（three.js 约 1.3 MB 不进首屏）。
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

export interface Cat3DHandle {
  spin: () => void;
  hi: () => void;
  resize: () => void;
}

export async function createCat3D(canvas: HTMLCanvasElement, say: (text: string) => void): Promise<Cat3DHandle> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min((window as any).devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x7ea36f, 2.2));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(2.5, 4, 3.5);
  scene.add(keyLight);

  const gltf: any = await new GLTFLoader().loadAsync(
    new URL('../assets/cat/animal_cat.glb', import.meta.url).href
  );
  const root = gltf.scene;
  const pivot = new THREE.Group();
  pivot.add(root);
  scene.add(pivot);

  // 把模型居中并缩放到 1.5 个单位高
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const k = 1.5 / Math.max(size.y, 0.001);
  root.scale.setScalar(k);
  root.position.set(-center.x * k, -box.min.y * k, -center.z * k);

  camera.position.set(0, 1.15, 4.15);
  camera.lookAt(0, 0.8, 0);

  const mixer = new THREE.AnimationMixer(root);
  const clips: any[] = gltf.animations || [];
  const find = (n: string) => clips.find((c: any) => c.name === n) || clips[0];
  let current: any = null;
  let backTimer: any = 0;

  function play(name: string, once: boolean) {
    const clip = find(name);
    if (!clip) return;
    const next = mixer.clipAction(clip);
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    if (current && current !== next) current.fadeOut(0.25);
    next.fadeIn(0.2).play();
    current = next;
    clearTimeout(backTimer);
    if (once) backTimer = setTimeout(function () { play('idle', false); }, Math.max(900, clip.duration * 1000));
  }

  play('idle', false);

  let dragging = false;
  let lastX = 0;
  let targetRot = 0;
  let auto = 0.0035;
  canvas.addEventListener('pointerdown', function (e: PointerEvent) {
    dragging = true;
    lastX = e.clientX;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', function (e: PointerEvent) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    targetRot += dx * 0.011;
  });
  const up = function () { dragging = false; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', up);

  function resize() {
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let last = performance.now();
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!dragging) targetRot += auto * dt * 60;
    pivot.rotation.y += (targetRot - pivot.rotation.y) * 0.2;
    mixer.update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  return {
    spin: function () { targetRot += Math.PI * 2; },
    hi: function () {
      play('call', true);
      say('喵～我是小侦探！你看，我可以转过去让你看另一面啦。');
    },
    resize: resize
  };
}
