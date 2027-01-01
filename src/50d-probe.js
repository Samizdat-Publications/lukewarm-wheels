// 50d-probe.js - what gloss near the floor reflects: the room that is really there. Everything
// else mirrors a photograph of a bright loft (50a), which is right for chrome and paint, but a
// shaded floor in front of dark green cabinets then mirrors white walls and looks like fog. So
// once the room stands, it is photographed from low in the middle into a small cube map, blurred
// by roughness like the loft, and the floor, the table and the plastics look their gloss up in
// that. Each point corrects for where it stands (the ray is followed to the room's walls), so the
// window's glow on the boards moves with the camera as a real one does.
//
//   HW.probe.use(shader, glossOnly)   in a material's onBeforeCompile: gloss comes from the probe
//   HW.probe.take(room, at)    photograph the room from above `at`; until then the loft stands in
//   HW.probe.WINDOW            GLSL, hwSash(point, ray, roughness, how far the ray turns in a pixel): how much of the window a mirror sees.
//                              The photograph is too coarse for its edges, and a curve needs them
//
// Only gloss changes. The soft light in the shade still comes from the loft, which lit it so far.
(function (HW) {
  const SIZE = 256;                 // must be the loft's: both are read with one set of constants
  const U = { hwProbe: { value: null }, hwProbeAt: { value: null }, hwProbeLo: { value: null }, hwProbeHi: { value: null }, hwSashAt: { value: null } };

  const PARS = `
#ifdef ENVMAP_TYPE_CUBE_UV
  uniform sampler2D hwProbe; uniform vec4 hwProbeAt; uniform vec3 hwProbeLo, hwProbeHi;
  vec3 hwRoomGloss( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
    vec3 r = transformDirectionByInverseViewMatrix( normalize( mix( reflect( - viewDir, normal ), normal, pow4( roughness ) ) ), viewMatrix );
    if ( hwProbeAt.w <= 0.0 ) return textureCubeUV( envMap, envMapRotation * r, roughness ).rgb * envMapIntensity;
    vec3 p = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
    vec3 t = ( mix( hwProbeLo, hwProbeHi, step( 0.0, r ) ) - p ) / ( r + vec3( 1e-5 ) );
    float far = max( 1.0, min( t.x, min( t.y, t.z ) ) );
    return textureCubeUV( hwProbe, normalize( p + r * far - hwProbeAt.xyz ), roughness ).rgb * hwProbeAt.w;
  }
#endif
`;

  // the window itself, followed from the very point that mirrors it: 130 x 118 cm of sky in a wall
  // that runs along z, two bars up it and a rail across, and its neighbours either side, as in the
  // light they throw on the rug (50, hwWindow). Rougher skin and a longer way blur it.
  const WINDOW = `
  uniform vec4 hwSashAt;
  float hwSash(vec3 p, vec3 r, float rough, float bend){
    float s = hwSashAt.x - p.x; if (hwSashAt.w <= 0.0 || r.x * s <= 0.0) return 0.0;
    // a lip or a strut that turns within a pixel mirrors a wide piece of wall, not one glint
    float t = s / r.x, soft = 2.0 + (rough * rough * 1.1 + bend) * min(t, 900.0);
    vec2 h = p.zy + r.zy * t - hwSashAt.zy, half_ = vec2(65.0, 59.0);
    float row = 1.0 - smoothstep(330.0, 560.0, abs(h.x)); h.x = mod(h.x + 95.0, 190.0) - 95.0; vec2 a = abs(h);
    vec2 in_ = (1.0 - smoothstep(half_ - soft, half_ + soft, a)) * min(vec2(1.0), half_ / soft);
    float bar = smoothstep(4.0 + soft, 1.0, abs(a.x - 22.0)) * 0.8 + smoothstep(5.0 + soft, 2.0, abs(h.y)) * 0.8;
    return row * in_.x * in_.y * (1.0 - min(bar, 1.0) * clamp(1.0 - soft / 22.0, 0.0, 0.85));
  }`;

  HW.probe = {
    WINDOW, at: U.hwSashAt,      // the window's place, for a material that wants only that
    // where the window is, in the room as it stands: x of its wall, height, z (51b)
    sash(x, y, z) { const T = window.THREE; U.hwSashAt.value = new T.Vector4(x ?? 0, y ?? 0, z ?? 0, x == null ? 0 : 1); },

    use(sh, glossOnly) {
      const T = window.THREE;
      if (!U.hwProbeAt.value) { U.hwProbeAt.value = new T.Vector4(0, 0, 0, 0); U.hwProbeLo.value = new T.Vector3(); U.hwProbeHi.value = new T.Vector3(); }
      if (!U.hwSashAt.value) HW.probe.sash();
      if (!U.hwProbe.value) U.hwProbe.value = HW.render.scene.environment;
      Object.assign(sh.uniforms, U);
      // the cool edge light behind the set draws outlines. No lamp stands there, so nothing that
      // faces up may mirror one: on boards and in the channel it was a pale smear
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin)     // a material may have put its own in already
        .replace(/(getDirectionalLightInfo\( directionalLight, directLight \);)/, `$1
		#if ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )
		if ( hwProbeAt.w > 0.0 ) directLight.color *= 1.0 - smoothstep( 0.45, 0.85, ( vec4( geometryNormal, 0.0 ) * viewMatrix ).y );
		#endif`)
        .replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>\n' + PARS)
        .replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps.replace(/getIBLRadiance\(/g, 'hwRoomGloss(')
          // the soft light in the shade is the window's: it has a bright side and a dark one, or a
          // tower in the shade is one flat blue (walls carry their own baked shade: gloss only)
          .replace(glossOnly ? '' : 'iblIrradiance += getIBLIrradiance( geometryNormal );', glossOnly ? '' :
            'iblIrradiance += getIBLIrradiance( geometryNormal ) * ( hwProbeAt.w > 0.0 ? mix( 0.42, 1.24, 0.5 + 0.5 * dot( ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz, vec3( -0.79, 0.27, 0.55 ) ) ) : 1.0 );'));
    },

    take(room, centre) {
      const T = window.THREE, R = HW.render, scene = R.scene;
      if (!room || !scene.environment) return;
      const box = new T.Box3().setFromObject(room), at = new T.Vector3(centre[0], 34, centre[2]);
      // a photograph of a window is far brighter than the garden picture that stands in it
      const lit = [];
      room.traverse((o) => { if (o.material && o.material.isMeshBasicMaterial && o.material.map) { lit.push([o.material, o.material.color.clone()]); o.material.color.multiplyScalar(5); } });
      const gen = new T.PMREMGenerator(R.renderer), fog = scene.fog;
      scene.fog = null;
      const rt = gen.fromScene(scene, 0, 1, 1500, { size: SIZE, position: at });
      scene.fog = fog; gen.dispose();
      for (const [m, c] of lit) m.color.copy(c);
      if (HW.probe.rt) HW.probe.rt.dispose();
      HW.probe.rt = rt;
      if (!U.hwProbeAt.value) HW.probe.use({ uniforms: {}, fragmentShader: '' });
      U.hwProbe.value = rt.texture;
      U.hwProbeAt.value.set(at.x, at.y, at.z, 1);
      U.hwProbeLo.value.copy(box.min); U.hwProbeHi.value.copy(box.max);
    },
  };
})(window.HW);
