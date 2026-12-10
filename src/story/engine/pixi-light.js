import { Mesh, MeshGeometry, Shader, Texture, UniformGroup, autoDetectRenderer } from "pixi.js";
import { fragment } from "./paper-shader.js";

const vertex = `
attribute vec2 aPosition;
varying vec2 uv;
void main() {
  gl_Position = vec4(aPosition, 0., 1.);
  uv = vec2(aPosition.x * .5 + .5, .5 - aPosition.y * .5);
}`;

// The mesh is the whole registered 1000 × 500 sheet. Both the pigment and its
// relief map use the same reverse-displacement shader as the original paper film.
export async function createPaperPass(width, height) {
  const offscreen = typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'
    ? new OffscreenCanvas(width, height) : undefined;
  const options = {
    preference: "webgl", width, height, resolution: 1,
    antialias: false, backgroundAlpha: 1, manageImports: true,
  };
  // Some WebKit versions support 2D offscreen canvases but only expose WebGL on DOM canvases.
  const renderer = offscreen
    ? await autoDetectRenderer({ ...options, canvas: offscreen }).catch(() => autoDetectRenderer(options))
    : await autoDetectRenderer(options);
  if (!renderer.gl) {
    renderer.destroy(true);
    return null;
  }
  const values = new UniformGroup({
    pins: { value: new Float32Array(16), type: "mat4x4<f32>" },
    offsetX: { value: new Float32Array(4), type: "vec4<f32>" },
    offsetY: { value: new Float32Array(4), type: "vec4<f32>" },
    rest: { value: 0, type: "f32" },
    lamp: { value: new Float32Array(4), type: "vec4<f32>" },
    tint: { value: new Float32Array(3), type: "vec3<f32>" },
    warmth: { value: 0, type: "f32" },
  });
  const shader = Shader.from({
    gl: { name: "paper-relief", vertex, fragment },
    resources: { paperUniforms: values, art: Texture.WHITE.source, relief: Texture.WHITE.source },
  });
  const geometry = new MeshGeometry({
    positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
  const mesh = new Mesh({ geometry, shader });
  const textures = new Map();
  let frameBitmap;
  function textureFor(image) {
    let texture = textures.get(image);
    if (!texture) {
      texture = Texture.from(image, true);
      textures.set(image, texture);
      if (textures.size > 8) {
        const oldest = textures.keys().next().value;
        textures.get(oldest).destroy(true);
        textures.delete(oldest);
      }
    } else {
      textures.delete(image);
      textures.set(image, texture);
      if (image instanceof HTMLCanvasElement) texture.source.update();
    }
    return texture.source;
  }
  return {
    draw(scene, lamp, acting, pigment) {
      if (renderer.gl.isContextLost() || !scene.relief.naturalWidth) return null;
      const uniforms = values.uniforms;
      uniforms.pins.set(scene.pins);
      for (let i = 0; i < 4; i++) {
        uniforms.offsetX[i] = scene.offsets[2 * i];
        uniforms.offsetY[i] = scene.offsets[2 * i + 1];
      }
      uniforms.rest = 1 - acting;
      uniforms.lamp.set([lamp.x, lamp.y, lamp.power, lamp.radius]);
      uniforms.tint.set(scene.ink.map(channel => channel / 255));
      uniforms.warmth = lamp.warmth;
      shader.resources.art = textureFor(pigment);
      shader.resources.relief = textureFor(scene.relief);
      renderer.render(mesh);
      if (offscreen && renderer.canvas === offscreen) {
        frameBitmap?.close();
        frameBitmap = offscreen.transferToImageBitmap();
        return frameBitmap;
      }
      return renderer.canvas;
    },
    destroy() {
      frameBitmap?.close();
      mesh.destroy();
      geometry.destroy();
      shader.destroy();
      for (const texture of textures.values()) texture.destroy(true);
      textures.clear();
      renderer.destroy(true);
    },
  };
}
