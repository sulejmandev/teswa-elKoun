import { W,H,ease,clamp,mix,rgb } from "./paper-light.js";
import { surface } from "./assembly.js";

// Original cuttings that extend each stage into the upper and lower mobile field.
// Each placement is an anchor, scale and turn on the portrait sheet.
const settings=[
  [[7,.10,.04,.86,-.08],[3,.65,.88,1.65,.02],[8,.05,1.02,.68,-.12]],
  [[0,.45,.04,1.12,-.05],[5,.07,.13,.33,-.03],[6,.90,1,.75,-.12]],
  [[7,.19,.06,1.16,-.14],[1,.58,.89,1.52,0],[8,-.03,.98,.83,-.16]],
  [[3,.44,.03,1.06,-.07],[2,.51,.16,1.24,.03],[8,.55,1.01,1.46,.012]],
  [[2,.42,.03,1.07,.07],[5,.23,.97,1.23,-.1],[4,.97,.89,.64,-.11]],
  [[0,.09,.24,.83,.07],[1,.93,.19,.91,-.06],[3,.49,.83,1.91,.015],[12,.48,1.00,1.62,-.04]],
  [[3,.34,.04,1.24,-.05],[1,.46,.92,1.86,.04]],
  [[8,-.04,.055,.89,-.25],[9,.68,1.0,1.53,-.22]],
  [[11,.16,.07,1.03,-.08],[2,.52,.87,1.68,.035],[10,.06,.97,.77,-.16]]
];
function artCut(ctx,s,index,box,phase,alpha){
  const part=s.mounts[index];
  if(!part||!s.cutShadow)return;
  const [x,y,width,angle]=box,[sw,sh]=part.size,[sx,sy]=part.uv;
  const u=ease(part.enter[0]-.11,part.enter[1]+.04,phase);
  if(u===0)return;
  const h=width*sh/sw;
  ctx.save();ctx.translate(x+(1-u)*.13*width*(x<width*.5?-1:1),y+(1-u)*h*.42);
  ctx.rotate(angle+(1-u)*.12);
  ctx.globalAlpha=ease(0,.25,u)*alpha*.27;
  ctx.drawImage(s.cutShadow,sx/3,sy/3,sw/3,sh/3,-width/2+3,-h/2+6,width,h);
  ctx.globalAlpha=ease(0,.25,u)*alpha;ctx.drawImage(s.cut,sx,sy,sw,sh,-width/2,-h/2,width,h);
  ctx.restore();
}
// Scenic details are taken from the original set, away from faces and symbols.
// Their natural aspect ratio is preserved in the part of the page beyond the subject.
const extensions=[
  [[420,4,215,123],[445,381,400,118]],
  [[132,2,355,154],[12,312,270,188]],
  [[41,19,367,185],[110,345,239,155]],
  [[283,0,403,166],[317,178,339,126]],
  [[324,2,339,108],[106,350,378,150]],
  [[320,0,358,108],[0,357,221,143]],
  [[68,0,319,77],[458,198,110,137]],
  [[19,2,271,140],[765,368,235,132]],
  [[372,0,344,125],[4,269,334,231]]
];
function extension(ctx,art,rect,w,y,h,phase,isTop){
  if(h<=0||!art.naturalWidth)return;
  const [x,v,sw,sh]=rect,u=ease(-.12,.65,phase);
  const scale=Math.max(w/sw,h/sh)*(1.04+.075*(1-u));
  const cw=w/scale,ch=h/scale;
  ctx.save();ctx.globalAlpha=.48+.52*u;
  ctx.drawImage(art,x+(sw-cw)*(.38+.17*u),v+(sh-ch)*(isTop?.36:.64),cw,ch,0,y,w,h);
  ctx.restore();
}
export function makePortrait(){
  const mask=surface(W,H),p=mask.getContext("2d");
  // Soft fibers at a deckle vary along the complete width. There is no rectangular inset.
  const edge=(x,seed)=>7+7*Math.sin(x*.009+seed)+3*Math.sin(x*.027+seed)+2*Math.sin(x*.2+seed);
  for(let x=0;x<W;x+=2){
    const a=clamp(edge(x,.8),0,22),b=clamp(edge(x,5),0,22);
    const g=p.createLinearGradient(0,0,0,H);g.addColorStop(0,"transparent");
    g.addColorStop((a+.8)/H,"transparent");g.addColorStop((a+25)/H,"black");
    g.addColorStop(1-(b+25)/H,"black");g.addColorStop(1-(b+.8)/H,"transparent");g.addColorStop(1,"transparent");
    p.fillStyle=g;p.fillRect(x,0,2,H);
  }
  return {mask,ground(ctx,s,rig,phase){
    const {w,h}=rig;
    if(s.stock.naturalWidth)ctx.drawImage(s.stock,0,0,w,h);
    const top=Math.max(0,rig.top+38*rig.k),bottom=Math.min(h,rig.top+(H-39)*rig.k);
    extension(ctx,s.art,extensions[s.index][0],w,0,top,phase,true);
    extension(ctx,s.art,extensions[s.index][1],w,bottom,h-bottom,phase,false);
    const illumination=ease(.02,.72,phase);
    const shade=ctx.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,rgb([16,18,28],.18+.15*(1-illumination)));
    shade.addColorStop(.5,rgb(s.ink,.075*illumination));
    shade.addColorStop(1,rgb([17,16,28],.34));ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    for(const [index,x,y,k,turn] of settings[s.index]){
      // Perimeter silhouettes overlap the edge of the scenery, never a face.
      if(y>.85 && index!==12 && s.index!==4 && s.index!==8)continue;
      artCut(ctx,s,index,[x*w,y*h,k*w,turn],phase,mix(.62,.86,illumination));
    }
  }};
}
