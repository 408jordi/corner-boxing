// Procedural 3D boxer: an articulated athlete built from code (no external assets),
// driven by pose channels and solved with analytic two-bone IK for arms and legs.
import * as THREE from './vendor/three.module.min.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;


// ---------- Default pose (orthodox guard) ----------
// Hands (L/R) are in the "fight frame": origin at the upper spine (chest), facing the opponent (+Z),
// +X is the fighter's left. hw blends hands into world/floor coordinates (floor exercises).
// Feet: [x, z, yawDeg, heelDeg, lift] (ankle position on the floor, before stage yaw). Poles are direction hints.
export const GUARD = {
  rx: 0, ry: 0.965, rz: -0.02, yaw: 0, ox: 0, oz: 0, blade: -38, pitch: 8, roll: 0,
  cyaw: 0, cpitch: 6, croll: 0,
  hpitch: 12, hyaw: 0, hroll: 0, look: 1,
  L: [0.13, 0.28, 0.42], R: [-0.12, 0.33, 0.2],
  Lp: [0.6, -1, -0.2], Rp: [-0.6, -1, -0.3],
  Lr: 35, Rr: 35, hw: 0,
  Lf: [0.12, 0.25, -18, 0, 0], Rf: [-0.2, -0.24, -52, 24, 0],
  Lk: null, Rk: null, fist: 1,
};

function ellipsoid(rx, ry, rz, w = 28, h = 18) {
  const g = new THREE.SphereGeometry(1, w, h);
  g.scale(rx, ry, rz);
  return g;
}
function lathe(len, prof, seg = 24) {
  const pts = prof.map(([t, r]) => new THREE.Vector2(Math.max(0.0005, r), -t * len));
  const g = new THREE.LatheGeometry(pts, seg);
  g.computeVertexNormals();
  return g;
}

// Basis with local +Y along dir and +Z toward ref (orthogonalised).
const _m = new THREE.Matrix4();
function basisQ(dir, ref, out = new THREE.Quaternion()) {
  const y = dir.clone().normalize();
  let z = ref.clone().sub(y.clone().multiplyScalar(ref.dot(y)));
  if (z.lengthSq() < 1e-8) z = Math.abs(y.z) < 0.9 ? V(0, 0, 1) : V(1, 0, 0);
  z.normalize();
  const x = V().crossVectors(y, z).normalize();
  z = V().crossVectors(x, y).normalize();
  return out.setFromRotationMatrix(_m.makeBasis(x, y, z));
}

const srgbToLin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

export async function loadBoxerModel(base = './models/boxer') {
  const [meta, bin] = await Promise.all([
    fetch(`${base}.json`).then((r) => { if (!r.ok) throw new Error('model json'); return r.json(); }),
    // geometry is stored as base64 text so any static host (and the preview) serves it
    fetch(`${base}.bin.txt`).then((r) => { if (!r.ok) throw new Error('model bin'); return r.text(); }).then((t) => { const b = atob(t.trim()); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }),
  ]);
  return { meta, bin };
}

