// The site's two voices as a surface material for 3D figures. A vertical seam (uCenterX, in
// framebuffer pixels) runs through the figure: left of it the surface is painted (pigment, ink
// shadows and outline, bare-paper highlights), right of it the surface is typed in code.
//   uColor – the part's own colour · uPatch – how much stray pigment is allowed to wander in
//   uGlow  – 1 for parts that should read as lit (screens, markers)
export const DUO_VERT = /* glsl */ `
  varying vec3 vN, vV;
  void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;

export const DUO_FRAG = /* glsl */ `
  varying vec3 vN, vV; uniform vec3 uColor; uniform float uCenterX, uTime, uDpr, uSeed, uPatch, uGlow; uniform sampler2D uAtlas;
  const vec3 INK = vec3(.066, .07, .086), PAPER = vec3(.953, .929, .882), NIGHT = vec3(.03, .037, .05);
  float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
  vec3 swatch(float i) {
    if (i < .5) return vec3(1., .302, .18); if (i < 1.5) return vec3(1., .70, .18); if (i < 2.5) return vec3(.098, .76, .68);
    if (i < 3.5) return vec3(1., .78, .74); if (i < 4.5) return vec3(.18, .36, 1.); return vec3(.91, .25, .55);
  }
  void main() {
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    float diff = dot(N, normalize(vec3(.4, .75, .55))) * .5 + .5, fres = 1. - abs(dot(N, normalize(vV)));
    vec2 fc = gl_FragCoord.xy / uDpr; vec3 c;
    float lum = dot(uColor, vec3(.3, .59, .11));
    if (gl_FragCoord.x < uCenterX) {
      float fib = vnoise(vec2(fc.x * .1 + N.y * 3., fc.y * 1.2 + N.x * 2.));
      float flow = vnoise(fc * .035 + vec2(uTime * .12, uSeed)) + .5 * vnoise(fc * .08 - uTime * .08);
      vec3 pig = mix(uColor, swatch(floor(mod(flow * 4. + uSeed, 6.))), smoothstep(.55, .75, fract(flow * 2.)) * uPatch * smoothstep(.04, .3, lum)) * (.86 + .28 * fib);   // black hair and frames stay black
      float band = diff + (fib - .5) * .2;
      c = mix(pig, PAPER, smoothstep(.8, .88, band) * .8 * smoothstep(.12, .3, lum));        // highlights left as bare paper (not on black parts)
      c = mix(c, INK, (1. - smoothstep(.22, .32, band)) * .92);                               // shadows laid in with ink
      c = mix(c, INK, smoothstep(.62, .8, fres + (fib - .5) * .2));                           // a brushed outline
      c = mix(c, pig * 1.15, uGlow * .8);
    } else {
      vec2 cs = vec2(4.6, 7.8), cell = floor(fc / cs), f = fract(fc / cs);
      float clock = uTime * .6 + hash21(cell) * 9., idx = 1. + floor(hash21(cell * 1.7 + floor(clock)) * 93.);
      vec2 auv = (vec2(mod(idx, 16.), floor(idx / 16.)) + clamp(f, .04, .96)) / vec2(16., 6.);
      float gl = texture2D(uAtlas, vec2(auv.x, 1. - auv.y)).r, k = hash21(cell + 31.);
      vec3 syn = k < .3 ? vec3(.3, 1., .6) : k < .55 ? vec3(.35, .84, 1.) : k < .75 ? vec3(1., .81, .4) : vec3(.8, .86, .92);
      // dark parts (hair, beard) stay dark in code too: fewer, dimmer characters
      float tone = clamp(diff * 1.15 - .1 + fres * .35, 0., 1.) * (.3 + .7 * smoothstep(.02, .3, lum));
      float fresh = 1. - smoothstep(0., .2, fract(clock));
      gl = mix(gl, smoothstep(.5 - .4 * tone, .66 - .3 * tone, gl), .85);
      vec3 tint = mix(syn, uColor * 1.35 + .1, .6);
      c = NIGHT + tint * gl * (.25 + 1.5 * tone + fresh * .7 * tone) + tint * tone * tone * .16 + vec3(.2, 1., .7) * smoothstep(.7, .95, fres) * .35;
      c = mix(c, tint * (gl * .7 + .65), uGlow * .6);
      c *= .93 + .07 * sin(fc.y * 2.2);
    }
    c = mix(c, vec3(.3, 1., .72), smoothstep(1.3 * uDpr, 0., abs(gl_FragCoord.x - uCenterX)) * .75);   // the seam
    gl_FragColor = vec4(c, 1.);
  }`;
