import { W, H, ease, mix } from "./paper-light.js";
import { mounts } from "./mounts.js";

export function surface(w,h){
  const c=document.createElement("canvas");c.width=w;c.height=h;return c;
}
const landmarks=[[],[0,1,5],[0,1,2],[0,2,3],[0,1],[0,1,2],[0,1,3],[8,9],[0,1,2,11]];
export function loadSets(scenes,load){
  for(const [i,s] of scenes.entries()){
    s.mounts=mounts[i];
    s.preTime=[0,.48,.44,.46,.46,.47,.52,.51,.48][i];
    s.landmarks=new Set(landmarks[i].map(n=>s.mounts[n]));
    const actors=new Set(subjects[i].map(n=>s.mounts[n]));
    s.nearCuts=s.mounts.filter(m=>actors.has(m)&&!s.landmarks.has(m));
    s.farCuts=s.mounts.filter(m=>!s.nearCuts.includes(m));
    s.cut=load('../pieces/'+(i+1)+'-cut',im=>{
      const shadow=surface(Math.ceil(im.width/3),Math.ceil(im.height/3)),p=shadow.getContext("2d");
      p.drawImage(im,0,0,im.width/3,im.height/3);p.globalCompositeOperation="source-in";
      p.fillStyle="#211723";p.fillRect(0,0,im.width,im.height);
      s.cutShadow=shadow;
    });
    s.back=load('../pieces/'+(i+1)+'-back');
    s.stock=load('../pieces/'+(i+1)+'-stock');
    s.settled=Math.max(...s.mounts.map(m=>m.enter[1]));
  }
}
function drawCuts(pen,s,t,layers){
    for(const p of layers){
      const lead=s.preTime*(s.landmarks.has(p)?1:.76);
      const clock=t<0 ? Math.max(0,t+lead) : lead+t*(1-lead/s.finish);
      const u=ease(p.enter[0],p.enter[1],clock);
      if(!u)continue;
      const lift=1-u, [x,y]=p.xy,[w,h]=p.size,[dx,dy,r]=p.move;
      const [sx,sy]=p.uv;
      pen.save();pen.translate(x+w/2+dx*lift,y+h/2+dy*lift);
      pen.rotate(r*lift*Math.PI/180);pen.scale(1+.075*lift,1+.075*lift);
      const visibility=ease(0,.19,u);
      if(lift>.005){
        pen.globalAlpha=visibility*mix(.13,.4,Math.sin(Math.PI*u));
        pen.drawImage(s.cutShadow,sx/3,sy/3,w/3,h/3,-w/2+lift*12,-h/2+lift*17,w,h);
      }
      pen.globalAlpha=visibility;
      pen.drawImage(s.cut,sx,sy,w,h,-w/2,-h/2,w,h);pen.restore();
    }
}
export function drawEntrance(pen,s,t,layers){
  if(s.cutShadow)drawCuts(pen,s,t,layers);
}
export function makeAssembly(scale=1){
  const sheet=surface(Math.round(W*scale),Math.round(H*scale)),pen=sheet.getContext("2d");
  pen.scale(sheet.width/W,sheet.height/H);
  return (s,t)=>{
    if(t>=s.settled) return s.art;
    pen.fillStyle='#25252e';pen.fillRect(0,0,W,H);
    if(s.back.naturalWidth)pen.drawImage(s.back,0,0,W,H);
    else if(s.stock.naturalWidth)pen.drawImage(s.stock,0,0,W,H);
    if(!s.cutShadow)return sheet;
    drawCuts(pen,s,t,s.mounts);
    return sheet;
  };
}

// Pixels on these mounts belong to the characters and their symbolic gestures.
// Everything else can stay in the far landscape as the camera leaves.
const subjects=[
  [0,1,4,5,7,9],[3,4,7,8,9,10],[4,5,6,7,9],[4,5,6,7,8],
  [3,6,7,8,9,10,11,12],[4,5,6,7,8,9,10,11],[4,5,6,7,8,9,10,11],
  [1,2,3,4,5,6,7,8,9],[4,5,6,7,8,9,11]
];
export function splitDepth(s,depthCache){
  if(depthCache.has(s))return depthCache.get(s);
  if(!s.art.naturalWidth||!s.back.naturalWidth||!s.cutShadow)return null;
  const mask=surface(W,H),p=mask.getContext("2d");
  for(const idx of subjects[s.index]){
    const cut=s.mounts[idx],[x,y]=cut.xy,[w,h]=cut.size;
    p.drawImage(s.cut,...cut.uv,w,h,x,y,w,h);
  }
  const back=surface(W,H),ground=back.getContext("2d");
  ground.drawImage(s.art,0,0);ground.globalCompositeOperation="destination-out";ground.drawImage(mask,0,0);
  ground.globalCompositeOperation="destination-over";ground.drawImage(s.back,0,0);
  const depth={mask,back};depthCache.set(s,depth);
  if(depthCache.size>2){
    const oldest=depthCache.keys().next().value;
    const layer=depthCache.get(oldest);
    layer.mask.width=layer.back.width=0;
    depthCache.delete(oldest);
  }
  return depth;
}

