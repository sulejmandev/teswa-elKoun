export const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D art;
uniform sampler2D relief;
uniform mat4 pins;
uniform vec4 offsetX, offsetY;
uniform float rest;
uniform vec4 lamp;
uniform vec3 tint;
uniform float warmth;
vec2 displacement(vec2 p){
  vec2 d=vec2(0.);
  for(int i=0;i<4;i++){
    vec2 v=(p-pins[i].xy)/pins[i].zw;
    d+=exp(-2.*dot(v,v))*vec2(offsetX[i], offsetY[i]);
  }
  return d*rest;
}
void main(){
  vec2 size=vec2(1000.,500.);
  vec2 p=uv*size;
  vec2 src=p-displacement(p);
  vec2 st=clamp((p-displacement(src))/size,0.,1.);
  vec4 material=texture2D(relief,st);
  vec3 pigment=texture2D(art,st).rgb;
  vec2 v=lamp.xy-p;
  float dist=length(v);
  vec2 dir=v/max(dist,.01);
  float pool=exp(-dot(v,v)/(lamp.w*lamp.w));
  vec2 normal=(material.gb-.5)*2.;
  float grazing=dot(normal,dir);
  float height=material.r;
  float shadow=0.;
  for(int i=1;i<=4;i++){
    float stepSize=float(i)*3.;
    float neighbor=texture2D(relief,st+dir*stepSize/size).r;
    shadow+=max(0.,neighbor-height-stepSize*.006);
  }
  float facing=clamp(1.+grazing*(.32+.68*pool)-min(.48,shadow*.47),.45,1.66);
  float ambient=lamp.z;
  float corner=1.-smoothstep(.37,.79,length((uv-.5)*vec2(.94,1.)));
  vec3 cold=vec3(.65,.72,.88);
  vec3 ambientColor=mix(cold,vec3(.96,.97,1.),ambient);
  vec3 lit=pigment*(ambientColor*(ambient*(.75+.25*corner)) + pool*(.32+.38*warmth)*tint)*facing;
  lit+=max(0.,grazing)*pool*.105*tint + pool*.018*warmth*tint;
  gl_FragColor=vec4(lit,1.);
}`;


