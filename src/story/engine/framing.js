import { W,H,ease,mix,clamp } from "./paper-light.js";
import { localTip,onPath,release } from "./path.js";

// Width of the finished portrait shot, focal point, and vertical position.
// Wide gestures occupy their own paper opening. Close-ups can extend to the edges.
const portrait=[
  [594,800,.45],[706,415,.48],[737,435,.47],[492,860,.43],
  [618,530,.44],[500,850,.43],[705,528,.46],[474,760,.45],[537,880,.46]
];
function followInside(aim,tip,span,full){
  const safe=clamp(aim,tip-span*.44,tip+span*.44);
  return clamp(safe,span*.5,full-span*.5);
}
export function framing(s,t,v){
  const {width:w,height:h}=v,tip=localTip(s,t),row=portrait[s.index];
  const follow=(1-ease(.02,.73,t))*.68;
  if(!v.portrait){
    const k=Math.max(w/(W-4),h/(H-4))*(1+.14*(1-ease(.05,.76,t)));
    const cx=followInside(mix(s.focus[0],tip.x,follow*.62),tip.x,w/k,W);
    const cy=followInside(mix(s.focus[1],tip.y,follow*.45),tip.y,h/k,H);
    return {index:s.index,w,h,portrait:false,k,left:w/2-cx*k,top:h/2-cy*k,center:[cx,cy]};
  }
  const span=row[1]*(1-.10*(1-ease(.03,.70,t))),k=w/span;
  const cx=followInside(mix(row[0],tip.x,follow),tip.x,span,W);
  const cy=mix(250,tip.y,follow*.19);
  return {index:s.index,w,h,portrait:true,k,left:w/2-cx*k,top:h*row[2]-cy*k,center:[cx,cy]};
}
export const project=(r,p)=>({x:r.left+p.x*r.k,y:r.top+p.y*r.k});
export function projectPlate(ctx,plate,r){
  ctx.drawImage(plate,r.left,r.top,W*r.k,H*r.k);
}

// Camera translations below are in screen pixels; every piece of scenery and
// every stitch shares the same world-to-screen projection.
export function worldRig(s,r){
  return {k:r.k,left:r.left-s.origin[0]*r.k,top:r.top-s.origin[1]*r.k};
}
export function travelRig(s,next,u,v){
  const a=framing(s,release,v),b=framing(next,0,v);
  const start=worldRig(s,a),end=worldRig(next,b);
  const pan=ease(0,1,u);
  const k=Math.exp(mix(Math.log(a.k),Math.log(b.k),pan))*(1-.07*Math.sin(Math.PI*u)**2);
  // Pan the lens between the two sets. The thread is free to cross the frame.
  const left=v.width/2-k*mix((v.width/2-start.left)/start.k,(v.width/2-end.left)/end.k,pan);
  const top=v.height/2-k*mix((v.height/2-start.top)/start.k,(v.height/2-end.top)/end.k,pan);
  const point=onPath(s.bridge,u),dot=project({left,top,k},point);
  const first=project(a,localTip(s,release)),last=project(b,localTip(next,0));
  const x=clamp(dot.x,Math.min(first.x,last.x,v.width*.07),Math.max(first.x,last.x,v.width*.93));
  const y=clamp(dot.y,Math.min(first.y,last.y,v.height*.07),Math.max(first.y,last.y,v.height*.93));
  return {k,left:left+x-dot.x,top:top+y-dot.y};
}
