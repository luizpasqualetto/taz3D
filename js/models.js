// Shapes for the sample products. Each builder returns a THREE.Group standing on y = 0.
// They stand in for product photos until real ones (or real STL files) exist.
import * as THREE from 'three';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, floor } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Plastic with visible print layers stacked along `axis`.
export function plastic(color, { axis = [0, 1, 0], layer = 0.026, glow = 0, ...rest } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.45, side: THREE.DoubleSide,
    emissive: glow ? color : 0x000000, emissiveIntensity: glow, ...rest
  });
  m.onBeforeCompile = s => {
    s.uniforms.uAxis = { value: new THREE.Vector3(...axis) };
    s.vertexShader = 'uniform vec3 uAxis; varying float vH; varying vec3 vAx;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vH = dot(position, uAxis); vAx = normalize(normalMatrix * uAxis);');
    s.fragmentShader = 'varying float vH; varying vec3 vAx;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lh = vH / ${layer.toFixed(4)}; float lf = 1.0 - smoothstep(0.25, 0.7, fwidth(lh));
        float lp = fract(lh) - 0.5; diffuseColor.rgb *= 1.0 - lf * 0.3 * smoothstep(0.3, 0.5, abs(lp));`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + vAx * lp * 0.75 * lf);');
  };
  m.customProgramCacheKey = () => 'layers' + layer;
  return m;
}

function geometry(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Hollow turned form. r(angle, t) is the outer radius at height t (0..1).
function vessel(r, h, { cols = 240, rows = 150, wall = 0.05, floorAt = 0.04, open = false } = {}) {
  const rings = [];
  if (!open) rings.push([0, 0, 0]);
  for (let i = 0; i <= rows; i++) rings.push([1, i / rows, 0]);
  for (let i = rows; i >= 0; i--) if (open || i / rows >= floorAt) rings.push([1, i / rows, wall]);
  if (!open) rings.push([0, floorAt, 0]);
  const pos = [], idx = [];
  for (const [k, t, w] of rings) for (let j = 0; j < cols; j++) {
    const a = j / cols * TAU, R = k ? max(0.001, r(a, t) - w) : 0;
    pos.push(R * cos(a), t * h, R * sin(a));
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < cols; j++) {
    const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, d = b + cols;
    idx.push(a, c, b, b, c, d);
  }
  return geometry(pos, idx);
}

// Turns a distance field (negative inside) into a smooth mesh (naive surface nets).
function fieldMesh(f, lo, hi, n) {
  const st = lo.map((l, i) => (hi[i] - l) / (n - 1)), v = new Float32Array(n * n * n);
  let q = 0;
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++)
    v[q++] = f(lo[0] + i * st[0], lo[1] + j * st[1], lo[2] + k * st[2]);
  const D = [1, n, n * n], cell = new Int32Array(n * n * n).fill(-1), pos = [], idx = [];
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const o = i + j * n + k * n * n; let c = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 8; e++) for (let b = 0; b < 3; b++) {
      if (e >> b & 1) continue;
      const g = e | 1 << b;
      const A = v[o + (e & 1) + (e >> 1 & 1) * n + (e >> 2) * n * n], B = v[o + (g & 1) + (g >> 1 & 1) * n + (g >> 2) * n * n];
      if (A < 0 === B < 0) continue;
      const t = A / (A - B); c++;
      x += (e & 1) + (b === 0 ? t : 0); y += (e >> 1 & 1) + (b === 1 ? t : 0); z += (e >> 2) + (b === 2 ? t : 0);
    }
    if (c) { cell[o] = pos.length / 3; pos.push(lo[0] + (i + x / c) * st[0], lo[1] + (j + y / c) * st[1], lo[2] + (k + z / c) * st[2]); }
  }
  for (let k = 1; k < n - 1; k++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const o = i + j * n + k * n * n;
    for (let b = 0; b < 3; b++) {
      const s = v[o] < 0; if (s === v[o + D[b]] < 0) continue;
      const u = D[(b + 1) % 3], w = D[(b + 2) % 3];
      const p = [cell[o - u - w], cell[o - w], cell[o], cell[o - u]];
      s ? idx.push(p[0], p[1], p[2], p[0], p[2], p[3]) : idx.push(p[0], p[2], p[1], p[0], p[3], p[2]);
    }
  }
  return geometry(pos, idx);
}

const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = sqrt(a * a + b * b + d * d); return (k - 1) * min(r[0], r[1], r[2]); };
const cap = (x, y, z, a, b, r) => {
  const p = [x - a[0], y - a[1], z - a[2]], q = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const h = min(1, max(0, (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (q[0] ** 2 + q[1] ** 2 + q[2] ** 2)));
  return Math.hypot(p[0] - q[0] * h, p[1] - q[1] * h, p[2] - q[2] * h) - r;
};
const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const group = (...o) => new THREE.Group().add(...o);
const ball = (r, m, x, y, z, s = [1, 1, 1]) => { const o = mesh(new THREE.SphereGeometry(r, 40, 28), m, x, y, z); o.scale.set(...s); return o; };

export const builders = {
  'twister-vase': c => group(mesh(vessel((a, t) => {
    const base = 0.36 + 0.62 * t ** 1.5 + 0.07 * sin(t * 9);
    const p = a * 8 + t * Math.PI * 7 + 0.5 * sin(t * 5);
    return base * (1 + 0.13 * (1 - abs(sin(p / 2)) * 2) * smooth(0, 0.08, t));
  }, 2.5, { cols: 360 }), plastic(c))),

  'ripple-vase': c => group(mesh(vessel((a, t) => {
    const base = 0.42 + 0.5 * sin(min(1, t * 1.12) * Math.PI * 0.93) ** 0.8 + 0.1 * smooth(0.85, 1, t);
    return base + 0.045 * sin(a * 18) * sin(t * Math.PI * 13);
  }, 2, { cols: 360, rows: 220 }), plastic(c))),

  'pleat-planter': c => {
    const pleat = (a, n) => abs((a / TAU * n) % 1 * 2 - 1);
    const g = group(
      mesh(vessel((a, t) => mix(0.68, 0.98, t) + 0.13 * (pleat(a, 26) - 0.5), 1.15, { cols: 26 * 12, wall: 0.07 }), plastic(c), 0, 0.09),
      mesh(vessel((a, t) => mix(0.88, 0.98, t), 0.16, { rows: 12, floorAt: 0.4 }), plastic(c)),
      mesh(new THREE.CylinderGeometry(0.84, 0.8, 0.05, 48), new THREE.MeshStandardMaterial({ color: '#3a2417', roughness: 1 }), 0, 1.06));
    const leaf = new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: 0.6 });
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996, q = i / 45, o = new THREE.Group();
      const b = ball(1, leaf, 0, 0, mix(0.1, 0.5, q), [mix(0.07, 0.17, q), 0.05, mix(0.14, 0.36, q)]);
      o.add(b); o.rotation.set(-mix(1.35, 0.22, q), a, 0, 'YXZ'); o.position.y = mix(1.3, 1.12, q); g.add(o);
    }
    return g;
  },

  'mushroom-lamp': c => group(
    mesh(vessel((a, t) => mix(0.62, 0.24, smooth(0, 0.55, t)) + 0.02 * sin(a * 24), 1.35), plastic('#f7e8d2')),
    mesh(vessel((a, t) => max(0.02, 1.12 * sqrt(max(0, 1 - t ** 2.3))) * (1 + 0.028 * sin(a * 36)) * (0.94 + 0.06 * smooth(0, 0.12, t)), 1.0, { cols: 432, open: true }), plastic(c, { glow: 0.55 }), 0, 1.1)),

  'column-lamp': c => group(
    mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.14, 80), plastic('#8e1f2a'), 0, 0.07),
    mesh(vessel((a, t) => (0.5 + 0.05 * sin(t * Math.PI)) * (1 + 0.16 * cos(a * 6 + t * 5.2)), 2.7, { cols: 300 }), plastic(c, { glow: 0.5 }), 0, 0.14)),

  'gyroid': (c, n = 120) => {
    const k = 5.4;
    return group(mesh(fieldMesh((x, y, z) => {
      const g = sin(x * k) * cos(y * k) + sin(y * k) * cos(z * k) + sin(z * k) * cos(x * k);
      return max(abs(g) / k - 0.055, Math.hypot(x, y, z) - 1.05, -0.94 - y);
    }, [-1.12, -1.12, -1.12], [1.12, 1.12, 1.12], n), plastic(c), 0, 0.94));
  },

  'trefoil-knot': c => {
    class Knot extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { t *= TAU; return o.set(sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -1.15 * sin(3 * t)).multiplyScalar(0.36); } }
    const N = 420, M = 36, cu = new Knot(), fr = cu.computeFrenetFrames(N, true), pos = [], idx = [], P = new THREE.Vector3();
    for (let i = 0; i < N; i++) { cu.getPointAt(i / N, P); for (let j = 0; j < M; j++) {
      const a = j / M * TAU, r = 0.25 * (1 + 0.13 * cos(a * 6 + i / N * TAU * 4)), A = fr.normals[i], B = fr.binormals[i];
      pos.push(P.x + r * (cos(a) * A.x + sin(a) * B.x), P.y + r * (cos(a) * A.y + sin(a) * B.y), P.z + r * (cos(a) * A.z + sin(a) * B.z));
      const e = (i + 1) % N, f = (j + 1) % M; idx.push(i * M + j, e * M + j, i * M + f, i * M + f, e * M + j, e * M + f);
    } }
    const g = geometry(pos, idx); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0);
    return group(mesh(g, plastic(c)));
  },

  'whirlpool-disc': c => {
    const R = 1.2, nr = 220, na = 420, pos = [], idx = [];
    for (let i = 0; i <= nr; i++) for (let j = 0; j < na; j++) {
      const q = i / nr, a = j / na * TAU, r = q * R, e = 1 - smooth(0.84, 0.97, q);
      const w = 0.5 + 0.5 * sin(5 * a + 17 * q ** 0.7 * 1.6), z = i === nr ? 0 : (0.09 + 0.17 * w * smooth(0, 0.25, q) * (0.55 + 0.45 * q)) * e + 0.04;
      pos.push(r * cos(a), r * sin(a) + R, z);
      if (i < nr) { const b = i * na + j, d = i * na + (j + 1) % na; idx.push(b, b + na, d, d, b + na, d + na); }
    }
    const g = group(mesh(geometry(pos, idx), plastic(c, { axis: [0, 0, 1], layer: 0.02 }))); g.rotation.x = -0.14; return group(g);
  },

  'contour-panel': c => {
    const N = 300, S = 2.3, L = 8, pos = [], col = [], idx = [], A = new THREE.Color(c), B = new THREE.Color('#fff8ef'), T = new THREE.Color();
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const x = j / N * 2 - 1, y = i / N * 2 - 1;
      const v = 0.95 * Math.exp(-((x - 0.35) ** 2 + (y - 0.3) ** 2) * 3.2) + 0.72 * Math.exp(-((x + 0.5) ** 2 * 2 + (y + 0.35) ** 2 * 4)) + 0.1 * sin(x * 5 + y * 3) + 0.08 * cos(y * 7 - x * 2) + 0.12;
      const l = max(0, min(L - 1, v * L * 0.92)), s = floor(l) + smooth(0.86, 1, l % 1), rim = max(abs(x), abs(y)) > 0.995;
      pos.push(x * S / 2, y * S / 2 + S / 2, rim ? 0 : 0.06 + s * 0.055); T.copy(A).lerp(B, s / L * 0.85); col.push(T.r, T.g, T.b);
      if (i < N && j < N) { const a = i * (N + 1) + j; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    }
    const g = geometry(pos, idx); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const o = group(mesh(g, plastic('#ffffff', { axis: [0, 0, 1], layer: 0.0275, vertexColors: true }))); o.rotation.x = -0.14; return group(o);
  },

  'hex-organiser': c => {
    const g = new THREE.Group(), hs = [1.75, 1.25, 0.8, 0.55, 0.95, 1.45, 1.6], hex = a => 0.47 * cos(Math.PI / 6) / cos((a % (TAU / 6)) - Math.PI / 6);
    hs.forEach((h, i) => { const a = i ? (i - 1) * TAU / 6 + Math.PI / 6 : 0, d = i ? 0.79 : 0;
      const q = vessel(x => hex(x), h, { cols: 6, rows: 1, wall: 0.06, floorAt: 0 }).toNonIndexed(); q.computeVertexNormals();
      g.add(mesh(q, plastic(c), d * cos(a), 0, d * sin(a))); });
    const pen = (m, x, z, rx, rz, l) => { const o = new THREE.Group(); o.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, l, 20), new THREE.MeshStandardMaterial({ color: m, roughness: 0.4 }), 0, l / 2)); o.position.set(x, 0.05, z); o.rotation.set(rx, 0, rz); g.add(o); };
    pen('#ff4b2e', 0.05, 0, 0.08, -0.13, 2.5); pen('#fff', -0.08, 0.05, -0.05, 0.12, 2.35); pen('#8f8799', 0.05, -0.75, -0.08, -0.1, 2.2);
    return g;
  },

  'flexi-wyrm': c => {
    const g = new THREE.Group(), m = plastic(c, { layer: 0.022 }), sp = new THREE.ConeGeometry(0.075, 0.24, 5), n = 40; let a = 0.4, last;
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1), R = 0.2 + 0.125 * a, x = R * cos(a), z = R * sin(a), s = mix(0.07, 0.2, q ** 0.7);
      const o = new THREE.Group(); o.position.set(x, s * 0.8, z); o.rotation.y = -a - 0.1;
      o.add(ball(1, m, 0, 0, 0, [s * 1.15, s * 0.8, s * 0.72]));
      const k = mesh(sp, m, 0, s * 0.95, 0); k.scale.setScalar(s * 5); o.add(k);
      if (i > 10 && i % 9 === 3) for (const d of [-1, 1]) o.add(ball(1, m, d * s * 1.3, -s * 0.45, 0, [s * 0.75, s * 0.32, s * 0.45]));
      g.add(o); last = { a, R }; a += mix(0.17, 0.3, q) * 0.72 / R * 0.95;
    }
    const h = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: '#fff' }), k = new THREE.MeshStandardMaterial({ color: '#1a0f0a', roughness: 0.2 });
    h.add(ball(1, m, 0, 0.1, 0, [0.27, 0.21, 0.3]), ball(1, m, 0, 0.03, 0.32, [0.17, 0.12, 0.24]));
    for (const d of [-1, 1]) {
      h.add(ball(0.075, w, d * 0.17, 0.22, 0.16), ball(0.042, k, d * 0.2, 0.235, 0.215), ball(0.022, k, d * 0.06, 0.11, 0.52));
      const horn = mesh(new THREE.ConeGeometry(0.06, 0.36, 16), m, d * 0.15, 0.34, -0.14); horn.rotation.set(-0.75, 0, -d * 0.25); h.add(horn);
    }
    h.position.set(last.R * cos(a) * 1.02, 0.16, last.R * sin(a) * 1.02); h.rotation.y = -a; h.scale.setScalar(1.15); g.add(h);
    return g;
  },

  'tassie-devil': (c, n = 116) => {
    const side = (x, a, b) => x < 0 ? a : b;
    const torso = (x, y, z) => join(ell(x, y, z, [0, 0.72, 0], [0.66, 0.74, 0.58]), ell(x, y, z, [0, 1.2, 0.06], [0.47, 0.5, 0.44]), 0.3);
    const body = (x, y, z) => {
      const X = abs(x); let d = torso(x, y, z);
      d = join(d, ell(x, y, z, [0, 1.74, 0.14], [0.56, 0.47, 0.5]), 0.16);
      d = join(d, ell(x, y, z, [0, 1.62, 0.6], [0.29, 0.22, 0.32]), 0.18);
      d = join(d, ell(X, y, z, [0.41, 2.17, 0.02], [0.21, 0.25, 0.11]), 0.09);
      d = max(d, -ell(X, y, z, [0.42, 2.18, 0.14], [0.13, 0.17, 0.1]));
      d = max(d, -ell(x, y, z, [0, 1.43, 0.72], [0.2, 0.1, 0.3]));
      d = join(d, ell(x, y, z, [0, 1.34, 0.56], [0.2, 0.07, 0.27]), 0.05);
      d = join(d, cap(X, y, z, [0.46, 1.12, 0.12], [0.4, 0.72, 0.56], 0.13), 0.1);
      d = join(d, ell(X, y, z, [0.38, 0.68, 0.62], [0.15, 0.13, 0.14]), 0.05);
      d = join(d, ell(X, y, z, [0.47, 0.42, 0.22], [0.27, 0.36, 0.38]), 0.12);
      d = join(d, ell(X, y, z, [0.45, 0.13, 0.6], [0.2, 0.14, 0.3]), 0.08);
      d = join(d, cap(x, y, z, [0, 0.25, -0.45], [0.55, 0.16, -0.95], 0.14), 0.15);
      return max(d, 0.005 - y);
    };
    const bone = plastic('#fff3e0'), ink = new THREE.MeshStandardMaterial({ color: '#120b08', roughness: 0.15 });
    const lo = [-0.95, -0.06, -1.15], hi = [0.95, 2.5, 1.05];
    const g = group(
      mesh(fieldMesh(body, lo, hi, n), plastic(c)),
      mesh(fieldMesh((x, y, z) => max(torso(x, y, z) - 0.022, abs(y - 1.0 - 0.75 * x * x) - 0.085, 0.05 - z), [-0.7, 0.7, 0], [0.7, 1.5, 0.75], 80), bone),
      ball(1, plastic('#8e1f2a'), 0, 1.38, 0.62, [0.12, 0.03, 0.2]),
      ball(1, new THREE.MeshPhysicalMaterial({ color: c === '#2b2134' ? '#ff4b2e' : '#231a2b', roughness: 0.25, clearcoat: 1 }), 0, 1.73, 0.9, [0.11, 0.08, 0.07]));
    for (const d of [-1, 1]) {
      g.add(ball(1, bone, d * 0.23, 1.89, 0.53, [0.12, 0.13, 0.08]), ball(0.055, ink, d * 0.21, 1.89, 0.6));
      const up = mesh(new THREE.ConeGeometry(0.045, 0.15, 14), bone, d * 0.13, 1.45, 0.79); up.rotation.x = Math.PI; g.add(up);
      g.add(mesh(new THREE.ConeGeometry(0.035, 0.1, 14), bone, d * 0.09, 1.42, 0.74));
    }
    return g;
  }
};
