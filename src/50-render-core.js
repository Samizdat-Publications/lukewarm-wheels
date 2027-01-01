// 50-render-core.js - renderer, scene, light, environment and the lens.
// Golden hour in a living room: one low warm sun comes through a mullioned window and lands on
// the floor as pane-shaped patches, everything else sits in soft cool shade. Gloss reflects a
// purpose-built room (a big warm window, a cool strip, a dim lamp), and the picture goes through
// a small pass chain of our own: scene -> contact occlusion -> depth of field -> halation -> grade.
(function (HW) {
  const QUALITY = {
    high:   { pr: 2,   shadow: 4096, ao: 14, dof: 32, bloom: true,  samples: 4 },
    medium: { pr: 1.5, shadow: 2048, ao: 8,  dof: 16, bloom: true,  samples: 4 },
    low:    { pr: 1,   shadow: 1024, ao: 0,  dof: 0,  bloom: false, samples: 0 },
  };
  const SUN = [-95, 150, 70];
  // Our key's shadow radius. It doubles as the mark that tells the shader which shadow light is
  // the sun: the showroom has its own key (radius 5) and must not get a window pattern on it.
  const SUN_RADIUS = 3.5;
  // On low the map is four times as coarse and no later pass smooths the speckle a turning sample
  // pattern leaves, so the edge is kept tight and sampled the same way at every pixel.
  const SUN_RADIUS_LOW = 2.4;

  // The window is a function in the light shader, not a mesh: each lit point is slid down the sun
  // direction to the floor and tested against the window's outline. That gives penumbrae of any
  // width, costs no shadow-map resolution, and works outside the shadow box (a real gobo would
  // leave the far floor fully lit). gobo = pattern centre x, z on the floor, scale, strength.
  const GOBO = new Float32Array([0, 0, 1, 1]);
  const GOBO_GLSL = `
uniform vec4 hwGobo;
float hwBand(float x, float lo, float hi, float s){ return smoothstep(lo - s, lo + s, x) * (1.0 - smoothstep(hi - s, hi + s, x)); }
float hwWindow(vec3 vp){
  if (hwGobo.w <= 0.0) return 1.0;
  vec3 p = (vec4(vp, 0.0) * viewMatrix).xyz + cameraPosition;
  vec2 q = (p.xz + vec2(${(-SUN[0] / SUN[1]).toFixed(4)}, ${(-SUN[2] / SUN[1]).toFixed(4)}) * p.y - hwGobo.xy) / hwGobo.z;
  float t = q.x;                          // up the window
  float s = q.y + q.x * ${(SUN[2] / -SUN[0]).toFixed(4)};   // along the wall
  s = mod(s + 80.0, 160.0) - 80.0;      // the wall has a row of windows
  float soft = 0.8 + 0.010 * max(0.0, t + 60.0);
  float lit = hwBand(s, -57.0, 57.0, soft) * hwBand(t, -56.0, 62.0, soft);
  // two mullions across, one heavy meeting rail and a light bar: a sash window
  float bars = hwBand(abs(s), 17.2, 20.8, soft * 0.8) * 0.94;
  bars = max(bars, hwBand(t, 21.0, 24.6, soft * 0.8) * 0.94);
  bars = max(bars, hwBand(t, -19.4, -14.6, soft * 0.8) * 0.94);
  return mix(1.0, lit * (1.0 - bars), hwGobo.w);
}
`;

  function patchLights(T) {
    const C = T.ShaderChunk;
    if (C.shadowmap_pars_fragment.includes('hwGobo')) return;
    C.shadowmap_pars_fragment = C.shadowmap_pars_fragment + '\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0' + GOBO_GLSL + '#endif\n';
    // three's five turning taps leave a weave in our wide penumbra: thirteen held still do not. Low keeps five.
    const five = /float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;\s*shadow = \(([\s\S]*?)\) \* 0\.2;/;
    C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(five, (all, taps) => `if ( shadowRadius < 3.0 ) { float phi = 0.6; shadow = (${taps}) * 0.2; }
				else {
					shadow = 0.0;
					for ( int i = 0; i < 13; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 13, 0.6 ) * radius, shadowCoord.z ) );
					shadow /= 13.0;
				}`);
    C.lights_fragment_begin = C.lights_fragment_begin.replace(
      /(vDirectionalShadowCoord\[ i \] \) : 1\.0;)/,
      '$1\n\t\tif ( directionalLightShadow.shadowRadius < 4.0 ) directLight.color *= hwWindow( geometryPosition );');
    // a typed array is passed by reference when three clones a material's uniforms, so every
    // material shares this one
    for (const n of ['standard', 'physical', 'phong', 'lambert', 'toon']) if (T.ShaderLib[n]) T.ShaderLib[n].uniforms.hwGobo = { value: GOBO };
  }

  // The room as gloss sees it, painted by direction onto the inside of a sphere.
  function envScene(T) {
    const sc = new T.Scene();
    sc.add(new T.Mesh(new T.SphereGeometry(10, 64, 48), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
varying vec3 d;
float box(vec2 p, vec2 h, float s){ vec2 a = smoothstep(h + s, h - s, abs(p)); return a.x * a.y; }
void main(){
  vec3 n = normalize(d);
  // walls: cool shade, a little lighter low down; dark ceiling; warm floor bounce
  vec3 c = mix(vec3(0.30, 0.33, 0.40), vec3(0.13, 0.135, 0.16), smoothstep(0.0, 0.75, n.y));
  c = mix(c, vec3(0.34, 0.205, 0.115), smoothstep(0.02, -0.35, n.y));
  // the window, on the sun side, with its mullions
  vec3 f = normalize(vec3(${SUN[0].toFixed(1)}, 62.0, ${SUN[2].toFixed(1)}));
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
  float k = dot(n, f);
  if (k > 0.05) {
    vec2 p = vec2(dot(n, r), dot(n, u)) / k;
    float w = box(p, vec2(0.62, 0.72), 0.03);
    w *= 1.0 - 0.8 * max(smoothstep(0.035, 0.015, abs(abs(p.x) - 0.21)), smoothstep(0.035, 0.015, abs(p.y - 0.1)));
    c += w * mix(vec3(9.5, 6.4, 3.9), vec3(8.0, 7.2, 6.4), smoothstep(-0.4, 0.7, p.y));
    c += vec3(0.30, 0.19, 0.10) * box(p, vec2(1.0, 1.1), 0.5);
  }
  // a long cool strip opposite: the doorway to a brighter hall, the edge light on every car
  float a = dot(normalize(n.xz), normalize(vec2(110.0, -120.0)));
  c += vec3(1.9, 2.5, 3.4) * smoothstep(0.55, 0.7, a) * smoothstep(0.10, 0.16, n.y) * smoothstep(0.40, 0.33, n.y);
  // the ceiling lamp, dim and warm
  c += vec3(3.2, 2.0, 1.0) * smoothstep(0.975, 0.99, dot(n, normalize(vec3(0.25, 1.0, -0.2))));
  gl_FragColor = vec4(c, 1.0);
}` })));
    return sc;
  }

  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const ZGLSL = 'uniform vec2 zr; float viewZ(float d){ return zr.x * zr.y / (zr.y - d * (zr.y - zr.x)); }\n';
  // lens = focus distance, blur radius at infinity, sharp band (share of the distance)
  const COC = 'uniform vec3 lens; float coc(float z){ float k = (z - lens.x) / z; k = sign(k) * max(0.0, abs(k) - lens.z); return clamp(k < 0.0 ? k * 0.65 : k, -0.8, 1.0) * lens.y; }\n';

  // contact shade and bounced colour, half size: scalable ambient obscurance with a small world
  // radius. Whatever stands close to a point both hides the room's light from it and hands on its
  // own, so orange track glows onto the wool under it and a red hub warms the lane beside it.
  // rgb = what to multiply the picture by, a = view z
  const AO_FS = ZGLSL + `
uniform sampler2D tDepth, tColor; uniform vec2 px; uniform vec2 tanF, slid; uniform float aoAmount, bounce; varying vec2 vUv;
vec3 at(vec2 uv){ float z = viewZ(texture2D(tDepth, uv).x); return vec3((uv * 2.0 - 1.0 + slid) * tanF * z, -z); }      // slid: a picture shifted off the lens's axis (the showroom's is)
void main(){
  vec3 P = at(vUv); float z = -P.z;
  if (z > 900.0) { gl_FragColor = vec4(1.0, 1.0, 1.0, z); return; }
  // the shorter of the two differences on each axis, so silhouettes do not bend the normal
  vec3 a = at(vUv + vec2(px.x, 0.0)) - P, b = P - at(vUv - vec2(px.x, 0.0));
  vec3 c = at(vUv + vec2(0.0, px.y)) - P, e = P - at(vUv - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
  float R = max(4.2, z * 0.028), R2 = R * R;
  float spin = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832;
  vec2 ext = R / (tanF * z) * 0.5;
  float sum = 0.0, touch = 0.0; vec3 lit = vec3(0.0);
  for (int i = 0; i < TAPS; i++) {
    float f = (float(i) + 0.5) / float(TAPS), an = spin + float(i) * 2.39996;
    vec2 uv = vUv + vec2(cos(an), sin(an)) * ext * f * sqrt(f);      // closer together near the middle
    vec3 v = at(uv) - P;
    float vv = dot(v, v), vn = dot(v, n) - 0.02 - 0.0012 * z;
    float w = max(0.0, 1.0 - vv / R2);
    float k = w * w * max(0.0, vn) / sqrt(vv + 0.01);
    sum += k;
    // and the dark line where two things actually touch: a tyre on a table, a box on a floor
    float t = max(0.0, 1.0 - vv / (R2 * 0.055)); touch += t * max(0.0, vn) / sqrt(vv + 0.01);
    lit += min(texture2D(tColor, uv).rgb, vec3(1.6)) * k;
  }
  float open = clamp(1.0 - 2.35 * sum / float(TAPS), 0.0, 1.0) * clamp(1.0 - 1.5 * touch / float(TAPS), 0.25, 1.0);
  vec3 own = texture2D(tColor, vUv).rgb;
  // sunlit and strongly coloured plastic keeps most of its light: occlusion belongs to the shade
  float mx = max(own.r, max(own.g, own.b)), mn = min(own.r, min(own.g, own.b));
  float keep = clamp(0.45 * smoothstep(0.25, 1.0, mx) + 0.25 * (mx - mn) / (mx + 0.02), 0.0, 0.6);
  vec3 m = pow(vec3(mix(1.0, open, aoAmount * (1.0 - keep))), vec3(0.92, 1.0, 1.06));
  // the shade is lit by the room at about 0.3: light handed on by neighbours is measured against it
  // (black rubber stays black: a full share of orange turned the tyres to leather)
  m += lit * (bounce / float(TAPS)) * (1.0 - smoothstep(0.15, 0.8, mx)) * mix(0.3, 1.0, smoothstep(0.01, 0.07, mx));
  gl_FragColor = vec4(m, z);
}`;

  // colour with the shade and bounce laid in, signed circle of confusion (share of picture height) in alpha
  const PRE_FS = ZGLSL + COC + `
uniform sampler2D tColor, tDepth, tAO; uniform vec2 px; varying vec2 vUv;
void main(){
  vec3 c = min(texture2D(tColor, vUv).rgb, vec3(8.0));
  float z = viewZ(texture2D(tDepth, vUv).x);
  vec3 s = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 16; i++) {
    vec2 o = vec2(float(i - (i / 4) * 4), float(i / 4)) - 1.5;
    vec4 t = texture2D(tAO, vUv + o * px);
    float k = max(0.0, 1.0 - abs(t.a - z) / (0.25 + 0.015 * z)) + 1e-4;
    s += t.rgb * k; w += k;
  }
  c *= s / w;
  gl_FragColor = vec4(c, coc(z));
}`;

  // one golden-angle gather at half size. A tap counts only if its own blur reaches this pixel, so
  // sharp things never smear outward; bright taps weigh more, which turns glints into discs
  const DOF_FS = `
uniform sampler2D tPre; uniform float aspect, maxC, high; varying vec2 vUv;
void main(){
  vec4 c0 = texture2D(tPre, vUv);
  // the disc turns and breathes per pixel; the noise is even over any 3x3 texels, which is just
  // what SOFT_FS averages. Glints are held to 4 so no single tap can print a dot
  float spin = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  // two piles: this pixel's own layer with what is behind it, and any veil hanging in front of both.
  // In one pile a wide veil outweighs the layer it hangs over, and its edge shows as a line
  vec3 sum = min(c0.rgb, vec3(4.0)), veil = vec3(0.0); float w = 1.0, wv = 1e-4, near = 0.0, own = abs(c0.a);
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + spin) / float(TAPS)) * maxC, an = float(i) * 2.39996 + spin * 6.2832;
    vec4 t = texture2D(tPre, vUv + vec2(cos(an) / aspect, sin(an)) * r);
    t.rgb = min(t.rgb, vec3(4.0));
    // something behind this pixel may not blur wider than this pixel does; but a pixel blurred in
    // front of the focus is a veil, and what is behind it shows through over the whole of its disc
    float reach = t.a > c0.a ? (c0.a < 0.0 ? own : min(abs(t.a), own * 1.5)) : abs(t.a);
    float k = smoothstep(r - maxC * 0.12, r + maxC * 0.04, reach);
    // how much of this pixel the veil covers: each tap spreads its light over its own disc
    // (and a veil a pixel or two wide is hardly one: it comes in with its own size, or the focus
    // would end in a line drawn across the carpet)
    float front = t.a < 0.0 ? smoothstep(0.0006, 0.0018, c0.a - t.a) : 0.0;
    near += front * k * (maxC * maxC) / max(t.a * t.a, 1e-7) * smoothstep(1.0, 6.0, -t.a * high);
    float l = max(t.r, max(t.g, t.b));
    k *= 1.0 + 1.5 * smoothstep(1.0, 4.0, l);
    sum += t.rgb * k * (1.0 - front); w += k * (1.0 - front);
    veil += t.rgb * k * front; wv += k * front;
  }
  near = clamp(near / float(TAPS), 0.0, 1.0);
  gl_FragColor = vec4(mix(sum / w, veil / wv, wv > 0.01 ? near : 0.0), near);
}`;
  // half size, so nine taps here cost less than four at full size did
  const SOFT_FS = `
uniform sampler2D tBlur; varying vec2 vUv;
void main(){
  vec2 p = 1.0 / vec2(textureSize(tBlur, 0)); vec4 s = vec4(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(tBlur, vUv + vec2(float(x), float(y)) * p);
  gl_FragColor = s / 9.0;
}`;
  const MIX_FS = `
uniform sampler2D tPre, tBlur; uniform float high; varying vec2 vUv;
void main(){
  vec4 a = texture2D(tPre, vUv), b = texture2D(tBlur, vUv);
  float k = max(smoothstep(0.7, 3.6, abs(a.a) * high), smoothstep(0.0, 0.3, b.a));      // the veil is laid in already
  gl_FragColor = vec4(mix(a.rgb, b.rgb, k), 1.0);
}`;

  // The print: tone map, split tone, soft vignette, grain. Half Khronos Neutral (true hue) and half
  // a per-channel film shoulder (hot orange leans to yellow, never to pink).
  const GRADE_FS = `
uniform sampler2D tDiffuse; uniform float exposure, amount, grain, time; varying vec2 vUv;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 neutral(vec3 c){
  float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
  float p = max(c.r, max(c.g, c.b)); if (p < 0.64) return c;
  float d = 0.36, q = 1.0 - d * d / (p + d - 0.64); c *= q / p;
  return mix(c, vec3(q), 1.0 - 1.0 / (0.03 * (p - q) + 1.0));   // Neutral's own 0.15 turns sunlit orange coral
}
// Multisampling resolves in linear light, so a sunlit rail against shade still steps. Smooth along
// the edge on compressed values (FXAA's search, early out on flat areas), then expand again. The
// corners are read half a pixel out: a whole pixel out sees only diagonals and prints a glint as an X.
vec3 tm(vec2 uv){ vec3 c = max(texture2D(tDiffuse, uv).rgb, 0.0); return c / (1.0 + max(c.r, max(c.g, c.b))); }
float lu(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 smoothed(){
  vec2 q = 1.0 / vec2(textureSize(tDiffuse, 0)), p = q * 0.5;
  vec3 m = tm(vUv);
  float lm = lu(m), a = lu(tm(vUv + vec2(-p.x, p.y))), b = lu(tm(vUv + p)), c = lu(tm(vUv - p)), e = lu(tm(vUv + vec2(p.x, -p.y)));
  float lo = min(lm, min(min(a, b), min(c, e))), hi = max(lm, max(max(a, b), max(c, e)));
  if (hi - lo < max(0.03, hi * 0.14)) return m;
  // an edge crosses at least two corners. One alone is a glint next door, and stays next door
  vec4 off = abs(vec4(a, b, c, e) - lm); float most = max(max(off.x, off.y), max(off.z, off.w));
  if (off.x + off.y + off.z + off.w < most * 1.3) return m;
  vec2 d = vec2((c + e) - (a + b), (a + c) - (b + e));
  d = clamp(d / (min(abs(d.x), abs(d.y)) + max((a + b + c + e) * 0.03125, 0.0078)), -6.0, 6.0) * q;
  vec3 x = 0.5 * (tm(vUv - d * 0.1667) + tm(vUv + d * 0.1667)), y = 0.5 * x + 0.25 * (tm(vUv - d * 0.5) + tm(vUv + d * 0.5));
  float ly = lu(y);
  return ly < lo || ly > hi ? x : y;
}
void main(){
  vec3 c = smoothed(); c *= exposure / max(1.0 - max(c.r, max(c.g, c.b)), 0.02);
  vec2 d = vUv - 0.5; d.x *= 1.2;
  c *= mix(1.0, 1.0 - amount, smoothstep(0.30, 0.95, length(d)));
  vec3 film = 1.0 - exp(-c * (1.16 + 0.12 * c));
  c = mix(neutral(c), film, 0.5);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = clamp(c, 0.0, 1.0);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  // contrast by luminance, not per channel: a per-channel curve crushes the green out of orange
  c *= mix(1.0, l * (3.0 - 2.0 * l), 0.24);
  c += vec3(-0.010, 0.000, 0.016) * (1.0 - smoothstep(0.0, 0.42, l));
  c *= mix(vec3(1.0), vec3(1.022, 1.004, 0.965), smoothstep(0.45, 0.95, l));
  float g = h(gl_FragCoord.xy + time * 7.31) + h(gl_FragCoord.xy + 61.7 + time * 3.17) - 1.0;
  c += g * (grain * (1.0 - 0.6 * l) + 0.5 / 255.0);
  gl_FragColor = vec4(c, 1.0);
}`;


  const R = (HW.render = {
    quality: 'high',
    init(canvas) {
      const T = window.THREE;
      patchLights(T);
      const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
      renderer.outputColorSpace = T.SRGBColorSpace;
      // used by whatever draws straight to the canvas (the showroom); the game itself goes through GRADE_FS
      renderer.toneMapping = T.NeutralToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      R.renderer = renderer;

      const scene = new T.Scene();
      scene.background = new T.Color(0x1c130d);
      scene.fog = new T.Fog(0x1c130d, 300, 900);
      R.scene = scene;

      const camera = new T.PerspectiveCamera(38, 1, 0.5, 3000);
      camera.position.set(-18, 78, 112);
      R.camera = camera;

      // gloss reflects a photograph of a sunlit loft, its windows on our sun's side; the painted room
      // stands in if the picture is missing
      const pmrem = new T.PMREMGenerator(renderer), photo = HW.scans && HW.scans.room();
      if (photo) scene.environment = pmrem.fromEquirectangular(photo).texture;
      else {
        const es = envScene(T);
        scene.environment = pmrem.fromScene(es, 0.012).texture;
        es.children[0].geometry.dispose(); es.children[0].material.dispose();
      }
      scene.environmentIntensity = photo ? 0.72 : 0.62;
      pmrem.dispose();

      // key: the low sun
      const key = new T.DirectionalLight(0xffdfb2, 9.4);
      key.position.set(SUN[0], SUN[1], SUN[2]);
      key.target.position.set(0, 4, 0);
      key.castShadow = true;
      const sc = key.shadow.camera;
      sc.left = -58; sc.right = 58; sc.top = 58; sc.bottom = -58; sc.near = 60; sc.far = 330;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.03;
      key.shadow.radius = SUN_RADIUS;
      scene.add(key, key.target);
      R.key = key;
      // sky through the window and light off the walls: this is all the shade gets
      const hemi = new T.HemisphereLight(0xb4c8f0, 0x7a5030, 0.5);
      scene.add(hemi);
      // a thin cool edge from behind-right; kept low, a strong one hazes the track floor
      const rim = new T.DirectionalLight(0xbfd6ff, 0.35);
      rim.position.set(110, 70, -140);
      scene.add(rim);
      R.hemi = hemi; R.rim = rim;
      R.gobo = GOBO;

      R.buildComposer();
      R.resize();
      addEventListener('resize', R.resize);
      return R;
    },

    // the pass chain. Named for what it replaced: other files know R.composer and R.finish
    buildComposer() {
      const T = window.THREE, X = window.THREEX, q = QUALITY[R.quality];
      if (R.composer) R.composer.dispose();
      const size = R.renderer.getDrawingBufferSize(new T.Vector2());
      let W = Math.max(2, size.x), H = Math.max(2, size.y);
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene();
      quad.frustumCulled = false; sc.add(quad);
      const targets = [], mats = [];
      const target = (k, opt) => { const t = new T.WebGLRenderTarget(Math.ceil(W / k), Math.ceil(H / k), Object.assign({ type: T.HalfFloatType, depthBuffer: false }, opt)); t.hwK = k; targets.push(t); return t; };
      const mat = (fragmentShader, uniforms, defines) => { const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false }); mats.push(m); return m; };
      const U = (v) => ({ value: v });
      const depthTexture = q.dof ? new T.DepthTexture(W, H, T.UnsignedIntType) : null;
      const rtScene = target(1, { depthBuffer: true, samples: q.samples, depthTexture });
      const zr = U(new T.Vector2()), lens = U(new T.Vector3()), pxHalf = U(new T.Vector2());
      let ao, pre, dof, soft, mix, move, rtAO, rtPre, rtBlur, rtSoft, rtMove, rtOut = rtScene;
      if (q.dof) {
        const near = { minFilter: T.NearestFilter, magFilter: T.NearestFilter };
        rtAO = target(2, near); rtPre = target(1); rtBlur = target(2); rtSoft = target(2); rtOut = target(1);
        ao = mat(AO_FS, { tDepth: U(depthTexture), tColor: U(rtScene.texture), zr, px: pxHalf, tanF: U(new T.Vector2()), slid: U(new T.Vector2()), aoAmount: U(0.85), bounce: U(9) }, { TAPS: q.ao });
        pre = mat(PRE_FS, { tColor: U(rtScene.texture), tDepth: U(depthTexture), tAO: U(rtAO.texture), zr, lens, px: pxHalf });
        dof = mat(DOF_FS, { tPre: U(rtPre.texture), aspect: U(1), maxC: U(0.01), high: U(1) }, { TAPS: q.dof });
        soft = mat(SOFT_FS, { tBlur: U(rtBlur.texture) });
        mix = mat(MIX_FS, { tPre: U(rtPre.texture), tBlur: U(rtSoft.texture), high: U(1) });
        move = mat(HW.shutter.FS, HW.shutter.uniforms(U, rtOut.texture, depthTexture));
      }
      R.bloomPass = null; R.aoPass = ao || null;
      if (q.bloom) {
        const b = (R.bloomPass = new X.UnrealBloomPass(new T.Vector2(W, H), 0.16, 0.5, 2.6));
        // halation: the wider the halo, the redder, as light scattering back through film
        [[1, 1, 1], [1, 0.9, 0.78], [1, 0.74, 0.5], [1, 0.58, 0.32], [1, 0.48, 0.24]].forEach((c, i) => b.bloomTintColors[i].set(c[0], c[1], c[2]));
      }
      R.finish = mat(GRADE_FS, { tDiffuse: U(rtOut.texture), exposure: U(1), amount: U(0.24), grain: U(0.022), time: U(0) });

      const draw = (m, t) => { quad.material = m; R.renderer.setRenderTarget(t); R.renderer.render(sc, cam); };
      let ratio = R.renderer.getPixelRatio();
      R.composer = {
        setPixelRatio(r) { ratio = r; },
        setSize(w, h) {
          W = Math.max(2, Math.floor(w * ratio)); H = Math.max(2, Math.floor(h * ratio));
          for (const t of targets) t.setSize(Math.ceil(W / t.hwK), Math.ceil(H / t.hwK));
          if (R.bloomPass) R.bloomPass.setSize(W, H);
        },
        // stage: another scene to photograph with the same lens, {scene, camera, focusDist, aperture}
        render(dt, stage) {
          const g = R.renderer, c = stage ? stage.camera : R.camera, k = stage || HW.cam || {};
          const focus = Math.max(1, k.focusDist > 0 ? k.focusDist : k.controls ? c.position.distanceTo(k.controls.target) : 120);
          g.setRenderTarget(rtScene);
          g.render(stage ? stage.scene : R.scene, c);
          if (q.dof) {
            zr.value.set(c.near, c.far);
            pxHalf.value.set(1 / rtAO.width, 1 / rtAO.height);
            const th = Math.tan(c.fov * Math.PI / 360) / c.zoom;
            ao.uniforms.tanF.value.set(th * c.aspect, th); ao.uniforms.slid.value.set(c.projectionMatrix.elements[8], c.projectionMatrix.elements[9]);
            const ap = Math.min(1, Math.max(0, k.aperture == null ? 0.35 : k.aperture));
            const wide = 0.032 * ap;      // blur radius at infinity, share of picture height
            // sharp band: a whole car (7.5 cm) up close, the whole set in the wide views
            const far = Math.min(1, Math.max(0, (focus - 55) / 50));
            lens.value.set(focus, wide, Math.max(0.13, Math.min(0.32, 5.5 / focus)) * (1 - far) + 0.3 * far);
            dof.uniforms.aspect.value = W / H;
            dof.uniforms.maxC.value = Math.max(1e-4, wide);
            mix.uniforms.high.value = dof.uniforms.high.value = H;
            draw(ao, rtAO); draw(pre, rtPre); draw(dof, rtBlur); draw(soft, rtSoft); draw(mix, rtOut);
          }
          let out = rtOut;
          // riding with a car: the open shutter (50e). Its target is made the first time somebody rides
          if (move && !stage && HW.shutter.set(move.uniforms, c, dt, W, H)) { if (!rtMove) rtMove = target(1); draw(move, rtMove); out = rtMove; }
          R.finish.uniforms.tDiffuse.value = out.texture;
          if (R.bloomPass) R.bloomPass.render(g, null, out, dt || 0, false);
          // close to a sunlit car the eye stops down a touch
          R.finish.uniforms.exposure.value = g.toneMappingExposure * (0.92 + 0.08 * Math.min(1, Math.max(0, (focus - 28) / 30)));
          draw(R.finish, null);
        },
        dispose() {
          for (const t of targets) t.dispose();
          for (const m of mats) m.dispose();
          if (depthTexture) depthTexture.dispose();
          if (R.bloomPass) R.bloomPass.dispose();
          quad.geometry.dispose();
        },
      };
      R.key.shadow.mapSize.set(q.shadow, q.shadow);
      R.key.shadow.radius = q.shadow > 1024 ? SUN_RADIUS : SUN_RADIUS_LOW;
      if (R.key.shadow.map) { R.key.shadow.map.dispose(); R.key.shadow.map = null; }
    },

    // The key light's shadow box: +-58 cm round the V2791 (its original framing), grown to the
    // set's own footprint when the set is bigger (the kitchen spans three metres), keeping the
    // light's direction. Furniture counts too: a chair at the edge still throws a shadow.
    // The window pattern is centred on the set as well, and scaled up a little for the big ones.
    fitShadows(bounds, solids) {
      if (!bounds) return;
      let lo = bounds.lo.slice(), hi = bounds.hi.slice();
      const sx = (lo[0] + hi[0]) / 2, sz = (lo[2] + hi[2]) / 2, span = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2;
      GOBO[0] = sx; GOBO[1] = sz; GOBO[2] = Math.min(1.7, Math.max(1, span / 85)); GOBO[3] = 1;
      for (const b of solids || []) if (b.furniture) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.c[k] - b.h[k]); hi[k] = Math.max(hi[k], b.c[k] + b.h[k]); }
      const cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
      const half = Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2 + hi[1] * 0.35 + 8;
      if (half <= 58 && Math.hypot(cx, cz) < 10) return;
      const key = R.key, sc = key.shadow.camera;
      const dir = new window.THREE.Vector3(SUN[0], SUN[1], SUN[2]).normalize();
      const dist = half + 180;
      key.target.position.set(cx, 4, cz);
      key.position.set(cx + dir.x * dist, 4 + dir.y * dist, cz + dir.z * dist);
      sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
      sc.near = Math.max(5, dist - half - 120); sc.far = dist + half + 60;
      sc.updateProjectionMatrix();
      key.shadow.normalBias = 0.03 * half / 58;
    },

    // auto: chosen by the governor (50c), so not remembered for next time
    setQuality(name, auto) {
      if (!QUALITY[name] || name === R.quality) return;
      R.quality = name;
      if (!auto && HW.govern) HW.govern.reset();
      R.buildComposer();
      R.resize();
      if (!auto) try { localStorage.setItem('hw.quality', name); } catch (e) { /* storage may be blocked */ }
      HW.bus.emit('quality', name);
    },

    resize() {
      const c = R.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
      const q = QUALITY[R.quality], pr = Math.min(devicePixelRatio || 1, q.pr) * (R.scale || 1);
      R.renderer.setPixelRatio(pr);
      R.renderer.setSize(w, h, false);
      R.camera.aspect = w / h;
      R.camera.updateProjectionMatrix();
      if (R.composer) { R.composer.setPixelRatio(pr); R.composer.setSize(w, h); }
    },

    render(dt, stage) {
      const t = R.finish.uniforms.time;
      t.value = (t.value + dt * 60) % 1000;
      R.composer.render(dt, stage);
    },
  });
})(window.HW);
