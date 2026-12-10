import { W, H, clamp, ease, mix, rgb } from "./paper-light.js";
import { acting, localTip, visibleStroke } from "./path.js";
import { framing, project, projectPlate, travelRig, worldRig } from "./framing.js";
import { makeBanks } from "./bank.js";
import { makePortrait } from "./portrait.js";
import { loadSets,makeAssembly,splitDepth,drawEntrance } from "./assembly.js";

function surface(w,h){
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;return canvas;
}
function tinted(image,color,padding=0,blur=0){
  const canvas=surface(image.width+padding*2,image.height+padding*2);
  const pen=canvas.getContext("2d");
  if(blur) pen.filter=`blur(${blur}px)`;
  pen.drawImage(image,padding,padding);pen.filter="none";
  pen.globalCompositeOperation="source-in";pen.fillStyle=color;pen.fillRect(0,0,canvas.width,canvas.height);
  return canvas;
}
export function loadArt(scenes,asset){
  const cast=new Map();
  scenes.forEach((scene,i)=>{
    scene.index=i;
    scene.art=asset(i+1);scene.relief=asset(`${i+1}-relief`);
    scene.props.forEach(([name])=>{
      if(cast.has(name))return;
      const prop={};
      cast.set(name,prop);
      prop.art=asset(name,img=>{
        prop.shadow=tinted(img,"#201528",8,3.3);
        prop.shade=tinted(img,"#0b1225");
        prop.rim=tinted(img,"#ffdb9b");
        const pen=prop.rim.getContext("2d");
        pen.globalCompositeOperation="destination-out";pen.drawImage(img,2,2);
      });
    });
  });
  loadSets(scenes,asset);
  return cast;
}

