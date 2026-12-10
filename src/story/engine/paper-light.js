export const W = 1000, H = 500;
export const clamp = (v, lo=0, hi=1) => Math.max(lo, Math.min(hi, v));
export const mix = (a,b,t) => a + (b-a)*t;
export function ease(a,b,v) {
  const t=clamp((v-a)/(b-a));
  return t*t*(3-2*t);
}
export const rgb = (c,a) => `rgba(${c.join(",")},${clamp(a)})`;

// Handles are registered to real cut-paper edges. Both the light tip and the paper
// use this displacement, so a stroke on a lip or a fingertip stays attached.
export function bend(scene, point, acting) {
  let x=point.x, y=point.y;
  for (const [cx,cy,rx,ry,dx,dy] of scene.handles) {
    const u=(point.x-cx)/rx, v=(point.y-cy)/ry;
    const weight=Math.exp(-2*(u*u+v*v))*(1-acting);
    x+=dx*weight; y+=dy*weight;
  }
  return {x,y};
}

function lighting(scene, phase, tip) {
  const arrival=ease(-.13,.47,phase);
  const lift=ease(.25,.79,phase);
  return {
    x: tip.x + mix(-74,39,lift),
    y: tip.y - mix(24,109,lift),
    power: .27 + arrival*.37 + lift*.28 + (scene.index===0?0:.22*(1-ease(0,.58,phase))),
    radius: mix(139,327,arrival),
    warmth: .24 + lift*.76
  };
}

function texturedTriangle(ctx, art, a,b,c, A,B,C) {
  const det=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
  const xx=((B.x-A.x)*(c.y-a.y)-(C.x-A.x)*(b.y-a.y))/det;
  const xy=((C.x-A.x)*(b.x-a.x)-(B.x-A.x)*(c.x-a.x))/det;
  const yx=((B.y-A.y)*(c.y-a.y)-(C.y-A.y)*(b.y-a.y))/det;
  const yy=((C.y-A.y)*(b.x-a.x)-(B.y-A.y)*(c.x-a.x))/det;
  ctx.save();ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.lineTo(C.x,C.y);
  ctx.closePath();ctx.clip();ctx.transform(xx,yx,xy,yy,A.x-xx*a.x-xy*a.y,A.y-yx*a.x-yy*a.y);
  ctx.drawImage(art,0,0,W,H);ctx.restore();
}

function fallback(ctx,scene,lamp,acting,pigment) {
  ctx.drawImage(pigment,0,0,W,H);
  if(acting<.999) {
    const step=32;
    for(let y=0;y<H;y+=step) for(let x=0;x<W;x+=step) {
      const a={x,y}, b={x:x+step,y}, c={x,y:y+step}, d={x:x+step,y:y+step};
      const A=bend(scene,a,acting),B=bend(scene,b,acting),C=bend(scene,c,acting),D=bend(scene,d,acting);
      if(Math.abs(A.x-x)+Math.abs(A.y-y)+Math.abs(D.x-d.x)+Math.abs(D.y-d.y)<.5) continue;
      texturedTriangle(ctx,pigment,a,b,c,A,B,C);
      texturedTriangle(ctx,pigment,b,d,c,B,D,C);
    }
  }
  ctx.globalCompositeOperation="multiply";
  const gradient=ctx.createRadialGradient(lamp.x,lamp.y,0,lamp.x,lamp.y,lamp.radius*1.48);
  const shade=Math.round(42+lamp.power*172);
  gradient.addColorStop(0,"#fff4df");
  gradient.addColorStop(1,`rgb(${shade-12},${shade-9},${shade+9})`);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  ctx.globalCompositeOperation="screen";
  const light=ctx.createRadialGradient(lamp.x,lamp.y,0,lamp.x,lamp.y,lamp.radius);
  light.addColorStop(0,rgb(scene.ink,.06+lamp.warmth*.10));light.addColorStop(1,rgb(scene.ink,0));
  ctx.fillStyle=light;ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation="source-over";
}

export function makeMaterial(pixelScale = 1) {
  const surface = document.createElement("canvas");
  surface.width = Math.round(W * pixelScale);
  surface.height = Math.round(H * pixelScale);
  const ctx = surface.getContext("2d");
  ctx.scale(surface.width / W, surface.height / H);
  let gpu, disposed = false;
  // The first swipe can use the Canvas renderer while the GPU module and pipeline warm up.
  const ready = import("./pixi-light.js")
    .then(({ createPaperPass }) => disposed ? null : createPaperPass(surface.width, surface.height))
    .then(pass => {
      if (disposed) pass?.destroy();
      else gpu = pass;
    })
    .catch(() => { /* Keep the Canvas 2D material. */ });
  return {
    ready,
    get backend() { return gpu ? "pixi-webgl" : "canvas2d"; },
    destroy() { disposed = true; gpu?.destroy(); gpu = null; },
    paint(scene, phase, tip, acting, pigment) {
      const lamp = lighting(scene, phase, tip);
      let lit;
      if (gpu) {
        try {
          lit = gpu.draw(scene, lamp, acting, pigment);
        } catch (error) {
          console.warn("Paper lighting switched to Canvas 2D.", error);
          gpu.destroy();
          gpu = null;
        }
      }
      if (lit) return { surface: lit, lamp };
      fallback(ctx, scene, lamp, acting, pigment);
      return { surface, lamp };
    },
  };
}


