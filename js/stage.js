// Lights, floor shadow and camera shared by the product viewer and tools/render.html.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

export function makeStage(canvas, { preserve = false } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: preserve });
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight('#fff4e8', 2.6); key.position.set(-2.4, 8, 3.4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#150d1b', opacity: 0.38 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const holder = new THREE.Group(); scene.add(key, floor, holder);
  let box = new THREE.Box3();
  return {
    holder, scene, cam, gl,
    show(obj) {
      holder.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); holder.clear();
      obj.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      holder.add(obj); box = new THREE.Box3().setFromObject(obj);
    },
    draw(w, h, { ratio = 1, fit = 1.12, pitch = 0.24 } = {}) {
      gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h;
      const s = box.getSize(new THREE.Vector3()), y = (box.min.y + box.max.y) / 2, wide = Math.hypot(s.x, s.z) * 0.82;
      const half = Math.max(s.y + s.z * pitch * 0.6, wide / Math.min(cam.aspect, 1.6)) / 2 * fit, d = half / Math.tan(cam.fov * Math.PI / 360) + wide * 0.3;
      cam.position.set(0, y + Math.sin(pitch) * d, Math.cos(pitch) * d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
      gl.render(scene, cam);
    }
  };
}
