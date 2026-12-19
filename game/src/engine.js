// INKBOUND 3D — hand-written WebGL engine (no library, works offline).
// Real 3D: perspective camera, depth buffer, lambert light, fog,
// transparent volumetric vision cones clipped by the same cover that
// blocks detection. Units are metres; +z runs down the aquarium.
'use strict';
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl', { antialias: true });
if (!gl) document.body.innerHTML = '<p style="padding:40px">WebGL is needed to play INKBOUND 3D.</p>';

const VS = `
attribute vec3 aPos; attribute vec3 aNorm;
uniform mat4 uVP; uniform mat4 uModel;
varying vec3 vNorm; varying vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNorm = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
  gl_Position = uVP * w;
}`;
const FS = `
precision mediump float;
uniform vec3 uColor; uniform float uAlpha; uniform float uEmissive;
uniform float uChecker; uniform float uTime; uniform vec3 uCam;
varying vec3 vNorm; varying vec3 vWorld;
void main(){
  vec3 base = uColor;
  if (uChecker > 0.5) {
    float tile = mod(floor(vWorld.x * 0.5) + floor(vWorld.z * 0.5), 2.0);
    base *= 0.82 + tile * 0.30;
    float caustic = sin(vWorld.x * 2.1 + uTime * 1.4) * sin(vWorld.z * 1.7 - uTime * 1.1);
    base += vec3(0.02, 0.10, 0.12) * smoothstep(0.55, 1.0, caustic);
  }
  vec3 n = normalize(vNorm);
  vec3 lightDir = normalize(vec3(-0.45, 0.85, -0.35));
  float diff = max(dot(n, lightDir), 0.0);
  vec3 lit = base * (0.58 + 0.72 * diff);
  lit += base * uEmissive;
  float dist = length(uCam - vWorld);
  float fog = smoothstep(26.0, 62.0, dist);
  lit = mix(lit, vec3(0.016, 0.075, 0.11), fog * 0.85);
  gl_FragColor = vec4(lit, uAlpha);
}`;
function shader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog); gl.useProgram(prog);
const A = { pos: gl.getAttribLocation(prog, 'aPos'), norm: gl.getAttribLocation(prog, 'aNorm') };
const U = {};
for (const n of ['uVP','uModel','uColor','uAlpha','uEmissive','uChecker','uTime','uCam'])
  U[n] = gl.getUniformLocation(prog, n);
gl.enableVertexAttribArray(A.pos); gl.enableVertexAttribArray(A.norm);
gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