// ---------- Boxer (skinned MakeHuman athlete) ----------
export class Boxer {
  constructor(model) {
    const { meta, bin } = model;
    const n = meta.vertices; const o = meta.offsets;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, o.position, n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, o.index, meta.triangles * 3), 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bin, o.skinIndex, n * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bin, o.skinWeight, n * 4), 4, true));
    const c8 = new Uint8Array(bin, o.color, n * 3); const col = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) col[i] = srgbToLin(c8[i]);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    meta.groups.forEach(([s, c, m]) => g.addGroup(s, c, m));
    g.computeVertexNormals();

    const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.0 });
    const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.0 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0xc8121a, roughness: 0.3, metalness: 0.04 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf1f1f2, roughness: 0.4 });
    this.materials = { skinMat, eyeMat, gloveMat, cuffMat };

    // Bones: identity rest rotation, positioned at their heads.
    this.bones = {}; this.rest = {};
    const list = [];
    for (const b of meta.bones) {
      const bone = new THREE.Bone(); bone.name = b.name;
      const h = V(...b.head);
      if (b.parent) { bone.position.copy(h).sub(V(...meta.bones.find((x) => x.name === b.parent).head)); this.bones[b.parent].add(bone); }
      else bone.position.copy(h);
      this.bones[b.name] = bone; this.rest[b.name] = { head: h, tail: V(...b.tail) };
      list.push(bone);
    }
    this.skeleton = new THREE.Skeleton(list);
    this.mesh = new THREE.SkinnedMesh(g, [skinMat, eyeMat]);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.bones.Root);
    this.group.add(this.mesh);
    this.group.updateMatrixWorld(true);
    this.mesh.bind(this.skeleton);

    const R = this.rest; const H = (k) => R[k].head;
    this.dim = {
      armA: H('lowerarm_l').distanceTo(H('upperarm_l')),
      armB: H('hand_l').distanceTo(H('lowerarm_l')) + 0.07,
      legA: H('calf_l').distanceTo(H('thigh_l')),
      legB: H('foot_l').distanceTo(H('calf_l')),
      ankleH: H('foot_l').y, footLen: Math.hypot(H('ball_l').z - H('foot_l').z, H('ball_l').y - H('foot_l').y),
    };
    // Rest references for each driven bone: [restDir, restRef]
    this.ref = {};
    for (const s of ['l', 'r']) {
      const sh = H(`upperarm_${s}`); const el = H(`lowerarm_${s}`); const wr = H(`hand_${s}`);
      const u = wr.clone().sub(sh).normalize();
      const bend = el.clone().sub(sh); bend.sub(u.clone().multiplyScalar(bend.dot(u)));
      this.ref[`upperarm_${s}`] = [el.clone().sub(sh), bend.lengthSq() > 1e-6 ? bend : V(0, 0, 1)];
      const thumbSide = H(`index_01_${s}`).clone().sub(H(`pinky_01_${s}`));
      this.ref[`lowerarm_${s}`] = [wr.clone().sub(el), thumbSide];
      const hip = H(`thigh_${s}`); const kn = H(`calf_${s}`); const an = H(`foot_${s}`);
      this.ref[`thigh_${s}`] = [kn.clone().sub(hip), V(0, 0, 1)];
      this.ref[`calf_${s}`] = [an.clone().sub(kn), V(0, 0, 1)];
      this.ref[`foot_${s}`] = [H(`ball_${s}`).clone().sub(an), V(0, 1, 0)];
      this.ref[`clavicle_${s}`] = [H(`upperarm_${s}`).clone().sub(H(`clavicle_${s}`)), V(0, 1, 0)];
    }
    this.restQ = {};
    for (const [k, [d, r]] of Object.entries(this.ref)) this.restQ[k] = basisQ(d, r).invert();

    // Gloves (cover the hands; fingers are folded into a fist underneath)
    this.gloves = {};
    for (const s of ['l', 'r']) {
      const sign = s === 'l' ? 1 : -1;
      const gl = new THREE.Group();
      // model in a canonical frame: +Y along the hand, +Z = thumb side, +X = back of hand
      const body = new THREE.Mesh(ellipsoid(0.058, 0.08, 0.064), gloveMat); body.position.set(0.004, 0.072, 0); gl.add(body);
      const pad = new THREE.Mesh(ellipsoid(0.05, 0.05, 0.058), gloveMat); pad.position.set(-0.012, 0.11, 0); gl.add(pad);
      const thumb = new THREE.Mesh(ellipsoid(0.021, 0.048, 0.022), gloveMat); thumb.position.set(-0.025, 0.07, 0.055); thumb.rotation.set(0.35, 0, 0.25); gl.add(thumb);
      const cuff = new THREE.Mesh(lathe(0.1, [[0, 0.05], [0.4, 0.047], [1, 0.044]]), gloveMat); cuff.position.set(0.002, 0.04, 0); cuff.rotation.x = Math.PI; gl.add(cuff);
      const stripe = new THREE.Mesh(lathe(0.016, [[0, 0.0485], [1, 0.0485]]), cuffMat); stripe.position.set(0.002, -0.01, 0); stripe.rotation.x = Math.PI; gl.add(stripe);
      gl.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      const hand = this.bones[`hand_${s}`];
      const holder = new THREE.Group(); hand.add(holder);
      // align canonical frame to the rest hand (Y along forearm direction, Z toward thumb side)
      const [fd, ts] = this.ref[`lowerarm_${s}`];
      holder.quaternion.copy(basisQ(fd, ts));
      holder.add(gl);
      void sign;
      this.gloves[s] = gl;
      // fold fingers away inside the glove
      for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) this.bones[`${f}_01_${s}`].scale.setScalar(0.35);
    }
    // Boxing shoes (high-top) on the foot bones; toes tucked inside
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.45 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xeeeeef, roughness: 0.6 });
    for (const s of ['l', 'r']) {
      const f = this.bones[`foot_${s}`];
      const dir = this.ref[`foot_${s}`][0].clone().normalize();
      const sh = new THREE.Group();
      sh.quaternion.copy(basisQ(V(0, 1, 0), V(dir.x, 0, dir.z)));
      const body = new THREE.Mesh(ellipsoid(0.052, 0.05, 0.135), shoeMat); body.position.set(0, -0.032, 0.062); sh.add(body);
      const collar = new THREE.Mesh(lathe(0.15, [[0, 0.046], [0.5, 0.05], [1, 0.056]]), shoeMat); collar.position.set(0, 0.09, -0.004); sh.add(collar);
      const sole = new THREE.Mesh(ellipsoid(0.054, 0.014, 0.137), soleMat); sole.position.set(0, -0.072, 0.062); sh.add(sole);
      const stripe = new THREE.Mesh(lathe(0.012, [[0, 0.0565], [1, 0.0565]]), this.materials.gloveMat); stripe.position.set(0, 0.095, -0.004); sh.add(stripe);
      sh.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      f.add(sh);
      this.bones[`ball_${s}`].scale.setScalar(0.55);
    }
    this.pose = { ...GUARD };
    this.apply(GUARD);
  }

  setStance(southpaw) { this.group.scale.x = southpaw ? -1 : 1; }

  _setWorldQ(bone, wq) {
    const pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq);
    bone.quaternion.copy(pq.invert().multiply(wq));
    bone.updateMatrixWorld(true);
  }
  // Point a bone (by its rest direction/reference) along dir with reference ref (both world).
  _aim(name, dir, ref) {
    const q = basisQ(dir, ref).multiply(this.restQ[name]);
    this._setWorldQ(this.bones[name], q);
  }
  _ik(rootPos, target, a, b, pole) {
    const d0 = target.clone().sub(rootPos);
    let d = d0.length();
    const u = d0.clone().normalize();
    d = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.002);
    const cosA = (a * a + d * d - b * b) / (2 * a * d);
    const alpha = Math.acos(Math.min(1, Math.max(-1, cosA)));
    let v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)));
    if (v.lengthSq() < 1e-8) v = Math.abs(u.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
    v.normalize();
    const mid = rootPos.clone().add(u.clone().multiplyScalar(Math.cos(alpha) * a)).add(v.clone().multiplyScalar(Math.sin(alpha) * a));
    const end = rootPos.clone().add(u.clone().multiplyScalar(d));
    return { mid, end, v };
  }
  _stage(p) {
    const yaw = p.yaw * D2R; const c = Math.cos(yaw); const s = Math.sin(yaw);
    const tf = (x, y, z) => { const dx = x - p.ox; const dz = z - p.oz; return V(p.ox + dx * c + dz * s, y, p.oz - dx * s + dz * c); };
    const rot = (x, y, z) => V(x * c + z * s, y, -x * s + z * c);
    return { yaw, tf, rot };
  }
  _wp(name) { const v = V(); this.bones[name].getWorldPosition(v); return v; }

  apply(p) {
    this.pose = p;
    const B = this.bones; const st = this._stage(p);
    // root / pelvis
    B.Root.position.set(0, 0, 0); B.Root.quaternion.identity();
    const root = st.tf(p.rx, p.ry, p.rz);
    B.pelvis.position.copy(root).sub(B.Root.position);
    B.pelvis.quaternion.setFromEuler(new THREE.Euler(p.pitch * D2R, st.yaw + p.blade * D2R, p.roll * D2R, 'YXZ'));
    // spine: distribute chest rotation
    const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.cpitch * D2R / 3, p.cyaw * D2R / 3, p.croll * D2R / 3, 'YXZ'));
    B.spine_01.quaternion.copy(sq); B.spine_02.quaternion.copy(sq); B.spine_03.quaternion.copy(sq);
    B.neck_01.quaternion.identity(); B.head.quaternion.identity();
    for (const s of ['l', 'r']) B[`clavicle_${s}`].quaternion.identity();
    this.group.updateMatrixWorld(true);

    // head: face the opponent with the chin down
    const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.hpitch * D2R, st.yaw + p.hyaw * D2R, ((p.roll + p.croll) * 0.45 + p.hroll) * D2R, 'YXZ'));
    const sp3 = new THREE.Quaternion(); B.spine_03.getWorldQuaternion(sp3);
    const free = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.hpitch * D2R, p.hyaw * D2R, p.hroll * D2R, 'YXZ'));
    const local = sp3.clone().invert().multiply(want);
    const hq = free.slerp(local, Math.min(1, Math.max(0, p.look)));
    const half = new THREE.Quaternion().slerp(hq, 0.4);
    B.neck_01.quaternion.copy(half);
    B.neck_01.updateMatrixWorld(true);
    B.head.quaternion.copy(half.clone().invert().multiply(hq));
    B.head.updateMatrixWorld(true);

    // arms
    const chestPos = this._wp('spine_03');
    for (const [side, s] of [['L', 'l'], ['R', 'r']]) {
      const t = p[side];
      const frameT = st.rot(t[0], t[1], t[2]).add(chestPos);
      const worldT = st.tf(t[0], t[1], t[2]);
      const target = frameT.lerp(worldT, p.hw);
      // clavicle: protract/elevate a little as the arm reaches forward or up
      const cl = this._wp(`clavicle_${s}`);
      const restDir = this.ref[`clavicle_${s}`][0].clone();
      const fwd = st.rot(0, 0, 1);
      const reachF = Math.max(0, Math.min(1, (target.clone().sub(cl).dot(fwd) - 0.2) / 0.4));
      const reachU = Math.max(0, Math.min(1, (target.y - cl.y - 0.1) / 0.4));
      const pelvisQ = new THREE.Quaternion(); B.spine_03.getWorldQuaternion(pelvisQ);
      const cdir = restDir.clone().applyQuaternion(pelvisQ).normalize().add(fwd.clone().multiplyScalar(0.28 * reachF)).add(V(0, 0.22 * reachU + 0.05 * reachF, 0));
      this._aim(`clavicle_${s}`, cdir, V(0, 1, 0).applyQuaternion(pelvisQ));
      const sh = this._wp(`upperarm_${s}`);
      const pl = p[`${side}p`];
      const pole = st.rot(pl[0], pl[1], pl[2]);
      const { mid, end, v } = this._ik(sh, target, this.dim.armA, this.dim.armB, pole);
      this._aim(`upperarm_${s}`, mid.clone().sub(sh), v);
      // forearm twist: roll 0 = palm down (thumb side inward), 90 = vertical fist (thumb up)
      const a = end.clone().sub(mid).normalize();
      const inward = st.rot(side === 'L' ? -1 : 1, 0, 0);
      let e1 = inward.clone().sub(a.clone().multiplyScalar(inward.dot(a)));
      if (e1.lengthSq() < 1e-4) e1 = st.rot(0, 0, 1).sub(a.clone().multiplyScalar(a.z));
      e1.normalize();
      let e2 = V().crossVectors(a, e1).normalize();
      if (e2.y < 0) e2.negate();
      const roll = (p[`${side}r`] || 0) * D2R;
      const thumb = e1.clone().multiplyScalar(Math.cos(roll)).add(e2.clone().multiplyScalar(Math.sin(roll)));
      // split the twist between forearm and wrist to avoid candy-wrapping at the elbow
      const thumbMid = e1.clone().lerp(thumb, 0.5).normalize();
      this._aim(`lowerarm_${s}`, a, thumbMid);
      this._setWorldQ(B[`hand_${s}`], basisQ(a, thumb).multiply(this.restQ[`lowerarm_${s}`]));
    }

    // legs
    for (const [side, s] of [['L', 'l'], ['R', 'r']]) {
      const f = p[`${side}f`];
      const heel = (f[3] || 0) * D2R; const lift = f[4] || 0;
      const fyaw = st.yaw + f[2] * D2R;
      const fw = V(Math.sin(fyaw), 0, Math.cos(fyaw));
      const base = st.tf(f[0], 0, f[1]);
      const L = this.dim.footLen;
      const ankle = base.clone().add(V(0, this.dim.ankleH + lift + Math.sin(heel) * L, 0)).add(fw.clone().multiplyScalar((1 - Math.cos(heel)) * L));
      const hp = this._wp(`thigh_${s}`);
      const kp = p[`${side}k`];
      const out = V(Math.cos(fyaw), 0, -Math.sin(fyaw)).multiplyScalar(side === 'L' ? 0.25 : -0.25);
      const pole = kp ? st.rot(kp[0], kp[1], kp[2]) : fw.clone().add(out).add(V(0, 0.05, 0));
      const { mid, end, v } = this._ik(hp, ankle, this.dim.legA, this.dim.legB, pole);
      this._aim(`thigh_${s}`, mid.clone().sub(hp), v);
      this._aim(`calf_${s}`, end.clone().sub(mid), v);
      // foot: yaw + heel lift; toes stay on the floor when the heel rises
      let fdir = fw.clone().multiplyScalar(Math.cos(heel)).add(V(0, -Math.sin(heel), 0));
      if (lift > 0.2) { const sd = end.clone().sub(mid).normalize(); fdir = fw.clone().multiplyScalar(0.6).add(sd.multiplyScalar(0.8)).normalize(); }
      const restFoot = this.ref[`foot_${s}`][0].clone().normalize();
      const restPitch = Math.atan2(-restFoot.y, Math.hypot(restFoot.x, restFoot.z));
      const fd = fdir.clone().applyAxisAngle(V(Math.cos(fyaw), 0, -Math.sin(fyaw)), restPitch);
      this._aim(`foot_${s}`, fd, V(0, 1, 0));
      const bq = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lift > 0.2 ? 0 : -heel * 0.9);
      B[`ball_${s}`].quaternion.copy(bq);
    }
    this.group.updateMatrixWorld(true);
  }

  probe() {
    const w = (n) => this._wp(n);
    const glove = (s) => { const v = V(0, 0.08, 0); return this.gloves[s].localToWorld(v); };
    return { L: glove('l'), R: glove('r'), head: w('head'), chest: w('spine_03'), pelvis: w('pelvis'),
      Lfoot: w('foot_l'), Rfoot: w('foot_r'), Lelbow: w('lowerarm_l'), Relbow: w('lowerarm_r'), Lknee: w('calf_l'), Rknee: w('calf_r'),
      Lball: w('ball_l'), Rball: w('ball_r') };
  }
}

