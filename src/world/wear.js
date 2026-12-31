// Kleidungsteile, die aus dem Körpernetz selbst geschnitten werden: sie liegen an und machen jede Bewegung mit
import { toon } from './comicStyle.js';
import { hatchShader, PATTERN_GLSL } from './heroStyle.js';

const THREE = window.THREE;

// Der Rand entsteht pro Pixel aus "edge" (Abstand nach innen in Metern), dadurch saubere Kanten und Naht
function pieceMaterial(color, worn) {
  const m = toon({ color, skinning: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec3 bindPos; attribute float edge; varying vec3 vBind; varying float vEdge;\n'
      + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = bindPos; vEdge = edge;');
    s.fragmentShader = 'varying vec3 vBind; varying float vEdge;\n' + PATTERN_GLSL + '\n'
      + s.fragmentShader.replace('#include <color_fragment>', `
      if (vEdge < 0.0) discard;
      ${worn ? 'diffuseColor.rgb = cloth(diffuseColor.rgb, vBind, diffuseColor.rgb, 3.0);' : ''}
      if (vEdge < 0.0055) diffuseColor.rgb = vec3(0.05, 0.035, 0.045);`);
    hatchShader(s);
    // Oben auf dem Kopf kein breiter Tuscherand, er sähe wie ein Ring aus
    s.fragmentShader = s.fragmentShader.replace('< 0.22) gl_FragColor', '< (vBind.y > 1.505 ? 0.06 : 0.22)) gl_FragColor');
  };
  m.customProgramCacheKey = () => `wear${worn}`;
  return m;
}

/* body: { pos (Ruhepose), nrm, idx, joints, weights }, shaped: verformte Positionen, z: Zonen
   dist(v) > 0 heißt "gehört zum Teil"; lift = Abstand zur Haut (Zahl oder Funktion je Punkt) */
export function makeWear({ body, shaped, zones: z, skeleton, figure }) {
  const count = body.pos.length / 3;
  const verts = Array.from({ length: count }, (_, i) => ({
    x: body.pos[i * 3], y: body.pos[i * 3 + 1], z: body.pos[i * 3 + 2], arm: z.arm[i], leg: z.leg[i], t: z.armT[i], side: z.side[i]
  }));
  return function wear(dist, lift, color, worn = true) {
    const d = verts.map(dist), map = new Int32Array(count).fill(-1), used = [], idx = [];
    for (let f = 0; f < body.idx.length; f += 3) {
      const tri = [body.idx[f], body.idx[f + 1], body.idx[f + 2]];
      if (!tri.some(i => d[i] > 0)) continue;
      tri.forEach(i => { if (map[i] < 0) { map[i] = used.length; used.push(i); } idx.push(map[i]); });
    }
    if (!idx.length) return null;
    const pos = new Float32Array(used.length * 3), nrm = new Float32Array(used.length * 3), bind = new Float32Array(used.length * 3);
    const edge = new Float32Array(used.length), ji = new Uint16Array(used.length * 4), jw = new Float32Array(used.length * 4);
    used.forEach((i, n) => {
      for (let k = 0; k < 3; k++) {
        nrm[n * 3 + k] = body.nrm[i * 3 + k]; bind[n * 3 + k] = body.pos[i * 3 + k];
        pos[n * 3 + k] = shaped[i * 3 + k] + body.nrm[i * 3 + k] * (typeof lift === 'function' ? lift(verts[i]) : lift);
      }
      edge[n] = d[i];
      for (let k = 0; k < 4; k++) { ji[n * 4 + k] = body.joints[i * 4 + k]; jw[n * 4 + k] = body.weights[i * 4 + k]; }
    });
    const geo = new THREE.BufferGeometry();
    [['position', pos, 3], ['normal', nrm, 3], ['bindPos', bind, 3], ['edge', edge, 1], ['skinIndex', ji, 4], ['skinWeight', jw, 4]]
      .forEach(([name, data, size]) => geo.setAttribute(name, new THREE.BufferAttribute(data, size)));
    geo.setIndex(idx);
    const mesh = new THREE.SkinnedMesh(geo, pieceMaterial(color, worn));
    figure.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false; mesh.castShadow = true;
    return mesh;
  };
}
