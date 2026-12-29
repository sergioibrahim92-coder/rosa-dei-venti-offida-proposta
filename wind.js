// I panni al vento: simulazione di tessuto (Verlet) e disegno WebGL, tutto in un worker.
// Le misure sono in pixel CSS. Se qualcosa manca, la pagina tiene le immagini ferme.
let gl, prog, U, W = 0, H = 0, dpr = 1, cloths = [], wind = { x: 0, z: 0 }, pick = 0, visible = true, calm = false, raf = 0, last = 0, clock = 0, shadow = [0, 0];
const VS = `attribute vec3 p;attribute vec3 n;attribute vec2 t;uniform vec2 size;uniform vec3 off;uniform float flat_;varying vec3 N;varying vec2 T;
void main(){vec3 q=p+off;if(flat_>.5)q.z=0.;float k=1500./(1500.-q.z);vec2 c=(q.xy-size*.5)*k;gl_Position=vec4(c.x/size.x*2.,-c.y/size.y*2.,flat_>.5?.9:-q.z/2000.,1.);N=n;T=t;}`;
const FS = `precision highp float;varying vec3 N;varying vec2 T;uniform sampler2D tex;uniform float flat_;uniform vec4 tint;
void main(){vec4 c=texture2D(tex,T);if(c.a<.5)discard;if(flat_>.5){gl_FragColor=tint;return;}
vec3 n=normalize(N);float back=step(n.z,0.);n*=sign(n.z+.0001);float d=dot(n,normalize(vec3(-.55,-.35,.76)));
float s=mix(.42,1.09,smoothstep(.1,.86,d));vec3 k=mix(c.rgb,mix(c.rgb,vec3(.98,.97,.93),.55),back);gl_FragColor=vec4(k*mix(vec3(.62,.5,.78),vec3(1.),clamp(s,0.,1.))*max(s,1.),1.);}`;

