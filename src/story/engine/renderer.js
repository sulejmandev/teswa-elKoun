import { scenes as definitions } from "./world.js";
import { prepareRoutes } from "./path.js";
import { makeMaterial } from "./paper-light.js";
import { loadArt, createTheatre } from "./theatre.js";

export async function createRenderer(refresh, signal, { materialScale = 1, streamScenes = false } = {}) {
  signal?.throwIfAborted();
  const scenes = definitions.map(scene => ({ ...scene }));
  prepareRoutes(scenes);
  const material = makeMaterial(materialScale);
  const active = new Set();
  const deferred = new Map();
  let revision = 0;
  let destroyed = false;
  const pending = [material.ready.then(() => {
    if (!destroyed) { revision++; refresh(); }
  })];
  const cast = loadArt(scenes, (name, onload) => {
    const img = new Image();
    const url = new URL(`/paper/${name}.webp`, window.location.origin);
    const loaded = new Promise((resolve, reject) => {
      const stop = () => {
        img.onload = img.onerror = null;
        active.delete(stop);
        resolve();
      };
      active.add(stop);
      img.onload = () => {
        try {
          onload?.(img);
          revision++;
          refresh();
        } catch (error) {
          reject(error);
        } finally {
          stop();
        }
      };
      img.onerror = () => {
        reject(new Error(`Could not load story artwork ${url.pathname}`));
        stop();
      };
    });
    pending.push(loaded);
    if (streamScenes) deferred.set(img, url.href);
    else img.src = url.href;
    return img;
  });
  const ready = Promise.all(pending).then(() => {});
  // Page owners can subscribe to readiness or use incremental paints.
  ready.catch(() => {});
  const requested = new Set();
  function requestScene(scene) {
    if (!scene || requested.has(scene)) return;
    requested.add(scene);
    const props = scene.props.map(([name]) => cast.get(name).art);
    for (const image of [scene.art, scene.back, scene.cut, scene.stock, scene.relief, ...props]) {
      const url = deferred.get(image);
      if (!url) continue;
      deferred.delete(image);
      image.src = url;
    }
  }
  const render = createTheatre(material, cast, () => revision, materialScale);
  let closing;
  function draw(ctx, scenes, frame, view, showTip) {
    if (streamScenes) {
      requestScene(frame.scene);
      if (frame.t > .18) requestScene(scenes[frame.i + 1]);
      if (frame.t < .2) requestScene(scenes[frame.i - 1]);
    }
    // During the signature only the letters move. Reuse the finished balcony.
    if (showTip === false && frame.i === scenes.length - 1 && frame.t === 1) {
      if (closing?.view === view && closing.revision === revision) {
        ctx.drawImage(closing.canvas, 0, 0, view.width, view.height);
        return closing.camera;
      }
      const camera = render(ctx, scenes, frame, view, false);
      const canvas = document.createElement("canvas");
      canvas.width = ctx.canvas.width;
      canvas.height = ctx.canvas.height;
      canvas.getContext("2d").drawImage(ctx.canvas, 0, 0);
      closing = { canvas, camera, view, revision };
      return camera;
    }
    closing = undefined;
    return render(ctx, scenes, frame, view, showTip);
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    signal?.removeEventListener("abort", destroy);
    for (const stop of active) stop();
    deferred.clear();
    material.destroy();
  }
  signal?.addEventListener("abort", destroy, { once: true });
  return { scenes, draw, ready, destroy, get backend() { return material.backend; } };
}