// ---- tiny mat4 (column-major, like WebGL expects) ----
const M = {
  ident: () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
  mul(a, b) {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k];
    return o;
  },
  persp(fovDeg, aspect, near, far) {
    const f = 1 / Math.tan(fovDeg * Math.PI / 360), nf = 1 / (near - far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0];
  },
  lookAt(eye, at, up) {
    let z = norm3(sub3(eye, at)), x = norm3(cross3(up, z)), y = cross3(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
      -dot3(x,eye), -dot3(y,eye), -dot3(z,eye), 1];
  },
  compose(x, y, z, rx, ry, rz, sx, sy, sz) {
    const cx=Math.cos(rx), sxn=Math.sin(rx), cy=Math.cos(ry), syn=Math.sin(ry),
          cz=Math.cos(rz), szn=Math.sin(rz);
    const Rx=[1,0,0,0, 0,cx,sxn,0, 0,-sxn,cx,0, 0,0,0,1];
    const Ry=[cy,0,-syn,0, 0,1,0,0, syn,0,cy,0, 0,0,0,1];
    const Rz=[cz,szn,0,0, -szn,cz,0,0, 0,0,1,0, 0,0,0,1];
    const S=[sx,0,0,0, 0,sy,0,0, 0,0,sz,0, 0,0,0,1];
    const T=[1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
    return M.mul(T, M.mul(Ry, M.mul(Rx, M.mul(Rz, S))));
  },
};
const sub3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm3=a=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function hex(h){const n=parseInt(h.slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}

// ---- geometry builders: positions + normals, unit sized ----
function makeGeo(pos, norm) {
  const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
  return { pb, nb, count: pos.length / 3 };
}
function quadGeo() { // unit box centred on origin
  const faces = [
    [[0,0,1],[ -0.5,-0.5,0.5, 0.5,-0.5,0.5, 0.5,0.5,0.5, -0.5,0.5,0.5]],
    [[0,0,-1],[0.5,-0.5,-0.5, -0.5,-0.5,-0.5, -0.5,0.5,-0.5, 0.5,0.5,-0.5]],
    [[1,0,0],[0.5,-0.5,0.5, 0.5,-0.5,-0.5, 0.5,0.5,-0.5, 0.5,0.5,0.5]],
    [[-1,0,0],[-0.5,-0.5,-0.5, -0.5,-0.5,0.5, -0.5,0.5,0.5, -0.5,0.5,-0.5]],
    [[0,1,0],[-0.5,0.5,0.5, 0.5,0.5,0.5, 0.5,0.5,-0.5, -0.5,0.5,-0.5]],
    [[0,-1,0],[-0.5,-0.5,-0.5, 0.5,-0.5,-0.5, 0.5,-0.5,0.5, -0.5,-0.5,0.5]],
  ];
  const pos=[], norm=[];
  for (const [n, v] of faces) for (const i of [0,1,2, 0,2,3]) {
    pos.push(v[i*3], v[i*3+1], v[i*3+2]); norm.push(...n);
  }
  return makeGeo(pos, norm);
}
function sphereGeo(seg=18, rings=13) {
  const pos=[], norm=[];
  const pt=(th,ph)=>[Math.sin(ph)*Math.cos(th)*0.5, Math.cos(ph)*0.5, Math.sin(ph)*Math.sin(th)*0.5];
  for (let i=0;i<seg;i++) for (let j=0;j<rings;j++) {
    const t0=i/seg*Math.PI*2, t1=(i+1)/seg*Math.PI*2, p0=j/rings*Math.PI, p1=(j+1)/rings*Math.PI;
    const a=pt(t0,p0), b=pt(t1,p0), c=pt(t1,p1), d=pt(t0,p1);
    for (const v of [a,b,c, a,c,d]) { pos.push(...v); const n=norm3(v); norm.push(...n); }
  }
  return makeGeo(pos, norm);
}
function cylinderGeo(seg=16, taper=1) { // axis Y, height 1, radius 0.5, top radius 0.5*taper
  const pos=[], norm=[];
  for (let i=0;i<seg;i++) {
    const t0=i/seg*Math.PI*2, t1=(i+1)/seg*Math.PI*2;
    const a=[Math.cos(t0)*0.5,-0.5,Math.sin(t0)*0.5], b=[Math.cos(t1)*0.5,-0.5,Math.sin(t1)*0.5];
    const c=[Math.cos(t1)*0.5*taper,0.5,Math.sin(t1)*0.5*taper], d=[Math.cos(t0)*0.5*taper,0.5,Math.sin(t0)*0.5*taper];
    const n0=[Math.cos(t0),0,Math.sin(t0)], n1=[Math.cos(t1),0,Math.sin(t1)];
    const quad=[[a,n0],[b,n1],[c,n1],[a,n0],[c,n1],[d,n0]];
    for (const [v,n] of quad) { pos.push(...v); norm.push(...n); }
    // caps
    for (const v of [[0,0.5,0],d,c]) { pos.push(...v); norm.push(0,1,0); }
    for (const v of [[0,-0.5,0],b,a]) { pos.push(...v); norm.push(0,-1,0); }
  }
  return makeGeo(pos, norm);
}
function discGeo(seg=24) { // flat circle in XZ, radius 0.5, normal up
  const pos=[], norm=[];
  for (let i=0;i<seg;i++) {
    const t0=i/seg*Math.PI*2, t1=(i+1)/seg*Math.PI*2;
    for (const v of [[0,0,0],[Math.cos(t1)*0.5,0,Math.sin(t1)*0.5],[Math.cos(t0)*0.5,0,Math.sin(t0)*0.5]]) {
      pos.push(...v); norm.push(0,1,0);
    }
  }
  return makeGeo(pos, norm);
}
const GEO = {
  box: quadGeo(), sphere: sphereGeo(), cyl: cylinderGeo(16, 1),
  cone: cylinderGeo(16, 0.02), taper: cylinderGeo(12, 0.35), disc: discGeo(),
};
const dynPos = gl.createBuffer(), dynNorm = gl.createBuffer();

let VP = M.ident(), camPos = [0, 11, -9], frameTime = 0;
function beginFrame(vp, cam, t) {
  VP = vp; camPos = cam; frameTime = t;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0.016, 0.075, 0.11, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(U.uVP, false, VP);
  gl.uniform3fv(U.uCam, camPos);
  gl.uniform1f(U.uTime, t);
}
// draw(geo, x,y,z, rx,ry,rz, sx,sy,sz, colorHex, alpha, emissive, checker)
function draw(geo, x,y,z, rx,ry,rz, sx,sy,sz, color, alpha=1, emissive=0, checker=0) {
  gl.bindBuffer(gl.ARRAY_BUFFER, geo.pb);
  gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, geo.nb);
  gl.vertexAttribPointer(A.norm, 3, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix4fv(U.uModel, false, M.compose(x,y,z,rx,ry,rz,sx,sy,sz));
  gl.uniform3fv(U.uColor, hex(color));
  gl.uniform1f(U.uAlpha, alpha); gl.uniform1f(U.uEmissive, emissive);
  gl.uniform1f(U.uChecker, checker);
  if (alpha < 1) gl.depthMask(false);
  gl.drawArrays(gl.TRIANGLES, 0, geo.count);
  if (alpha < 1) gl.depthMask(true);
}
const box=(x,y,z,sx,sy,sz,c,a=1,e=0,ry=0)=>draw(GEO.box,x,y,z,0,ry,0,sx,sy,sz,c,a,e);
const ball=(x,y,z,sx,sy,sz,c,a=1,e=0,ry=0)=>draw(GEO.sphere,x,y,z,0,ry,0,sx,sy,sz,c,a,e);
const cyl=(x,y,z,sx,sy,sz,c,a=1,e=0,rx=0,rz=0)=>draw(GEO.cyl,x,y,z,rx,0,rz,sx,sy,sz,c,a,e);
const shadowDisc=(x,z,r,a=0.34)=>draw(GEO.disc,x,0.03,z,0,0,0,r*2,1,r*2,'#000000',a,0);

// Volumetric vision cone: apex at the eye, arc of floor points ahead.
// Each arc ray is shortened where cover blocks it, so the beam the
// player sees is exactly the beam the detection believes in.
function visionCone(eye, angle, range, halfAngle, color, alpha, blockers) {
  const SEG = 26, pos = [], norm = [];
  const arc = [];
  for (let i = 0; i <= SEG; i++) {
    const a = angle - halfAngle + (2 * halfAngle * i) / SEG;
    const dx = Math.sin(a), dz = Math.cos(a);
    let len = range;
    for (const b of blockers) {
      const hit = rayBox(eye[0], eye[2], dx, dz, b);
      if (hit !== null && hit < len) len = Math.max(hit, 0.4);
    }
    arc.push([eye[0] + dx * len, 0.06, eye[2] + dz * len]);
  }
  for (let i = 0; i < SEG; i++) {
    // side surface apex -> arc, and a brighter floor fan
    for (const v of [eye, arc[i+1], arc[i]]) { pos.push(...v); norm.push(0,1,0); }
    const f0=[eye[0],0.05,eye[2]];
    for (const v of [f0, arc[i], arc[i+1]]) { pos.push(...v); norm.push(0,1,0); }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, dynPos);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, dynNorm);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(A.norm, 3, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix4fv(U.uModel, false, M.ident());
  gl.uniform3fv(U.uColor, hex(color));
  gl.uniform1f(U.uAlpha, alpha); gl.uniform1f(U.uEmissive, 0.85);
  gl.uniform1f(U.uChecker, 0);
  gl.depthMask(false); gl.disable(gl.CULL_FACE);
  gl.drawArrays(gl.TRIANGLES, 0, pos.length / 3);
  gl.depthMask(true);
}
// Ray vs AABB in XZ. Returns entry distance or null.
function rayBox(ox, oz, dx, dz, b) {
  let tmin = 0, tmax = Infinity;
  for (const [o, d, lo, hi] of [[ox,dx,b.x-b.hw,b.x+b.hw],[oz,dz,b.z-b.hd,b.z+b.hd]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; }
    else {
      let t1 = (lo-o)/d, t2 = (hi-o)/d;
      if (t1 > t2) [t1,t2] = [t2,t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin > 0.05 ? tmin : null;
}
function losBlocked(x0, z0, x1, z1, blockers) {
  const dx = x1-x0, dz = z1-z0, dist = Math.hypot(dx, dz);
  if (dist < 0.01) return false;
  for (const b of blockers) {
    const hit = rayBox(x0, z0, dx/dist, dz/dist, b);
    if (hit !== null && hit < dist - 0.25) return true;
  }
  return false;
}
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize); resize();