// ---------- Stage: renderer, lights, camera ----------
export class Stage {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'stage-canvas';
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.boxer = null;

    const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x221214, 1.25);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(2.2, 4, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera; sc.left = -1.6; sc.right = 1.6; sc.top = 2.4; sc.bottom = -0.6; sc.near = 0.5; sc.far = 10;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xff6a5a, 0.8);
    rim.position.set(-3, 2.2, -2.5);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0x9fb4ff, 0.5);
    fill.position.set(-2, 1, 3);
    this.scene.add(fill);

    // floor: soft spotlight disc + ring
    const fc = document.createElement('canvas'); fc.width = fc.height = 256;
    const fx = fc.getContext('2d');
    const grd = fx.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, 'rgba(70,70,78,0.9)'); grd.addColorStop(0.55, 'rgba(34,34,40,0.6)'); grd.addColorStop(1, 'rgba(10,10,12,0)');
    fx.fillStyle = grd; fx.fillRect(0, 0, 256, 256);
    const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshBasicMaterial({ map: ftex, transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    const shadowFloor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.ShadowMaterial({ opacity: 0.45 }));
    shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.position.y = 0.001; shadowFloor.receiveShadow = true;
    this.scene.add(shadowFloor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.07, 64), new THREE.MeshBasicMaterial({ color: 0xe5141b, transparent: true, opacity: 0.35 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002;
    this.scene.add(ring);

    this.view = { az: 38, el: 9, dist: 4.4, ty: 0.95 };
    this.viewTarget = { ...this.view };
    this.orbit = 0; // user drag offset
    this.running = false;
    this.onFrame = null;
    this._last = 0;
    this._ro = new ResizeObserver(() => this.resize());
  }

  async init(base) {
    if (this.boxer) return this.boxer;
    const model = await loadBoxerModel(base);
    this.boxer = new Boxer(model);
    this.scene.add(this.boxer.group);
    return this.boxer;
  }

  mount(el) {
    if (this.canvas.parentElement !== el) el.appendChild(this.canvas);
    this._ro.disconnect();
    this._ro.observe(el);
    this.el = el;
    this.resize();
    this.start();
  }

  unmount() { this.stop(); this._ro.disconnect(); this.canvas.remove(); this.el = null; }

  resize() {
    if (!this.el) return;
    const w = Math.max(1, this.el.clientWidth); const h = Math.max(1, this.el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.camera.aspect = w / h;
    // keep the whole figure in frame on tall/narrow containers
    this.camera.fov = w / h < 0.8 ? 34 : 28;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  }

  setView(v, instant = false) {
    this.viewTarget = { ...this.viewTarget, ...v };
    if (instant) this.view = { ...this.viewTarget };
  }

  _updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 4);
    for (const key of Object.keys(this.view)) this.view[key] += (this.viewTarget[key] - this.view[key]) * k;
    const az = (this.view.az + this.orbit) * D2R; const el = this.view.el * D2R; const d = this.view.dist;
    this.camera.position.set(Math.sin(az) * Math.cos(el) * d, this.view.ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    this.camera.lookAt(0, this.view.ty, 0);
  }

  renderOnce() { this._updateCamera(1); this.renderer.render(this.scene, this.camera); }

  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this._last) / 1000);
      this._last = now;
      this.onFrame?.(dt, now);
      this._updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() { this.running = false; cancelAnimationFrame(this._raf); }
}

export { THREE };
