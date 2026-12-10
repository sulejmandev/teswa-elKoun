import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { bend, clamp, ease, mix } from "./paper-light.js";
gsap.registerPlugin(DrawSVGPlugin);
let ruler;
export const release=.79;

export function sample(d) {
  ruler ??= document.createElementNS("http://www.w3.org/2000/svg","path");
  ruler.setAttribute("d",d);
  const length=DrawSVGPlugin.getLength(ruler);
  const count=Math.max(1,Math.ceil(length/2.3));
  const points=Array.from({length:count+1},(_,i)=>{
    const p=ruler.getPointAtLength(length*i/count);
    return {x:p.x,y:p.y};
  });
  return {points,count,length,first:points[0],last:points[count]};
}
function blend(a,b,t){return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)};}
export function onPath(path,t){
  const n=clamp(t)*path.count, i=Math.min(Math.floor(n),path.count-1);
  return blend(path.points[i],path.points[i+1],n-i);
}
export function globalPoint(scene,p){return {x:scene.origin[0]+p.x,y:scene.origin[1]+p.y};}
export function acting(scene,t){return ease(scene.act[0],scene.act[1],t);}
export function localTip(scene,t) {
  const p=t<scene.contact ? onPath(scene.enter,t/scene.contact) :
    onPath(scene.symbol,(t-scene.contact)/(scene.finish-scene.contact));
  return bend(scene,p,acting(scene,t));
}

export function prepareRoutes(scenes){
  for(const [index,scene] of scenes.entries()){
    scene.finish=index===scenes.length-1?1:release;
    scene.enter=sample(scene.approach);scene.symbol=sample(scene.trace);
    const pins=[],offsets=[];
    for(let i=0;i<4;i++){
      const [x,y,w,h,dx,dy]=scene.handles[i]||[0,0,1,1,0,0];
      pins.push(x,y,w,h);offsets.push(dx,dy);
    }
    scene.pins=new Float32Array(pins);scene.offsets=new Float32Array(offsets);
  }
  scenes.slice(0,-1).forEach((s,i)=>{
    const next=scenes[i+1];
    const a=globalPoint(s,localTip(s,release)), b=globalPoint(next,localTip(next,0));
    const span=Math.hypot(b.x-a.x,b.y-a.y);
    const direction={x:(b.x-a.x)/span,y:(b.y-a.y)/span};
    const normal={x:-direction.y,y:direction.x};
    const middle=blend(a,b,.50);
    middle.x+=normal.x*s.turn;
    middle.y+=normal.y*s.turn;
    const leave=globalPoint(s,localTip(s,release-.001));
    const enter=globalPoint(next,localTip(next,.001));
    function handle(p,near,amount){
      const length=Math.hypot(p.x-near.x,p.y-near.y)||1;
      return {x:p.x+(p.x-near.x)/length*amount,y:p.y+(p.y-near.y)/length*amount};
    }
    const reach=Math.min(155,span*.13);
    const c1=handle(a,leave,reach),c2=handle(b,enter,reach);
    const arm=span*.165;
    s.bridge=sample(`M ${a.x} ${a.y}
      C ${c1.x} ${c1.y} ${middle.x-direction.x*arm} ${middle.y-direction.y*arm} ${middle.x} ${middle.y}
      C ${middle.x+direction.x*arm} ${middle.y+direction.y*arm} ${c2.x} ${c2.y} ${b.x} ${b.y}`);
    s.bridge.whole=visibleStroke(s.bridge,1,null,1);
    const xs=s.bridge.points.map(p=>p.x),ys=s.bridge.points.map(p=>p.y);
    s.bridge.bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  });
}

export function visibleStroke(path,t,scene,pose){
  const line=new Path2D();
  const end=clamp(t)*path.count;
  function append(p,first){
    const q=scene?bend(scene,p,pose):p;
    if(first) line.moveTo(q.x,q.y); else line.lineTo(q.x,q.y);
  }
  for(let j=0;j<=Math.floor(end);j++) append(path.points[j],j===0);
  if(end<path.count) append(onPath(path,t),false);
  return line;
}

export function shotAt(scenes,position) {
  const i=Math.min(scenes.length-1,Math.floor(position)),scene=scenes[i],t=position-i;
  const transit=scene.bridge?clamp((t-release)/(1-release)):0;
  const point=transit?onPath(scene.bridge,transit):globalPoint(scene,localTip(scene,t));
  return {i,scene,t,point,transit};
}

