// 50e-shutter.js - an open shutter while the camera rides with a car. A panning photograph has one
// sharp thing in it, the car the camera keeps pace with, and the whole room streaks past behind
// it. Every pixel is followed back to where it stood a moment ago (from its depth and the last
// frame's lens) and smeared along that path. The car being followed is followed back with its OWN
// motion, so it stays as sharp as the camera holds it; nothing else has to be drawn twice.
//
// One full-size pass of 12 reads, and only while riding (chase, onboard, the director's ride).
// At rest, in slow motion and for viewers who asked for less motion it fades out by itself.
(function (HW) {
  const OPEN = 1 / 105;             // s the shutter stays open: 3.5 cm of track at full speed
  const MOST = 0.06;                // longest streak, share of the picture's height

  const FS = `
precision highp float;
uniform sampler2D tColor, tDepth; uniform mat4 toWorld, was, carWas; uniform vec4 carAt, carUp; uniform float amount, high, aspect; varying vec2 vUv;
vec3 world(vec2 uv){ vec4 q = toWorld * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
bool mine(vec3 p){ vec3 d = p - carAt.xyz; return dot(d, d) < carAt.w && dot(d, carUp.xyz) > carUp.w; }
void main(){
  vec3 p = world(vUv); bool me = mine(p);
  vec4 q = was * (me ? carWas * vec4(p, 1.0) : vec4(p, 1.0));
  vec2 v = q.w > 0.0 ? (vUv - (q.xy / q.w * 0.5 + 0.5)) * amount * (me ? 0.12 : 1.0) : vec2(0.0);      // a good pan: the car barely moves in it
  float l = length(v * vec2(aspect, 1.0)); v *= min(1.0, ${MOST} / max(l, 1e-5)); l = min(l, ${MOST}) * high;
  vec4 c0 = texture2D(tColor, vUv);
  if (l < 0.8) { gl_FragColor = c0; return; }
  float spin = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  vec3 s = min(c0.rgb, vec3(6.0)); float w = 1.0;
  for (int i = 0; i < 12; i++) {
    vec2 uv = vUv + v * ((float(i) + spin) / 12.0 - 0.5);
    // the car lends the room none of its colour, nor the room the car
    float k = mine(world(uv)) == me ? 1.0 : 0.0;
    s += min(texture2D(tColor, uv).rgb, vec3(6.0)) * k; w += k;
  }
  gl_FragColor = vec4(s / w, 1.0);
}`;

  HW.shutter = {
    FS,
    strength: 1,
    uniforms(U, color, depth) {
      const T = window.THREE;
      return { tColor: U(color), tDepth: U(depth), toWorld: U(new T.Matrix4()), was: U(new T.Matrix4()), carWas: U(new T.Matrix4()),
        carAt: U(new T.Vector4()), carUp: U(new T.Vector4()), amount: U(0), high: U(1), aspect: U(1) };
    },
    // fill the uniforms for this frame; false = nothing moves enough to be worth the pass
    set(u, cam, dt, w, h) {
      const T = window.THREE, S = HW.shutter, M = S.m || (S.m = { vp: new T.Matrix4(), last: new T.Matrix4(), at: new T.Vector3(), car: new T.Matrix4(), carLast: new T.Matrix4(), q: new T.Quaternion(), p: new T.Vector3(), one: new T.Vector3(1, 1, 1), who: null });
      const C = HW.cam, car = C && C.riding ? C.riding() : null;
      cam.updateMatrixWorld();
      M.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      M.p.setFromMatrixPosition(cam.matrixWorld);
      if (car) M.car.compose(new T.Vector3(car.pos.x, car.pos.y, car.pos.z), M.q.set(car.quat.x, car.quat.y, car.quat.z, car.quat.w), M.one);
      const step = M.p.distanceTo(M.at), ok = car && car === M.who && dt > 0 && step < 60 && step > 0.02 && !C.calm && S.strength > 0;
      if (ok) {
        u.toWorld.value.copy(M.vp).invert(); u.was.value.copy(M.last);
        u.carWas.value.copy(M.car).invert().premultiply(M.carLast);
        const r = car.entry.lengthCm * 0.62, e = M.car.elements;
        u.carAt.value.set(car.pos.x, car.pos.y, car.pos.z, r * r);
        u.carUp.value.set(e[4], e[5], e[6], S.floor(car));
        u.amount.value = OPEN / dt * S.strength; u.high.value = h; u.aspect.value = w / h;
      }
      M.last.copy(M.vp); M.carLast.copy(M.car); M.at.copy(M.p); M.who = car;
      return !!ok;
    },
    // how far under a car's own middle its tyres end: what lies lower is road
    floor: (car) => -(car.cgH ?? car.entry.heightCm * car.entry.cgFrac) + 0.06,
  };
})(window.HW);
