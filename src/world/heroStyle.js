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

export const PATTERN_GLSL = `
  float nhash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(nhash(i), nhash(i + vec3(1,0,0)), f.x), mix(nhash(i + vec3(0,1,0)), nhash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(nhash(i + vec3(0,0,1)), nhash(i + vec3(1,0,1)), f.x), mix(nhash(i + vec3(0,1,1)), nhash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  vec3 cloth(vec3 c, vec3 p, vec3 second, float kind) {
    if (kind < 0.5) return c;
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
