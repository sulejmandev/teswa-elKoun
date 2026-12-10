import { framing } from "./framing.js";
import { clamp,mix } from "./paper-light.js";

// Each leg gets a scroll budget in CSS pixels. In particular, a long set of
// feather outlines gets more drawing distance than a single curved smile.
export function makeTimeline(scenes,view,stableHeight){
  const baseline=Math.max(740,stableHeight*1.51);
  const legs=[];
  let total=0;
  function add(start,end,distance){
    legs.push({start,end,at:total,distance});
    total+=distance;
  }
  for(const s of scenes){
    const entry=framing(s,0,view).k,contact=framing(s,s.contact,view).k,end=framing(s,s.finish,view).k;
    add(s.index,s.index+s.contact,Math.max(baseline*s.contact*2.65,s.enter.length*Math.max(entry,contact)/.78));
    add(s.index+s.contact,s.index+s.finish,Math.max(baseline*(s.finish-s.contact)*2.65,s.symbol.length*Math.max(contact,end)/.70));
    if(s.bridge){
      const arrival=framing(scenes[s.index+1],0,view).k;
      const distance=Math.max(stableHeight*1.7,baseline*(1-s.finish)*4.5,s.bridge.length*(end+arrival)*.5/.84);
      add(s.index+s.finish,s.index+1,distance);
    }
  }
  // One last stretch of native scroll takes the cord from the balcony into the signature.
  add(scenes.length,scenes.length+1,Math.max(1350,stableHeight*2.65));
  return {legs,total};
}
export function storyPosition(timeline,y){
  const leg=timeline.legs.find(s=>y<s.at+s.distance)||timeline.legs.at(-1);
  return mix(leg.start,leg.end,clamp((y-leg.at)/leg.distance));
}

export function scrollAtPosition(timeline,position){
  const leg=timeline.legs.find(s=>position<=s.end)||timeline.legs.at(-1);
  return leg.at+leg.distance*clamp((position-leg.start)/(leg.end-leg.start));
}
