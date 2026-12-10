import { scenes as definitions } from "./world.js";
import { prepareRoutes } from "./path.js";
import { makeMaterial } from "./paper-light.js";
import { loadArt, createTheatre } from "./theatre.js";

export async function createRenderer(refresh, signal) {
  signal?.throwIfAborted();
  const scenes = definitions.map(scene => ({ ...scene }));
  prepareRoutes(scenes);
  const material = await makeMaterial();
  if (signal?.aborted) {
    material.destroy();
    signal.throwIfAborted();
  }

  const pending = [];
  const active = new Set();
  let revision = 0;
  let destroyed = false;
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
    img.src = url.href;
    return img;
  });
  const ready = Promise.all(pending).then(() => {});
  // Page owners can subscribe to readiness or use incremental paints.
  ready.catch(() => {});
  const draw = createTheatre(material, cast, () => revision);
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    signal?.removeEventListener("abort", destroy);
    for (const stop of active) stop();
    material.destroy();
  }
  signal?.addEventListener("abort", destroy, { once: true });
  return { scenes, draw, ready, destroy, get backend() { return material.backend; } };
}
