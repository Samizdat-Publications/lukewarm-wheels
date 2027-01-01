// 52b-track-plastic.js - the plastic orange track is made of, as one shader. 52-render-track.js
// sweeps the channel and tells every point where it sits in the moulding; from that the shader
// knows what a photograph of the real thing shows:
//   - a semi-gloss skin that mirrors the room at low angles, wavering slightly the way extruded
//     plastic does, dulled by lengthwise scuffs, handprints and dust (photographed, 50a-scans.js)
//   - the channel mirrored in itself: a ray that meets the far wall, or the loop ahead, comes back
//     orange and not as room, which is what keeps a floor seen edge-on orange
//   - thin walls the sun comes through, with the shadow of whatever stands behind them
//   - joints rolled over into a dark groove, dirt in the corners, pale worn lips
//
// Cost per pixel: 3 texture reads (moulding, wear twice), the same number as three stock maps, and
// one more 5-tap shadow lookup, only on faces turned away from the sun.
//
// Vertex data (52-render-track.js, sweep): aProf = across, up, along the track, round the section (cm);
// aPiece = cm to the piece's start and end, a random number per piece, clips (1 start + 2 end);
// aRight = the frame's right, half the lane width; aUp = the frame's up, curvature toward it (1/cm).
(function (HW) {
  const PIECE = 30.5;              // cm of track one repeat of the moulding texture covers

  // The moulding, painted once: height (becomes a normal), polish and rubber.
  // U runs along a piece, V across the running surface.
  let mould = null;
  function mouldMap() {
    if (mould) return mould;
    const T = window.THREE, S = 2048, H = 256, rng = HW.rng(77);
    const mk = (bg) => { const c = HW.tex.canvas(S, H), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = bg; x.fillRect(0, 0, S, H); return [c, x]; };
    const [hc, hx] = mk('#808080'), [pc, px] = mk('#808080'), [gc, gx] = mk('#000');
    const Y = (t) => H - t * H;                       // canvas y runs down, V runs up
    // two shallow ribs the wheels straddle
    for (const t of [0.36, 0.64]) {
      const g = hx.createLinearGradient(0, Y(t) - 6, 0, Y(t) + 6);
      g.addColorStop(0, '#808080'); g.addColorStop(0.3, '#c4c4c4'); g.addColorStop(0.7, '#c4c4c4'); g.addColorStop(1, '#808080');
      hx.fillStyle = g; hx.fillRect(40, Y(t) - 6, S - 80, 12);
    }
    // thousands of passes polish the plastic under the wheels
    for (const t of [0.15, 0.85]) {
      const g = px.createLinearGradient(0, Y(t) - 22, 0, Y(t) + 22);
      g.addColorStop(0, 'rgba(40,40,40,0)'); g.addColorStop(0.5, 'rgba(40,40,40,.7)'); g.addColorStop(1, 'rgba(40,40,40,0)');
      px.fillStyle = g; px.fillRect(0, Y(t) - 22, S, 44);
    }
    // gloss is never even: broad cloudy patches, drawn out along the track
    const wrap = (x0, r, fn) => { for (const o of [0, S, -S]) if (x0 + o + r > 0 && x0 + o - r < S) fn(x0 + o); };
    for (let i = 0; i < 130; i++) {
      const x0 = rng() * S, y = rng() * H, r = 12 + rng() * 30, v = rng() < 0.5 ? 50 : 215, a = 0.1 + rng() * 0.2;
      wrap(x0, r * 5, (q) => {
        px.save(); px.translate(q, y); px.scale(5, 1);
        const g = px.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${v},${v},${v},${a})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
        px.fillStyle = g; px.fillRect(-r, -r, 2 * r, 2 * r); px.restore();
      });
    }
    // rubber the wheels left behind: faint streaks that never quite agree on a line
    for (const t of [0.12, 0.17, 0.83, 0.88]) for (let k = 0; k < 10; k++) {
      const x0 = rng() * S, l = S * (0.15 + rng() * 0.5), y = Y(t) + (rng() - 0.5) * 11, bow = (rng() - 0.5) * 9, end = (rng() - 0.5) * 5;
      gx.strokeStyle = `rgba(255,255,255,${0.05 + rng() * 0.12})`; gx.lineWidth = 1 + rng() * 4;
      for (const o of [0, -S]) { gx.beginPath(); gx.moveTo(x0 + o, y); gx.quadraticCurveTo(x0 + o + l / 2, y + bow, x0 + o + l, y + end); gx.stroke(); }
    }
    // ejector pins leave a shallow ring wherever they pushed the piece out of its mould
    for (const x0 of [150, 1010, 1330, 1890]) { hx.strokeStyle = '#5c5c5c'; hx.lineWidth = 2; hx.beginPath(); hx.arc(x0, Y(0.5), 15, 0, 6.3); hx.stroke(); }
    // raised lettering and a direction arrow between the ribs: relief, not ink
    hx.save(); hx.translate(560, Y(0.5)); hx.transform(1, 0, -0.2, 1, 0, 0);
    hx.font = '900 40px "Arial Black", Impact, sans-serif'; hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.filter = 'blur(0.8px)';
    hx.fillStyle = '#dcdcdc'; hx.fillText('LUKEWARM', 0, 2); hx.restore();
    hx.filter = 'blur(0.8px)'; hx.fillStyle = '#d0d0d0';
    for (let k = 0; k < 3; k++) {
      const ax = 1480 + k * 40, y = Y(0.5);
      hx.beginPath(); hx.moveTo(ax, y - 22); hx.lineTo(ax + 15, y - 22); hx.lineTo(ax + 37, y); hx.lineTo(ax + 15, y + 22); hx.lineTo(ax, y + 22); hx.lineTo(ax + 22, y); hx.closePath(); hx.fill();
    }
    hx.filter = 'none';
    // rg = slope, b = polish (dark is shiny), a = rubber
    const n = HW.tex.normalFrom(hc, 1.5).getContext('2d').getImageData(0, 0, S, H).data;
    const p = px.getImageData(0, 0, S, H).data, g = gx.getImageData(0, 0, S, H).data, out = new Uint8Array(S * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, o = ((H - 1 - y) * S + x) * 4;        // a data texture starts at the bottom row
      out[o] = n[i]; out[o + 1] = n[i + 1]; out[o + 2] = p[i]; out[o + 3] = g[i];
    }
    mould = new T.DataTexture(out, S, H, T.RGBAFormat);
    mould.wrapS = T.RepeatWrapping; mould.wrapT = T.ClampToEdgeWrapping; mould.magFilter = T.LinearFilter; mould.minFilter = T.LinearMipmapLinearFilter;
    mould.generateMipmaps = true; mould.anisotropy = 8; mould.needsUpdate = true;
    return mould;
  }

  const VARY = 'varying vec4 vProf, vPiece, vRight, vUp;';
  const PARS = `
${VARY}
uniform sampler2D uMould, uWear;
uniform vec4 uChan;                 // wall height, wall thickness, floor thickness, shadow depth of one cm
uniform vec3 uSide;                 // colour of the walls either side of the lane
float lwPx, lwFar, lwFine, lwIn, lwFloor, lwOut, lwLip, lwOpen, lwRough;
vec3 lwT;
float lwS(float a, float b, float x){ return smoothstep(a, b, x); }`;

  // colour and gloss
  const SURFACE = `
  float half_ = vRight.w, across = abs(vProf.x), up = vProf.y;
  vec2 lwG = fwidth(vProf.zw);
  lwPx = max(lwG.x, lwG.y);                               // cm per pixel, the worse way
  lwFar = lwS(0.05, 0.17, lwPx);                          // moulded detail gone
  lwFine = 1.0 - lwS(0.02, 0.09, lwPx);                   // scratches still there
  lwIn = step(across, half_ + 0.002) * step(-0.05, up);   // inside the channel
  lwFloor = lwIn * (1.0 - lwS(0.03, 0.11, up));
  lwOut = 1.0 - max(lwIn, lwS(uChan.x - uChan.y * 0.75, uChan.x - uChan.y * 0.4, up));
  lwLip = lwS(uChan.x - uChan.y * 0.62, uChan.x - uChan.y * 0.2, up);
  float seed = vPiece.z;
  vec4 mo = texture2D(uMould, vec2(vPiece.x / ${PIECE.toFixed(1)}, 0.5 - (vProf.x / half_) * 0.5));
  vec4 w1 = texture2D(uWear, vec2(vProf.z, vProf.w) / 15.0 + vec2(seed * 3.7, seed * 5.3));
  vec4 w2 = texture2D(uWear, vec2(vProf.z / 53.0, vProf.w / 8.5) + vec2(seed * 1.9, 0.37 + seed));
  float lane = lwFloor * lwS(0.25, 0.75, across / half_);
  // no two pieces come out of the same batch
  vec3 col = diffuseColor.rgb * (1.0 + (seed - 0.5) * vec3(0.05, 0.16, 0.2));
  // scuffs whiten the surface: long ones from wheels, short ones from everything else
  float scuff = w2.r * (0.35 + 0.65 * lane) * lwIn, fineS = max(w1.r * lwIn, w1.g * 0.8) * lwFine;
  col = mix(col, vec3(0.93, 0.36, 0.17), clamp(0.30 * scuff + 0.13 * fineS, 0.0, 0.42));
  // rubber in the wheel lanes, grey dirt in the corners where no cloth reaches
  float corner = lwIn * exp(-length(vec2(half_ - across, up)) / 0.13);
  col = mix(col, vec3(0.085, 0.055, 0.045), clamp(mo.a * lwFloor * 0.95, 0.0, 0.55));
  col = mix(col, vec3(0.20, 0.125, 0.08), corner * (0.16 + 0.5 * w1.a + 0.25 * w2.b));
  col = mix(col, vec3(0.46, 0.28, 0.17), lwIn * w1.a * w1.a * 0.16 * lwFine);
  // light gathers in a thin edge, and edges are where the knocks land
  col = mix(col, col * vec3(1.10, 1.35, 1.7) + vec3(0.02, 0.012, 0.004), lwLip * (1.0 - lwFar * 0.5));
  col = mix(col, vec3(0.95, 0.46, 0.25), lwLip * lwS(0.35, 0.8, w1.g + w1.a) * 0.45 * lwFine);
  // the rolled ends of two pieces meet in a groove
  // (from across the room it is thinner than a pixel, so it widens to one and pales by as much)
  float d = min(vPiece.x, vPiece.y), gw = max(0.07, lwPx * 1.1), gap = (1.0 - lwS(gw * 0.2, gw, d)) * (0.07 / gw);
  col *= 1.0 - (0.82 * gap + 0.10 * (1.0 - lwS(0.05, 0.4, d)) * (1.0 - lwS(0.04, 0.16, lwPx)));
  // the outside has no lanes or walls to break it up. What does, at any distance: resin that never
  // mixed quite evenly, a middle that sees less of the room than its edges, and the floor's own dark
  float und = step(up, 0.001 - uChan.z), cx = clamp(across / half_, 0.0, 1.0), ck = seed * 40.0;
  float cloud = sin(vProf.z * 0.17 + ck + 0.8 * sin(vProf.z * 0.071 + ck * 1.7)) * 0.6 + sin(vProf.z * 0.46 + vProf.w * 0.7 + ck * 2.3) * 0.4;
  float high = cameraPosition.y - (vec4(vViewPosition, 0.0) * viewMatrix).y;
  col *= 1.0 + vec3(0.045, 0.085, 0.10) * cloud * (0.35 + 0.65 * lwOut);
  float outer = lwOut * (1.0 - 0.30 * und * (1.0 - cx * cx * cx)) * mix(0.62, 1.08, lwS(0.0, 42.0, high)) + (1.0 - lwOut);
  // kept a little under what the lens can hold: full sun on the brightest orange burnt out to one flat tone
  diffuseColor.rgb = col * 0.80;
  // how much of the sky a point in the channel can see over its walls
  float hw = uChan.x, a1 = half_ - across, a2 = half_ + across;
  lwOpen = 1.0;
  if (lwIn > 0.5) {
    float flo = 0.5 * (a1 / sqrt(a1 * a1 + hw * hw) + a2 / sqrt(a2 * a2 + hw * hw));
    float wal = 0.62 + 0.38 * clamp(up / hw, 0.0, 1.0);
    lwOpen = mix(wal, flo, lwFloor);
  }
  // a clip hugs the outside of the joint: its shadow lies on the plastic either side of it
  // (which ends have one is a flag, but it arrives interpolated: 2 can be 1.99999 on some pixels, so round it)
  float ends = floor(vPiece.w + 0.5), cs = mod(ends, 2.0) > 0.5 ? vPiece.x : 9.0, ce = ends > 1.5 ? vPiece.y : 9.0;
  float clip = lwOut * (1.0 - lwS(0.80, 1.45, min(cs, ce)));
  lwOpen *= (1.0 - 0.72 * clip * clip) * outer;
  lwRough = 0.215 + 0.16 * (mo.b - 0.5) * lwFloor + 0.16 * fineS + 0.30 * scuff + 0.22 * w1.b * w1.b + 0.12 * w2.b + 0.28 * w1.a * lwIn
    + 0.25 * corner + (0.07 + 0.06 * cloud) * lwOut + 0.10 * mo.a * lwFloor;`;

  // relief: the moulding on the running surface, and the slow waver of a skin that cooled unevenly
  const RELIEF = `
  lwT = normalize(cross(normalize(vUp.xyz), normalize(vRight.xyz)));
  vec3 lwB = cross(normal, lwT);                          // a cut end faces straight along the track: no cross there
  lwB = dot(lwB, lwB) > 1e-4 ? normalize(lwB) : normalize(vRight.xyz);
  if (lwFloor > 0.0) {
    vec2 mn = (mo.rg * 2.0 - 1.00392) * lwFloor * (1.0 - lwFar);
    normal = normalize(normal + lwT * mn.x * 0.9 + normalize(vRight.xyz) * mn.y * -0.9);
  }
  // the two ribs under the floor are thinner than a pixel from across the rug, where their lit sides
  // broke up into dashes: from there on the underside is one face
  if (up < 0.001 - uChan.z) normal = normalize(mix(normal, -normalize(vUp.xyz), 0.94 * lwS(0.035, 0.10, lwPx)));
  float ws = vProf.z, wc = vProf.w, wk = vPiece.z * 40.0;
  vec2 wob = vec2(sin(ws * 0.61 + 1.6 * sin(ws * 0.23 + wk) + wc * 0.9) + 0.5 * sin(ws * 1.7 + wc * 1.3 + wk),
                  sin(wc * 2.6 + 1.4 * sin(ws * 0.19 + wk)) + 0.6 * sin(ws * 0.83 + wc * 4.1));
  normal = normalize(normal + lwT * wob.x * 0.012 + lwB * wob.y * 0.016);`;

  // The room does not reach everywhere. radiance is what the gloss mirrors; take out the part of it
  // the channel itself, or the ground, stands in front of.
  const MIRROR = `
  {
    vec3 sky = (irradiance + iblIrradiance) * RECIPROCAL_PI;
    vec3 near = (sky * 0.75 + reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.02)) * 0.45);
    vec3 rf = reflect(-geometryViewDir, normal); float wall_ = 0.0;
    vec3 q = vec3(dot(rf, normalize(vRight.xyz)), dot(rf, normalize(vUp.xyz)), dot(rf, lwT));
    float rgh = material.roughness;
    if (lwIn > 0.5) {
      float h0 = max(vProf.y, 0.0), k = vUp.w;
      float run = max(half_ - sign(q.x) * vProf.x, 0.02) / max(abs(q.x), 0.004);
      float top = h0 + q.y * run - 0.5 * k * q.z * q.z * run * run;
      float s1 = 0.10 + rgh * min(run, 8.0) * 0.55;
      float hit = 1.0 - smoothstep(uChan.x - s1, uChan.x + s1, top);
      // the floor curving up ahead of us (the inside of a loop) stands in the way as well
      float kk = max(k * q.z * q.z, 1e-4), far = (q.y + sqrt(max(q.y * q.y + 2.0 * kk * h0, 0.0))) / kk;
      float s2 = 0.12 + rgh * min(far, 30.0) * 0.5;
      float ahead = (1.0 - smoothstep(half_ - s2, half_ + s2, abs(vProf.x + q.x * far))) * (1.0 - smoothstep(26.0, 60.0, far));
      hit = clamp(max(hit, ahead), 0.0, 1.0);
      radiance = mix(radiance, uSide * near, hit * 0.92); wall_ = hit;
    }
    vec3 rw = (vec4(rf, 0.0) * viewMatrix).xyz; float down = rw.y;
    // the window runs along a curve as one bright bar: nothing says moulded plastic sooner
    float sash = hwSash(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, rw, rgh, length(fwidth(rw)) + lwFar * 0.25) * (1.0 - wall_) * (1.0 - 0.95 * lwFar * max(lwLip, lwOut));
    radiance = mix(radiance, vec3(0.05, 0.055, 0.075) * near, smoothstep(0.02, -0.3, down) * 0.85);
    // light that has already bounced off orange walls comes back orange, and deeper each time
    vec3 deep = mix(uSide * vec3(0.95, 0.75, 0.6), vec3(1.0), lwOpen) * 1.18;
    irradiance *= deep; iblIrradiance *= deep;
    radiance *= 0.35 + 0.65 * lwOpen;
    radiance += vec3(1.0, 0.86, 0.70) * sash * SASH;
  }`;

  const THROUGH = `
  // from across the room a wall's top edge is thinner than a pixel: in full sun beside a wall in the
  // shade it lit one pixel in three, like stitching. It pales to what a whole pixel would see
  { float thinEdge = 1.0 - 0.93 * lwFar * lwLip; reflectedLight.directDiffuse *= thinEdge; reflectedLight.directSpecular *= thinEdge * thinEdge; }
  #if NUM_DIR_LIGHTS > 0
  {
    vec3 L = directionalLights[0].direction;
    float into = max(0.0, -dot(normal, L));
    if (into > 0.001) {
      vec3 sun = directionalLights[0].color;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        // step back through the wall toward the sun, then ask what else is in the way
        float thick = mix(uChan.y, uChan.z, max(lwFloor, step(up, -uChan.z + 0.01)));
        vec4 sc = vDirectionalShadowCoord[0];
        sc.z -= (min(thick / max(into, 0.2), 0.8) + 0.10) * uChan.w * sc.w;
        DirectionalLightShadow ds = directionalLightShadows[0];
        sun *= receiveShadow ? getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius * 1.15, sc) : 1.0;
        if (ds.shadowRadius < 4.0) sun *= hwWindow(geometryPosition);
      #endif
      float thin = mix(1.0, 0.45, max(lwFloor, step(up, -uChan.z + 0.01)));
      // the light comes out redder than it went in, and brightest looking toward the sun
      float glow = 0.75 + 0.6 * pow(max(0.0, dot(-geometryViewDir, L)), 4.0);
      reflectedLight.directDiffuse += sun * into * thin * glow * vec3(0.105, 0.0165, 0.0012) * (diffuseColor.r / 0.72);
    }
  }
  #endif`;

  // kinds: the track itself, and the lanes moulded into the hub (whose walls are red)
  function material({ side = 0xd64a0c, chan = [0.95, 0.16, 0.2] } = {}) {
    const T = window.THREE, col = HW.renderTrack.ORANGE;
    const u = { uMould: { value: null }, uWear: { value: null }, uChan: { value: new T.Vector4(chan[0], chan[1], chan[2], 1 / 270) }, uSide: { value: new T.Color(side) } };
    const m = new T.MeshPhysicalMaterial({ color: col, roughness: 0.3, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      u.uMould.value = mouldMap(); u.uWear.value = HW.scans.wear();
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aProf, aPiece, aRight, aUp;\n${VARY}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvProf = aProf; vPiece = aPiece; vRight = vec4(normalMatrix * aRight.xyz, aRight.w); vUp = vec4(normalMatrix * aUp.xyz, aUp.w);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define SASH 45.0\n' + PARS + HW.probe.WINDOW)
        .replace('#include <color_fragment>', SURFACE)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(lwRough + 0.10 * lwFar, 0.14, 0.9);')
        .replace('#include <normal_fragment_maps>', RELIEF)
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + MIRROR)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + THROUGH);
      HW.probe.use(sh);
    };
    m.customProgramCacheKey = () => 'lw-track-12';
    // the shadow box is fitted to each set after the track is built: read its depth when drawing
    m.userData.sync = () => { const c = HW.render.key.shadow.camera; u.uChan.value.w = 1 / (c.far - c.near); };
    return m;
  }

  HW.trackPlastic = { material, PIECE };
})(window.HW);
