// Comic-Zeichnung der Spielfigur wie die Umwelt: dicke Tusche, Schraffur im Schatten, Muster und Abnutzung
const INK = 'vec3(0.05, 0.035, 0.045)';

// Schraffur im Schatten und Tuschekante am Rand; braucht vNormal aus dem Toon-Shader
const HATCH = `
  float lit = dot(normalize(vNormal), normalize(vec3(0.5, 0.55, 0.65)));
  float stripe = step(0.64, fract((gl_FragCoord.x + gl_FragCoord.y) / 7.0));
  if (lit < 0.34) gl_FragColor.rgb *= 1.0 - 0.34 * stripe;
  if (lit < -0.08) gl_FragColor.rgb *= 1.0 - 0.34 * step(0.64, fract((gl_FragCoord.x - gl_FragCoord.y) / 7.0));
  if (abs(normalize(vNormal).z) < 0.22) gl_FragColor.rgb = mix(gl_FragColor.rgb, ${INK}, 0.6);`;

export const hatchShader = s => {
  s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + HATCH);
};
export function comic(material) { material.onBeforeCompile = hatchShader; return material; }

export const PATTERN_IDS = { ohne: 0, streifen: 1, flicken: 2, abnutzung: 3, tarn: 4, zweifarbig: 5 };
// Muster aus dem Entdeckungsbuch: e_ = Stoff, g_ = dasselbe leuchtend (ab 100)
['fire', 'electric', 'water', 'smoke', 'acoustic', 'frost', 'bio', 'mind', 'metal', 'crystal', 'kombo']
  .forEach((elem, i) => { PATTERN_IDS[`e_${elem}`] = 6 + i; PATTERN_IDS[`g_${elem}`] = 106 + i; });

export const PATTERN_GLSL = `
  float nhash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(nhash(i), nhash(i + vec3(1,0,0)), f.x), mix(nhash(i + vec3(0,1,0)), nhash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(nhash(i + vec3(0,0,1)), nhash(i + vec3(1,0,1)), f.x), mix(nhash(i + vec3(0,1,1)), nhash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  vec3 cloth(vec3 c, vec3 p, vec3 second, float kind) {
    if (kind > 99.5) kind -= 100.0;
    if (kind < 0.5) return c;
    if (kind > 5.5) {
      float side = p.x + p.z; vec2 mid = p.xy - vec2(0.0, 1.25);
      bool hit;
      if (kind < 6.5) hit = fract(p.y * 7.0 - abs(fract(side * 9.0) - 0.5) * 1.4) > 0.62;
      else if (kind < 7.5) hit = fract(p.y * 8.0 + abs(fract(side * 11.0) - 0.5) * 1.2) > 0.84;
      else if (kind < 8.5) hit = fract(p.y * 11.0 + sin(side * 30.0) * 0.3) > 0.7;
      else if (kind < 9.5) hit = noise3(p * vec3(6.0, 12.0, 6.0)) > 0.6;
      else if (kind < 10.5) hit = fract(length(mid) * 13.0) > 0.7;
      else if (kind < 11.5) { vec2 q = fract(vec2(side, p.y) * 13.0) - 0.5; hit = (abs(q.x) < 0.08 && abs(q.y) < 0.32) || (abs(q.y) < 0.08 && abs(q.x) < 0.32) || abs(abs(q.x) - abs(q.y)) < 0.06 && abs(q.x) < 0.22; }
      else if (kind < 12.5) { vec2 q = fract(vec2(side + p.y * 0.5, p.y) * 12.0) - 0.5; hit = length(vec2((q.x - q.y) * 2.2, (q.x + q.y) * 0.9)) < 0.36; }
      else if (kind < 13.5) hit = fract(atan(mid.y, mid.x) / 6.2832 + length(mid) * 9.0) > 0.68;
      else if (kind < 14.5) { vec2 q = fract(vec2(side, p.y) * 15.0) - 0.5; hit = length(q) < 0.22; }
      else if (kind < 15.5) hit = abs(fract(side * 9.0) - 0.5) + abs(fract(p.y * 9.0) - 0.5) < 0.34;
      else { float d = fract((side + p.y) * 9.0); hit = (d > 0.55 && d < 0.68) || d > 0.8; }
      return hit ? second : c;
    }
    if (kind < 1.5) return fract(p.y * 13.0) > 0.55 ? second : c;
    if (kind < 2.5) {
      vec3 q = p * vec3(11.0, 9.0, 11.0); vec3 f = fract(q);
      if (nhash(floor(q)) < 0.83) return c;
      return (f.x < 0.09 || f.y < 0.09 || f.x > 0.91 || f.y > 0.91) ? ${INK} : second;
    }
    if (kind < 3.5) {
      float n = noise3(p * 14.0);
      if (n > 0.69) return c * 0.62;
      if (n > 0.665) return ${INK};
      return noise3(p * 34.0 + 5.0) > 0.76 ? min(c * 1.3, vec3(1.0)) : c;
    }
    if (kind < 4.5) return noise3(p * 8.0) > 0.56 ? second : noise3(p * 10.0 + 3.0) > 0.6 ? c * 0.55 : c;
    return p.x > 0.0 ? second : c;
  }`;
