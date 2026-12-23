import * as THREE from 'three';

export const wind = {
  time: { value: 0 },
  walker: { value: new THREE.Vector2(1e4, 1e4) },
};

const NOISE = `
float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

export function groundMaterial(color: number, patch: number, furrows = 0): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ color });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float patchy = gNoise(vGround * 0.22) * 0.65 + gNoise(vGround * 1.1) * 0.35 - 0.5;
        diffuseColor.rgb *= 1.0 + patchy * ${patch.toFixed(3)};
        diffuseColor.rgb *= 1.0 - ${furrows.toFixed(3)} * smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(vGround.y * 9.8));`,
      );
  };
  mat.customProgramCacheKey = () => `ground-${patch}-${furrows}`;
  return mat;
}

export function plantMaterial(sway: number): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.time;
    shader.uniforms.uWalker = wind.walker;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec2 uWalker;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
        mat3 basis = mat3(instanceMatrix);
        vec2 root = (instanceMatrix * vec4(position.x, 0.0, position.z, 1.0)).xz;
        float bend = position.y * position.y;
        float gust = sin(uTime * 1.7 + root.x * 0.35 + root.y * 0.22) * 0.7 + sin(uTime * 3.9 + root.x * 1.3 - root.y * 0.9) * 0.3;
        vec2 away = root - uWalker;
        float gap = length(away);
        vec2 lean = vec2(gust, gust * 0.45) * ${sway.toFixed(3)} + away / max(gap, 0.2) * smoothstep(1.35, 0.25, gap) * 0.42;
        vec3 push = vec3(lean.x, -dot(lean, lean) * 0.5, lean.y) * min(bend, 1.6);
        transformed += (transpose(basis) * push) / max(vec3(dot(basis[0], basis[0]), dot(basis[1], basis[1]), dot(basis[2], basis[2])), 1e-4);
        #endif`,
      );
    // Leaves are single-sided cards; flipping the normal would turn half of them black.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
    );
  };
  mat.customProgramCacheKey = () => `plant-${sway}`;
  return mat;
}

export function flatRect(w: number, d: number, r: number): THREE.BufferGeometry {
  const x = w / 2;
  const y = d / 2;
  const c = Math.min(r, x, y);
  const shape = new THREE.Shape();
  shape.moveTo(-x + c, -y);
  shape.lineTo(x - c, -y);
  shape.quadraticCurveTo(x, -y, x, -y + c);
  shape.lineTo(x, y - c);
  shape.quadraticCurveTo(x, y, x - c, y);
  shape.lineTo(-x + c, y);
  shape.quadraticCurveTo(-x, y, -x, y - c);
  shape.lineTo(-x, -y + c);
  shape.quadraticCurveTo(-x, -y, -x + c, -y);
  const geo = new THREE.ShapeGeometry(shape, 6);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
