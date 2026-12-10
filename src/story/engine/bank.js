import { clamp, ease, mix } from "./paper-light.js";
import { framing } from "./framing.js";
import { surface } from "./assembly.js";

// The painted distance moves slowly, while the figures, paper cuttings and
// stitches share the camera's world coordinates. There is no intermediate set.
export function makeBanks(stage,parts,entrance,revision){
  const cache=new Map();
  function scenery(scene,t,rig,v){
    const key=[scene.index,t,v.width,v.height,v.dpr||1,revision()].join("/");
    if(cache.has(key))return cache.get(key);
    const scale=Math.min(v.dpr||1,1.5,1900/Math.max(v.width,v.height));
    const ground=surface(Math.round(v.width*scale),Math.round(v.height*scale));
    const g=ground.getContext("2d");
    g.scale(ground.width/v.width,ground.height/v.height);
    stage(g,scene,t,rig,v,"background");
    let figure;
    if(t>0){
      const layer=parts(scene,t,rig,"subject");
      figure=surface(layer.width,layer.height);
      figure.getContext("2d").drawImage(layer,0,0);
    }
    const entry={ground,figure};
    cache.set(key,entry);
    while(cache.size>2)cache.delete(cache.keys().next().value);
    return entry;
  }
  function landscape(ctx,art,shiftX,shiftY,alpha,w,h){
    if(alpha<=0)return;
    const dx=clamp(shiftX,-w*.10,w*.10),dy=clamp(shiftY,-h*.06,h*.06);
    const zoom=1+2*Math.max(Math.abs(dx)/w,Math.abs(dy)/h);
    ctx.save();ctx.globalAlpha=alpha;
    ctx.drawImage(art,dx-(zoom-1)*w/2,dy-(zoom-1)*h/2,w*zoom,h*zoom);
    ctx.restore();
  }
  return function overlap(ctx,old,next,u,cam,v){
    const a=framing(old,old.finish,v),b=framing(next,0,v);
    const departing=scenery(old,old.finish,a,v),arriving=scenery(next,0,b,v);
    const ax=cam.left+old.origin[0]*cam.k,ay=cam.top+old.origin[1]*cam.k;
    const bx=cam.left+next.origin[0]*cam.k,by=cam.top+next.origin[1]*cam.k;
    landscape(ctx,departing.ground,(ax-a.left)*.15,(ay-a.top)*.13,1,v.width,v.height);
    landscape(ctx,arriving.ground,(bx-b.left)*.15,(by-b.top)*.13,ease(.055,.93,u),v.width,v.height);
    // These are the next scene's actual cuttings. Their mount clocks continue
    // across arrival, with the same positions and lighting on both sides.
    const phase=-next.preTime*(1-u);
    const {distant,nearby}=entrance(next,phase,b);
    const depth=mix(.50,1,ease(.18,.92,u));
    const k=mix(b.k,cam.k,depth);
    const x=mix(b.left,bx,depth),y=mix(b.top,by,depth);
    ctx.drawImage(distant,x,y,distant.width*k,distant.height*k);
    ctx.save();ctx.globalAlpha=1-ease(.55,.96,u);
    ctx.drawImage(departing.figure,ax,ay,departing.figure.width*cam.k,departing.figure.height*cam.k);
    ctx.restore();
    ctx.drawImage(nearby,x,y,nearby.width*k,nearby.height*k);
  };
}