function start(canvas) {
  gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error('webgl');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  ['p', 'n', 't'].forEach((a, i) => gl.bindAttribLocation(prog, i, a)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
  U = Object.fromEntries(['size', 'off', 'flat_', 'tint'].map(u => [u, gl.getUniformLocation(prog, u)]));
  gl.enable(gl.DEPTH_TEST); [0, 1, 2].forEach(i => gl.enableVertexAttribArray(i));
}

async function make(c) {
  const nx = 18, ny = Math.min(30, Math.round(nx * c.h / c.w)), N = (nx + 1) * (ny + 1);
  const o = { ...c, nx, ny, N, p: new Float32Array(N * 3), q: new Float32Array(N * 3), n: new Float32Array(N * 3), seed: c.x * .013 + 2 };
  const uv = new Float32Array(N * 2), ix = [], L = [], add = (a, b, k) => L.push(a, b, k);
  const id = (i, j) => j * (nx + 1) + i;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = id(i, j); uv[a * 2] = i / nx; uv[a * 2 + 1] = j / ny;
    if (i < nx) add(a, a + 1, 1); if (j < ny) add(a, a + nx + 1, 1);
    if (i < nx && j < ny) { add(a, a + nx + 2, .35); add(a + 1, a + nx + 1, .35); ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    if (i < nx - 1) add(a, a + 2, .12); if (j < ny - 1) add(a, a + 2 * nx + 2, .12); }
  o.L = Uint16Array.from(L.filter((_, i) => i % 3 < 2)); o.K = Float32Array.from(L.filter((_, i) => i % 3 === 2)); o.R = new Float32Array(o.K.length); o.pins = c.pegs.map(f => Math.round(f * nx));
  o.count = ix.length;
  const buf = (t, d, u) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
  o.bp = buf(gl.ARRAY_BUFFER, o.p, gl.DYNAMIC_DRAW); o.bn = buf(gl.ARRAY_BUFFER, o.n, gl.DYNAMIC_DRAW); o.bt = buf(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); o.bi = buf(gl.ELEMENT_ARRAY_BUFFER, Uint16Array.from(ix), gl.STATIC_DRAW);
  const r = await fetch(c.url), im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none' });
  o.tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.tx); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  lay(o, c); return o;
}
// stende il panno piatto nel riquadro e ricalcola le lunghezze a riposo
function lay(o, c) {
  Object.assign(o, { x: c.x, y: c.y, w: c.w, h: c.h, dy: c.dy });
  for (let j = 0, k = 0; j <= o.ny; j++) for (let i = 0; i <= o.nx; i++, k += 3) { o.p[k] = o.q[k] = c.x + c.w * i / o.nx; o.p[k + 1] = o.q[k + 1] = c.y + c.h * j / o.ny; o.p[k + 2] = o.q[k + 2] = 0; }
  for (let i = 0; i < o.K.length; i++) { const a = o.L[i * 2] * 3, b = o.L[i * 2 + 1] * 3; o.R[i] = Math.hypot(o.p[a] - o.p[b], o.p[a + 1] - o.p[b + 1]); }
  normals(o);
}
function normals(o) {
  const { nx, ny, p, n } = o, r = nx + 1;
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 3) {
    const a = (j * r + Math.min(i + 1, nx)) * 3, b = (j * r + Math.max(i - 1, 0)) * 3, c = (Math.min(j + 1, ny) * r + i) * 3, d = (Math.max(j - 1, 0) * r + i) * 3;
    const ux = p[a] - p[b], uy = p[a + 1] - p[b + 1], uz = p[a + 2] - p[b + 2], vx = p[c] - p[d], vy = p[c + 1] - p[d + 1], vz = p[c + 2] - p[d + 2];
    const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx, l = Math.hypot(X, Y, Z) || 1; n[k] = X / l; n[k + 1] = Y / l; n[k + 2] = Z / l;
  }
}
const DT = 1 / 60;
function step(o, on) {
  const { p, q, n, L, R, K, N, nx } = o, g = 1500 * DT * DT, s = o.h / 400;
  const base = calm ? 0 : 330 + (on ? 260 : 0), t = clock;
  for (let i = 0, k = 0; i < N; i++, k += 3) {
    const x = p[k], y = p[k + 1], z = p[k + 2];
    // raffiche che attraversano la scena da sinistra a destra
    const gust = Math.sin(t * 1.7 - x * .0075 + o.seed) * .6 + Math.sin(t * 3.1 - x * .016 + y * .008) * .4 + Math.sin(t * .53 + o.seed) * .45;
    const fx = wind.x, fz = base * (gust + .25) + wind.z * (.7 + gust * .5), d = n[k] * fx + n[k + 2] * fz;
    const vx = (x - q[k]) * .978, vy = (y - q[k + 1]) * .978, vz = (z - q[k + 2]) * .972;
    q[k] = x; q[k + 1] = y; q[k + 2] = z;
    p[k] = x + vx + (n[k] * d * .55 + fx * .45) * DT * DT * s; p[k + 1] = y + vy + g * s + n[k + 1] * d * DT * DT * s; p[k + 2] = z + vz + n[k + 2] * d * DT * DT * s;
  }
  for (let it = 0; it < 7; it++) {
    for (let i = 0; i < K.length; i++) { const a = L[i * 2] * 3, b = L[i * 2 + 1] * 3, X = p[b] - p[a], Y = p[b + 1] - p[a + 1], Z = p[b + 2] - p[a + 2], l = Math.sqrt(X * X + Y * Y + Z * Z) || 1, m = (l - R[i]) / l * .5 * K[i];
      p[a] += X * m; p[a + 1] += Y * m; p[a + 2] += Z * m; p[b] -= X * m; p[b + 1] -= Y * m; p[b + 2] -= Z * m; }
    for (let m = 0; m < o.pins.length; m++) { const i = o.pins[m], k = i * 3, u = i / nx; p[k] = o.x + o.w * (.5 + (u - .5) * .965); p[k + 1] = o.y + o.dy[m]; p[k + 2] = 0; }
  }
  normals(o);
}
function draw() {
  gl.viewport(0, 0, W * dpr, H * dpr); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform2f(U.size, W, H);
  for (const pass of [1, 0]) { gl.uniform1f(U.flat_, pass); gl.depthFunc(pass ? gl.LESS : gl.LEQUAL);
    for (const o of cloths) {
      gl.uniform3f(U.off, pass ? shadow[0] : 0, pass ? shadow[1] : 0, 0); gl.uniform4f(U.tint, .17 * .2, .07 * .2, .2 * .2, .2);
      gl.bindTexture(gl.TEXTURE_2D, o.tx);
      const at = (i, b, s, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (d) gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 0, 0); };
      at(0, o.bp, 3, pass && o.p); at(1, o.bn, 3, pass && o.n); at(2, o.bt, 2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.bi); gl.drawElements(gl.TRIANGLES, o.count, gl.UNSIGNED_SHORT, 0);
    } }
}
let acc = 0;
function frame(now) {
  raf = 0; if (!visible) return;
  acc = Math.min(acc + (now - last) / 1000, .05); last = now;
  let moved = false;
  while (acc >= DT) { clock += DT; acc -= DT; wind.x *= .955; wind.z *= .955; cloths.forEach((o, i) => step(o, i === pick)); moved = true; }
  if (moved) draw();
  raf = requestAnimationFrame(frame);
}
const run = () => { if (!raf && visible && !calm && cloths.length) { last = performance.now(); raf = requestAnimationFrame(frame); } };
const settle = () => { for (let i = 0; i < 150; i++) { wind.z = 260; clock += DT; cloths.forEach(o => step(o, false)); } draw(); };

onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'init') {
      start(m.canvas); ({ W, H, dpr, calm, shadow } = m); m.canvas.width = W * dpr; m.canvas.height = H * dpr; self.cv = m.canvas;
      cloths = await Promise.all(m.cloths.map(make));
      if (calm) settle(); else { wind.x = 1500; wind.z = 700; draw(); }
      postMessage('ready'); run();
    } else if (m.t === 'size') { ({ W, H, dpr, shadow } = m); self.cv.width = W * dpr; self.cv.height = H * dpr; cloths.forEach((o, i) => lay(o, m.cloths[i])); if (calm) settle(); else draw(); }
    else if (m.t === 'wind') { const c = (v, l) => Math.max(-l, Math.min(l, v)); wind.x = c(wind.x + m.x, 2600); wind.z = c(wind.z + m.z, 1900); }
    else if (m.t === 'pick') { pick = m.i; if (!calm) { wind.x += 900; wind.z += 500; } }
    else if (m.t === 'show') { visible = m.on; run(); }
  } catch (e) { postMessage('fail:' + e.message); }
};