export function silk(pen,path,ink,power,unit){
  if(power<.005)return;
  pen.save();pen.globalAlpha*=power;pen.lineCap="round";pen.lineJoin="round";
  // Dyed plies, a sunlit ridge and short oblique stitches on one continuous cord.
  for(const [width,color] of [[4.45,"#523535"],[3.45,"#ba8050"],[2.0,rgb(ink.map((v,i)=>Math.round(mix(v,[223,167,96][i],.45))),1)]]){
    pen.lineWidth=width*unit;pen.strokeStyle=color;pen.stroke(path);
  }
  pen.lineCap="butt";pen.setLineDash([1.05*unit,4.15*unit]);
  pen.lineWidth=2.05*unit;pen.strokeStyle="#ae794e";pen.stroke(path);
  pen.lineDashOffset=1.25*unit;pen.lineWidth=.72*unit;pen.strokeStyle="#ffe5ae";pen.stroke(path);
  pen.restore();
}
function foreground(scene,cast,camera,lamp,phase){
  const cx=camera.x-scene.origin[0], cy=camera.y-scene.origin[1];
  const u=ease(-.1,.91,phase);
  return scene.props.flatMap(([name,x,y,width,rotation,depth],i)=>{
    const prop=cast.get(name);
    if(!prop?.shadow)return [];
    let px=x+(scene.focus[0]-cx)*depth*.21;
    let py=y+(scene.focus[1]-cy)*depth*.14;
    let angle=rotation+(u-.5)*depth*(i%2?-.19:.23);
    if(name==="feather"){px+=Math.sin(u*4+i)*45;py+=u*48;angle+=u*1.1;}
    if(name==="lantern") angle+=Math.sin(u*5+i)*.09;
    const dx=(mix(-60,38,u)+(px-lamp.x)*.082)*depth;
    const dy=(mix(135,43,u)+(py-lamp.y)*.048)*depth;
    const settle=ease(.055+i*.07,.51+i*.065,phase),lift=1-settle;
    if(!settle)return [];
    px+=lift*(x<500?-57:63);py+=lift*(y<250?-46:42);angle+=lift*(x<500?.23:-.28);
    return [{prop,px,py,visibility:ease(0,.20,settle),width,height:width*prop.art.height/prop.art.width,angle,dx,dy,depth}];
  });
}
function propImage(pen,p,img,dx=0,dy=0){
  pen.save();pen.translate(p.px+dx,p.py+dy);pen.rotate(p.angle);
  pen.drawImage(img,-p.width/2,-p.height/2,p.width,p.height);pen.restore();
}
function shadeProps(pen,items,phase){
  for(const p of items) {
    pen.globalAlpha=p.visibility*(.11+.12*ease(0,.63,phase));
    propImage(pen,p,p.prop.shadow,p.dx*1.12+1.9,p.dy*1.09+4);
    pen.globalAlpha=p.visibility*(.17+.18*ease(.08,.69,phase));
    propImage(pen,p,p.prop.shadow,p.dx,p.dy);
  }
  pen.globalAlpha=1;
}
function showProps(pen,items,lamp){
  for(const p of items){
    pen.globalAlpha=p.visibility;propImage(pen,p,p.prop.art);
    const falloff=Math.exp(-Math.hypot(p.px-lamp.x,p.py-lamp.y)/lamp.radius);
    pen.globalAlpha=p.visibility*clamp(.69-lamp.power*.40-falloff*.28);
    propImage(pen,p,p.prop.shade);
    pen.globalAlpha=p.visibility*falloff*.71;
    propImage(pen,p,p.prop.rim);
    pen.globalAlpha=1;
  }
}
function floatPaper(pen,scene,phase){
  const u=ease(.06,.93,phase);
  const petal=[2,4,8].includes(scene.index);
  const count=petal?11:scene.index===0?28:7;
  for(let i=0;i<count;i++){
    const n=(i*.61803398875+scene.index*.173)%1;
    const seed=(Math.sin(i*72.21+scene.index*1.37)*5342)%1;
    const x=n*1140-70+Math.sin(u*2.9+i)*29;
    const y=Math.abs(seed)*H-26+(petal?68:-25)*u;
    if(petal){
      pen.save();pen.translate(x,y);pen.rotate(n*5+u*2.6);
      pen.scale(1,.50+.28*Math.sin(i+u*4));
      pen.fillStyle=rgb(i%2?[193,116,107]:[229,165,137],.62);
      const s=3+n*6;pen.beginPath();pen.moveTo(-s,0);pen.quadraticCurveTo(-s*.2,-s,s,0);
      pen.quadraticCurveTo(s*.25,s*.85,-s,0);pen.fill();pen.restore();
    }else{
      const size=.7+n*1.4;
      pen.fillStyle=rgb(scene.ink,.27+n*.4);pen.beginPath();pen.arc(x,y,size,0,Math.PI*2);pen.fill();
    }
  }
}
export function tipKnot(ctx,p,charge,ink){
  ctx.save();
  if(charge<1){
    ctx.fillStyle=rgb([248,240,232],.43+.45*charge);ctx.beginPath();
    ctx.arc(p.x,p.y,1.25+charge,0,Math.PI*2);ctx.fill();
  }
  if(charge>.005){
    ctx.globalAlpha=charge;
    ctx.translate(p.x,p.y);ctx.rotate(-.51);
    ctx.fillStyle="#432e32";ctx.beginPath();ctx.ellipse(0,.4,4.4,3.4,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=rgb(ink,1);ctx.beginPath();ctx.ellipse(-.35,-.4,3.25,2.15,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#966249";ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-1.7,1.2);ctx.lineTo(.45,-2);ctx.stroke();
  }
  ctx.restore();
}

export function createTheatre(material,cast,getRevision,scale=1){
  const width=Math.round(W*scale),height=Math.round(H*scale);
  const sheet=surface(width,height), pen=sheet.getContext("2d"), assemble=makeAssembly(scale),portrait=makePortrait();
  const depthCache=new Map();
  const silhouette=surface(width,height),cutPen=silhouette.getContext("2d");
  pen.scale(width/W,height/H);
  cutPen.scale(width/W,height/H);
  function parts(scene,phase,rig,kind){
    pen.clearRect(0,0,W,H);
    if(!scene.art.naturalWidth)return sheet;
    const pose=acting(scene,phase), tip=localTip(scene,phase);
    const depth=kind==="whole"?null:splitDepth(scene,depthCache);
    if(kind==="subject"&&!depth)return sheet;
    const pigment=kind==="background" && depth
      ? (phase>0?depth.back:scene.back)
      : assemble(scene,phase);
    const {surface:lit,lamp}=material.paint(scene,Math.max(0,phase),tip,pose,pigment);
    pen.drawImage(lit,0,0,W,H);
    if(kind==="background")return sheet;
    if(kind==="subject" && depth){
      pen.globalCompositeOperation="destination-in";pen.drawImage(depth.mask,0,0);pen.globalCompositeOperation="source-over";
    }
    const camera={x:scene.origin[0]+rig.center[0],y:scene.origin[1]+rig.center[1]};
    const items=foreground(scene,cast,camera,lamp,phase);
    shadeProps(pen,items,phase);
    const unit=clamp(1/rig.k,.48,2.6);
    if(phase>0){
      silk(pen,visibleStroke(scene.enter,phase/scene.contact,scene,pose),scene.ink,.92,unit);
      if(phase>scene.contact)
        silk(pen,visibleStroke(scene.symbol,(phase-scene.contact)/(scene.finish-scene.contact),scene,pose),scene.ink,1,unit);
    }
    if(phase>.015) floatPaper(pen,scene,phase);
    showProps(pen,items,lamp);
    if(kind==="subject"&&rig.portrait){
      pen.globalCompositeOperation="destination-in";pen.drawImage(portrait.mask,0,0);pen.globalCompositeOperation="source-over";
    }
    return sheet;
  }
  function stage(ctx,scene,phase,rig,v,kind="whole"){
    ctx.fillStyle=rgb(scene.air,1);ctx.fillRect(0,0,v.width,v.height);
    parts(scene,phase,rig,kind);
    if(rig.portrait){
      portrait.ground(ctx,scene,rig,phase);
      pen.globalCompositeOperation="destination-in";pen.drawImage(portrait.mask,0,0);
      pen.globalCompositeOperation="source-over";
    }
    projectPlate(ctx,sheet,rig);
  }
  const distant=surface(width,height),nearby=surface(width,height);
  function entrance(scene,phase,rig){
    const shot=parts(scene,phase,rig,"whole");
    for(const [layer,cuts] of [[distant,scene.farCuts],[nearby,scene.nearCuts]]){
      cutPen.clearRect(0,0,W,H);drawEntrance(cutPen,scene,phase,cuts);
      const g=layer.getContext("2d");
      g.clearRect(0,0,W,H);g.drawImage(shot,0,0);
      g.globalCompositeOperation="destination-in";g.drawImage(silhouette,0,0);
      if(rig.portrait)g.drawImage(portrait.mask,0,0,width,height);
      g.globalCompositeOperation="source-over";
    }
    return {distant,nearby};
  }
  const overlap=makeBanks(stage,parts,entrance,getRevision);
  function sew(ctx,scenes,frame,camera,v){
    const left=-camera.left/camera.k,top=-camera.top/camera.k;
    const right=left+v.width/camera.k,bottom=top+v.height/camera.k;
    ctx.save();ctx.translate(camera.left,camera.top);ctx.scale(camera.k,camera.k);
    for(let n=Math.max(0,frame.i-1);n<=frame.i;n++){
      const route=scenes[n].bridge;
      if(!route || (n===frame.i && !frame.transit))continue;
      const [x0,y0,x1,y1]=route.bounds;
      if(x0>right+5||x1<left-5||y0>bottom+5||y1<top-5)continue;
      const stroke=n===frame.i?visibleStroke(route,frame.transit,null,1):route.whole;
      const focus=n===frame.i?1:1-ease(.08,.64,frame.t);
      silk(ctx,stroke,scenes[n].ink,.94*focus,1/camera.k);
    }
    ctx.restore();
  }
  return (ctx,scenes,frame,v,showTip=true)=>{
    const {i,t,transit,scene}=frame;
    const awake=i===0?ease(0,.23,t):1;
    let camera,ink=scene.ink;
    ctx.save();
    if(transit>0){
      const next=scenes[i+1];
      camera=travelRig(scene,next,transit,v);
      overlap(ctx,scene,next,transit,camera,v);
      ink=scene.ink.map((c,k)=>Math.round(mix(c,next.ink[k],transit)));
    }else{
      const rig=framing(scene,t,v);
      camera=worldRig(scene,rig);
      if(awake>0)stage(ctx,scene,t,rig,v);
    }
    if(awake>0)sew(ctx,scenes,frame,camera,v);
    if(awake<1){ctx.fillStyle=rgb([8,9,16],1-awake);ctx.fillRect(0,0,v.width,v.height);}
    if(showTip)tipKnot(ctx,project(camera,frame.point),i===0?ease(.015,.18,t):1,ink);
    ctx.restore();
    return camera;
  };
}

