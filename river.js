// The painting. Everything in the valley is a separate piece of watercolour, laid down far to near,
// mirrored in the water, then finished with one paper pass.
import { BANK, CELL } from './world.js';
import { ATLAS } from './atlas.js';
import { Trout } from './trout.js';

export const LIGHTS = {
  morning: { gain: .60, tint: [1.02, 1.01, .97], fog: .017, mist: [.875, .862, .81], under: [.25, .28, .22], bed: [.62, .55, .40], chop: .8, fish: [.98, .98, .97] },
  noon: { gain: .92, tint: [1.03, 1.02, .97], fog: .0024, mist: [.70, .80, .84], under: [.10, .14, .10], bed: [.62, .47, .25], chop: 1.1, fish: [1, 1, 1] },
  evening: { gain: 1.28, tint: [1.02, .95, .88], fog: .0048, mist: [.86, .68, .49], under: [.10, .085, .065], bed: [.48, .32, .17], chop: .9, fish: [1, .93, .84] },
};

const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }`;

const SCENE = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 v; out vec4 o;
uniform sampler2D uSky,uRefl,uNoise,uW; uniform int uMode;
uniform float uYaw,uPitch,uF,uAsp,uT,uFog,uChop,uGain,uLod; uniform vec3 uE,uMist,uUnder,uBed,uTint; uniform vec4 uWo;
uniform vec4 uRock[8]; uniform vec4 uRip[16];
const float BH=${BANK};
vec4 h4(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec4 world(vec2 p){ return textureLod(uW,(p-uWo.xy)*uWo.zw,0.); }
vec3 sky(float th,float t){ float x=fract((degrees(th)+180.)/360.)*2., h=min(floor(x),1.); return textureLod(uSky,vec2(clamp(x-h,.0002,.9998),(clamp((.745-t)*1303.8/1024.,.004,.994)+h)*.5),uLod).rgb; }
vec3 ink(vec3 c){ return pow(c,vec3(uGain))*uTint; }
float fog(float d){ return 1.-exp(-max(d-6.,0.)*uFog); }
// colour the still river would show toward world point c, tipped by a wave
vec3 mirror(vec2 c,float slope,float lod){ vec2 r=c-uE.xz; float d=length(r); vec3 q=vec3(r.x,-uE.y-slope*d,r.y);
  float cy=cos(uYaw),sy=sin(uYaw); q=vec3(q.x*cy-q.z*sy,q.y,q.x*sy+q.z*cy); float cp=cos(uPitch),sp=sin(uPitch); q=vec3(q.x,q.y*cp-q.z*sp,q.z*cp+q.y*sp);
  vec2 u=q.xy/max(q.z,.05)*uF; u.x/=uAsp; return textureLod(uRefl,clamp(u*.5+.5,.002,.998),lod).rgb; }
vec3 stones(vec2 g,vec3 bed,out float edge){ vec2 gi=floor(g); float m1=9.,m2=9.; vec4 mh=vec4(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=gi+vec2(x,y); vec4 h=h4(c+71.); vec2 k=c+.5+(h.xy-.5)*.8-g; float l=length(k)*(.8+.5*h.z); if(l<m1){m2=m1;m1=l;mh=h;}else if(l<m2)m2=l; }
  edge=smoothstep(.03,.26,m2-m1); return bed*(.32+1.2*mh.w*mh.w+.28*mh.y)*mix(vec3(1.),vec3(.82,.96,1.10),mh.x); }
void main(){
  vec3 q=vec3(v.x*uAsp/uF,v.y/uF,1.); float cp=cos(uPitch),sp=sin(uPitch); q=vec3(q.x,q.y*cp+q.z*sp,q.z*cp-q.y*sp); float cy=cos(uYaw),sy=sin(uYaw); q=vec3(q.x*cy+q.z*sy,q.y,q.z*cy-q.x*sy);
  float th=atan(q.x,q.z), t=q.y/length(q.xz); vec2 dir=vec2(sin(th),cos(th));
  if(uMode==1){ o=vec4(sky(th,abs(t)),1.); return; }
  if(t>-.0012){ o=vec4(sky(th,t),1.); return; }
  vec3 col; float d; float dl=(uE.y-BH)/-t; vec2 P=uE.xz+dir*dl; vec4 w; float ragged=0.;
  float sl=-1.; if(uE.y>BH+.05&&dl<220.){ w=world(P); ragged=(texture(uNoise,P*.16).r-.5)*.9+(texture(uNoise,P*.55).g-.5)*.3; sl=w.x+ragged; }
  if(sl>0.){ d=dl; // ---- the bank: grass, moss, fallen leaves
    float a=textureLod(uNoise,P*.045,0.).r,b=textureLod(uNoise,P*.15,max(0.,log2(d*.05))).g,c=textureLod(uNoise,P*.62,max(0.,log2(d*.2))).b;
    vec3 g=mix(vec3(.70,.56,.27),vec3(.42,.46,.23),smoothstep(.35,.62,a)); g=mix(g,vec3(.30,.24,.15),smoothstep(3.,9.,w.x+b*4.)*.75); g=mix(g,g*.62,smoothstep(.50,.56,b)); g=mix(g,g*1.28,smoothstep(.60,.66,c)); g=mix(g,g*.7,smoothstep(.36,.30,c));
    if(sl<.7){ float e; vec3 k=stones(P*3.2,vec3(.62,.60,.56),e); g=mix(mix(k*.5,k,e),g,smoothstep(.15,.7,sl+b*.4)); }
    if(d<16.){ vec2 gi=floor(P*3.4); vec4 h=h4(gi+13.); vec2 k=fract(P*3.4)-.2-h.xy*.6; if(h.w>.62&&dot(k,k)<.03*h.z) g=mix(vec3(.85,.52,.14),vec3(.72,.20,.09),step(.5,h.x)); }
    col=ink(g); col=mix(col,uMist,fog(d));
  } else {
    d=min(uE.y/-t,400.); P=uE.xz+dir*d; w=world(P); ragged=(texture(uNoise,P*.16).r-.5)*.9+(texture(uNoise,P*.55).g-.5)*.3; float s=w.x+ragged*.8;
    if(s>.12){ float n=texture(uNoise,vec2(P.x+P.y,t*d)*.7).r; col=ink(mix(vec3(.17,.12,.08),vec3(.42,.32,.19),smoothstep(.45,.75,n))); col=mix(col,uMist,fog(d)); }
    else {
      float sp0=length(w.yz), dep=max(w.w,.02);
      // ---- brush strokes that live on the river and ride its current
      float L=log2(max(d,1.2)*.17/.25), lv=floor(L); float bp=-1.,bd=0.; vec4 bh=vec4(.5); vec2 bc=P; vec2 nz=texture(uNoise,P*vec2(.23,.23)/max(d*.08,.4)).rg-.5;
      for(int k=0;k<2;k++){ float sz=.25*exp2(lv+float(k)); vec2 g=floor(P/sz);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=g+vec2(i,j); vec2 id=c+float(int(lv)+k)*37.; vec4 a=h4(id); vec2 c0=(c+.5)*sz; vec3 m=world(c0).yzw; float vv=length(m.xy); float T=sz*.95/(vv+.10); float ph=uT/T+a.x*9., cyc=floor(ph), lf=ph-cyc;
          vec4 h=h4(id+vec2(cyc*13.,-cyc*5.)); if(h.w<bp||h4(id+cyc*3.1+91.).x>.50+.30*min(vv,1.)) continue;
          vec2 ce=c0+(h.xy-.5)*.55*sz+m.xy*(lf-.5)*T; vec2 rel=P-ce, vd=ce-uE.xz; float dc=length(vd); vd/=max(dc,.01); float wl=1.-abs(log2(max(dc,1.2)*.17/.25)-(lv+float(k)));
          float env=pow(sin(3.14159*lf),.45)*smoothstep(0.,.35,wl); if(env<.05) continue;
          vec2 e=vec2(rel.x*vd.y-rel.y*vd.x,dot(rel,vd))/(sz*(vec2(.26,.085)+vec2(.62,.21)*h.z*h.z)*env); e.y+=e.x*(h.w-.5)*.8+nz.y*1.2; e.x+=nz.x*.9;
          float ds=e.x*e.x+e.y*e.y*(1.+1.6*e.x*e.x); if(ds<1.){ bp=h.w; bd=ds; bh=h; bc=ce; } } }
      vec2 sw=texture(uNoise,P*vec2(.055,.19)+vec2(uT*.010,uT*.021)).rg+texture(uNoise,P*vec2(.17,.46)+vec2(-uT*.022,uT*.03)).ba-1.;
      float calm=smoothstep(.02,.35,sp0), rough=uChop*(.012+.03*calm+.085*min(sp0,1.2)); float slope=bp<0.?0.:(bh.z-.42)*rough*2.4;
      vec3 rb=mirror(P+vec2(dir.y,-dir.x)*sw.x*.018*d,sw.y*rough*.95,1.2), rf=rb; float body=0.;
      if(bp>=0.){ body=(1.-smoothstep(.72,1.,bd))*mix(.5,.95,bh.y); rf=mix(rb,mirror(bc,slope,.9),body); }
      float sa=uE.y/length(vec2(uE.y,d)); float fr=mix(.03,.97,pow(1.-sa,2.1)); fr=clamp(fr*(1.+slope*3.5)+slope*body,.03,.98); fr*=mix(.72,1.,smoothstep(.1,.8,dep));
      vec3 un=uUnder; float sh=smoothstep(1.7,.12,dep); float vis=smoothstep(9.+16.*sh,2.6,d)*(.35+.65*sh);
      if(vis>.01){ float e; vec3 k=stones((P+nz*.25+dir*slope*1.5)*1.9,uBed,e); un=mix(un,mix(k*.42,k,e)*mix(vec3(.62,.66,.60),vec3(1.12,1.08,1.),sh),vis); }
      un=mix(un,uBed*.95,smoothstep(.28,.04,dep)*.6);
      rf*=mix(vec3(.62,.62,.68),vec3(1.),smoothstep(1.8,11.,d)); vec3 wc=mix(un,rf,fr);
      wc*=1.-.16*smoothstep(.55,.8,bd)*(1.-smoothstep(.85,1.,bd))*step(0.,bp);
      // white water: riffles, and the tails behind boulders
      vec4 cw=world(bc); float cv=length(cw.yz), fo=smoothstep(.80,1.12,cv)*smoothstep(.85,.40,cw.w)*.62; vec2 fd=cw.yz/max(cv,.01);
      for(int i=0;i<8;i++){ vec4 r=uRock[i]; if(r.z<=0.) continue; vec2 k=bc-r.xy; float al=dot(k,fd), ac=abs(k.x*fd.y-k.y*fd.x), dn=max(al-r.z*.5,0.), side=ac-(.18+.16*dn+r.z*.25);
        fo=max(fo,(step(0.,al)*exp(-dn*.55)*exp(-side*side*22.)+.9*exp(-pow((length(k*vec2(1.,1.6))-r.z*1.0)*3.4,2.)))*smoothstep(.1,.6,cv)); }
      if(bp>=0.&&bh.y<fo*(.35+.6*min(cv,1.))) wc=mix(wc,vec3(.95,.93,.87)-vec3(.16,.10,.04)*bh.x,.9*body);
      if(bp>.988&&d<24.&&sp0>.12) wc=mix(wc,vec3(.96,.94,.88),.6*uChop*body);
      // lily pads where nothing moves
      if(sp0<.14&&d<60.){ float pt=textureLod(uNoise,P*.021,0.).r; vec2 gp=P*1.25,gi=floor(gp); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec4 h=h4(gi+vec2(i,j)+5.); vec2 cc=gi+vec2(i,j)+.5+(h.xy-.5)*.7; float cs=world(cc/1.25).x; if(h.w>smoothstep(.46,.62,pt)*.85*smoothstep(-9.,-4.,cs)*smoothstep(-.5,-1.3,cs)) continue; vec2 k=gp-cc; float rr=.20+.17*h.z, l=length(k)/rr, an=atan(k.y,k.x)-h.x*6.28; if(l<1.&&abs(sin(an*.5))>.10*l){ vec3 pc=mix(vec3(.45,.55,.26),vec3(.78,.60,.24),step(.62,h.y)); pc=mix(pc,vec3(.66,.28,.17),step(.88,h.y)); wc=mix(ink(pc*(.82+.35*step(.0,k.x*dir.y-k.y*dir.x))),wc,smoothstep(.86,1.,l)*.6); } else if(l<1.25) wc*=.82; } }
      for(int i=0;i<16;i++){ vec4 r=uRip[i]; if(r.w<=0.) continue; float l=length(P-r.xy),R=r.z*.62; if(l>R+.6) continue; float fade=r.w*exp(-r.z*.75),n=.55+.9*texture(uNoise,P*.35).b,w1=.035+.004*d;
        float a=exp(-pow((l-R)/w1,2.))+.6*exp(-pow((l-R*.62)/w1,2.))*step(.3,R), b=exp(-pow((l-R+w1*2.6)/(w1*1.4),2.)); wc=mix(wc,wc*.45,clamp(b*fade*1.1,0.,.75)); wc=mix(wc,vec3(.97,.95,.89),clamp(a*fade*n*1.5,0.,.95)); }
      wc*=mix(.62,1.,smoothstep(.12,-.35,s));                    // the bank's own shadow
      col=mix(wc,uMist,fog(d)*.8*(.6+.4*texture(uNoise,vec2(th*.8+uT*.004,.3)).r));
    }
  }
  col=mix(col,sky(th,.004),smoothstep(90.,210.,d));
  o=vec4(col,1.);
}`;

// everything that stands up: a painted card, thinned or deepened to suit the hour
const SVS = `#version 300 es
in vec2 p; in vec4 c; in vec3 s; out vec4 vc; out vec3 vs; void main(){ vc=c; vs=s; gl_Position=vec4(p,0.,1.); }`;
const SFS = `#version 300 es
precision highp float; in vec4 vc; in vec3 vs; out vec4 o; uniform sampler2D uAtlas,uNoise; uniform float uGain; uniform vec3 uTint,uMist;
void main(){ vec4 f=texture(uAtlas,vs.xy,-.4); if(f.a<.01) discard; vec3 c=pow(clamp(f.rgb/f.a,0.,1.),vec3(uGain*vc.y))*uTint*vc.z; o=vec4(mix(c,uMist,vc.x)*f.a,f.a)*vc.w; }`;
const GVS = `#version 300 es
in vec2 p; in vec4 c; in vec3 s; out vec4 vc; out vec3 vs; void main(){ vc=c; vs=s; gl_Position=vec4(p,0.,1.); }`;
// s = (across -1..1, along, mode). mode 0 brush, 1 scraped line, 2 fish texture, 3 droplet
const GFS = `#version 300 es
precision highp float; in vec4 vc; in vec3 vs; out vec4 o; uniform sampler2D uNoise,uFish; uniform float uT;
void main(){ float n=texture(uNoise,vec2(vs.y*.9,vs.x*.03)).g, a=vc.a; vec3 c=vc.rgb;
  if(vs.z>3.5){ float g=texture(uNoise,vec2(vs.y*.35,vs.x*.06+vs.z)).g; c*=.80+.42*g; c*=1.-.30*smoothstep(.80,1.,abs(vs.x)); }
  else if(vs.z<.5){ float e=1.-smoothstep(.78,1.,abs(vs.x)+(n-.5)*.18); a*=e; c*=.80+.34*(1.-smoothstep(-.9,.5,vs.x))+.55*(n-.5)*(texture(uNoise,vec2(vs.y*.23,.4)).r+.2); }
  else if(vs.z<1.5){ float e=1.-smoothstep(.45,1.,abs(vs.x)); a*=e*smoothstep(.16,.34,n+.12); }
  else if(vs.z<2.5){ vec4 f=texture(uFish,vs.xy); c=f.rgb*vc.rgb; a*=f.a; }
  else { float r=length(vs.xy); a*=1.-smoothstep(.6,1.,r+(n-.5)*.4); }
  o=vec4(c*a,a); }`;

const PAPER = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uScene,uNoise,uGrain; uniform vec2 uRes; uniform vec4 uMar; uniform float uDpr,uFade;
void main(){
  vec2 px=(v*.5+.5)*uRes, u=v*.5+.5; vec2 s=px/uDpr;
  vec4 g=texture(uGrain,s/300.); float tooth=g.r;
  vec2 wob=(texture(uNoise,s/420.).rg-.5)*2.2+(texture(uNoise,s/140.).ba-.5)*.8;
  vec2 us=u+wob*uDpr/uRes;
  vec3 c=texture(uScene,us).rgb, b=textureLod(uScene,us,2.6).rgb;
  const vec3 PB=vec3(.965,.941,.886); vec3 D=-log(clamp(c/PB,.015,1.)), B=-log(clamp(b/PB,.015,1.));
  float dl=dot(D-B,vec3(.33));
  D*=1.+clamp(dl,-.2,.5)*.35;                               // wet edges hold more pigment
  float m=dot(D,vec3(.33)); D*=1.+(.5-tooth)*mix(.34,.10,smoothstep(.15,1.6,m)); // granulation settles in the hollows
  D*=.93+.14*texture(uNoise,s/900.).b;
  vec3 paper=vec3(.968,.945,.888)*(.98+.028*tooth);
  // unpainted margin with a torn, pooled edge
  vec2 q=s; vec2 R=uRes/uDpr; float n=(texture(uNoise,s/900.).r-.5)*12.+(texture(uNoise,s/300.).g-.5)*3.;
  float e=min(min(q.x-uMar.x,R.x-uMar.y-q.x),min(R.y-uMar.z-q.y,q.y-uMar.w))+n;
  float ink=smoothstep(-.8,1.2,e); D*=ink*(1.+.4*exp(-max(e,0.)/2.5));
  D*=mix(1.,smoothstep(.0,1.,uFade*2.4-texture(uNoise,s/700.).r*1.4+ .0),step(uFade,.999));
  o=vec4(paper*exp(-D),1.);
}`;

function noiseTex(n, seed) { // tileable value noise, 4 channels
  let a = seed; const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const out = new Uint8Array(n * n * 4);
  for (let ch = 0; ch < 4; ch++) {
    const f = new Float32Array(n * n); let amp = 1;
    for (let g = 8; g <= n / 2; g *= 2) {
      const gr = new Float32Array(g * g).map(rnd), k = g / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = x * k, fy = y * k, ix = fx | 0, iy = fy | 0; let u = fx - ix, w = fy - iy; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
        const x1 = (ix + 1) % g, y1 = (iy + 1) % g;
        f[y * n + x] += amp * ((gr[iy * g + ix] * (1 - u) + gr[iy * g + x1] * u) * (1 - w) + (gr[y1 * g + ix] * (1 - u) + gr[y1 * g + x1] * u) * w);
      }
      amp *= .55;
    }
    let lo = 1e9, hi = -1e9; for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < n * n; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, ((f[i] - lo) / (hi - lo) - .5) * 1.5 * 255 + 128));
  }
  return out;
}
function grainTex(n) {
  let a = 77; const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const f = new Float32Array(n * n).map(rnd), b = new Float32Array(n * n), out = new Uint8Array(n * n * 4), w = i => (i + n) % n;
  for (const r of [1, 1, 2]) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, c = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { s += f[w(y + j) * n + w(x + i)]; c++; } b[y * n + x] = s / c; } f.set(b); }
  let m = 0, sd = 0; for (const v of f) m += v; m /= f.length; for (const v of f) sd += (v - m) ** 2; sd = Math.sqrt(sd / f.length);
  for (let i = 0; i < n * n; i++) { const v = Math.max(0, Math.min(255, 128 + (f[i] - m) / sd * 52)); out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v; out[i * 4 + 3] = 255; }
  return out;
}

export class River {
  constructor(canvas) {
    this.cv = canvas; const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.ex = 0; this.ey = 1.5; this.ez = 0; this.yaw = -.06; this.pitch = -.055; this.margin = [18, 18, 18, 62]; this.fade = 0; this.scale = 1; this.t = 0; this.rip = []; this.vfov = 47;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.pS = prog(VS, SCENE); this.pG = prog(GVS, GFS); this.pC = prog(SVS, SFS); this.pP = prog(VS, PAPER);
    this.trout = new Trout(gl, prog); this.fishTint = [1, 1, 1]; this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const P of [this.pS, this.pP]) { const l = gl.getAttribLocation(P.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }
    this.gva = gl.createVertexArray(); gl.bindVertexArray(this.gva); this.gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.gb);
    const attr = P => [['p', 2, 0], ['c', 4, 8], ['s', 3, 24]].forEach(([n, k, o]) => { const l = gl.getAttribLocation(P.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 36, o); }); attr(this.pG);
    this.cva = gl.createVertexArray(); gl.bindVertexArray(this.cva); this.cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.cb); attr(this.pC);
    this.V = new Float32Array(9 * 6 * 6000); this.nv = 0;
    const T = (w, h, d, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; };
    this.tN = T(256, 256, noiseTex(256, 11)); this.tG = T(256, 256, grainTex(256));
    this.fb = gl.createFramebuffer(); this.tS = gl.createTexture(); this.fr = gl.createFramebuffer(); this.tM = gl.createTexture(); this.sw = 0; this.plates = {}; this.cur = null;
  }
  setWorld(w) { this.world = w; const gl = this.gl; this.tW = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tW); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w.w, w.h, 0, gl.RGBA, gl.FLOAT, w.map); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
  tex(img, pre) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  static load(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('could not load ' + src)); i.src = src; }); }
  async light(name) {
    if (!this.tA) { const [r, f, q, m] = await Promise.all(['trees', 'troutskin', 'troutrelief', 'minnow'].map(n => River.load(`img/${n}.webp`))); this.tF = this.tex(f); this.tR = this.tex(q); this.tm = this.tex(m); this.tA = this.tex(r, true); }
    if (!this.plates[name]) { this.plates[name] = this.tex(await River.load(`img/sky_${name}.webp`)); }
    // keep only the plate in use, phones are short of memory
    for (const k in this.plates) if (k !== name) { this.gl.deleteTexture(this.plates[k]); delete this.plates[k]; }
    this.cur = name;
  }
  ripple(x, z, s = 1) { this.rip.push([x, z, 0, s]); if (this.rip.length > 16) this.rip.shift(); }
  resize() {
    const gl = this.gl, c = this.cv, dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(2, Math.round(c.clientWidth * dpr)), h = Math.max(2, Math.round(c.clientHeight * dpr));
    this.dpr = dpr; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const lim = Math.min(1, Math.sqrt(2.1e6 / (w * h))) * this.scale, sw = Math.max(2, Math.round(w * lim)), sh = Math.max(2, Math.round(h * lim));
    if (sw !== this.sw || sh !== this.sh) {
      this.sw = sw; this.sh = sh; gl.bindTexture(gl.TEXTURE_2D, this.tS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tS, 0); this.zb ||= gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.zb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, sw, sh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.zb);
      this.mw = Math.max(2, sw >> 1); this.mh = Math.max(2, sh >> 1); gl.bindTexture(gl.TEXTURE_2D, this.tM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.mw, this.mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fr); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tM, 0);
    }
    this.asp = w / h; const maxH = 82 * Math.PI / 180; let f = 1 / Math.tan((this.asp < 1 ? 58 : this.vfov) * Math.PI / 360); f = Math.max(f, this.asp / Math.tan(maxH / 2)); this.f = f * (this.zoom || 1);
  }
  // world -> clip. returns [x,y,depth] ; depth<=0 is behind the eye
  proj(x, y, z) {
    x -= this.ex; y -= this.ey; z -= this.ez; const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), a = x * cy - z * sy, b = x * sy + z * cy, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const yy = y * cp - b * sp, zz = b * cp + y * sp; return [a / zz * this.f / this.asp, yy / zz * this.f, zz];
  }
  vert(x, y, c, a, s0, s1, m) { const V = this.V, i = this.nv * 9; if (i + 9 > V.length) return; V[i] = x; V[i + 1] = y; V[i + 2] = c[0]; V[i + 3] = c[1]; V[i + 4] = c[2]; V[i + 5] = a; V[i + 6] = s0; V[i + 7] = s1; V[i + 8] = m; this.nv++; }
  // ribbon through world points; w = half width in metres or fn(i), min px
  ribbon(P, w, col, alpha, mode, minpx = .8, maxpx = 99, off = 0) {
    const H = this.sh, Q = []; let len = 0;
    for (let i = 0; i < P.length; i++) {
      const p = this.proj(P[i][0], P[i][1], P[i][2]); if (p[2] < .12) { Q.push(null); continue; }
      const px = Math.min(maxpx * H / 1000, Math.max(minpx * H / 1000, (typeof w === 'function' ? w(i) : w) / p[2] * this.f * H / 2)); Q.push([p[0] * this.asp, p[1] - off * 2 / 1000, px * 2 / H]);
    }
    let last = null;
    for (let i = 0; i < Q.length; i++) {
      if (!Q[i]) { last = null; continue; }
      const a = Q[i - 1] || Q[i], b = Q[i + 1] || Q[i]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1e-6; dx /= l; dy /= l;
      if (Q[i - 1]) len += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]);
      const q = Q[i], hw = q[2], A = typeof alpha === 'function' ? alpha(i) : alpha, C = typeof col === 'function' ? col(i) : col;
      const n = { l: [(q[0] - dy * hw) / this.asp, q[1] + dx * hw], r: [(q[0] + dy * hw) / this.asp, q[1] - dx * hw], len, A, C };
      if (last) { const v = (o, k, s) => this.vert(o[k][0], o[k][1], o.C, o.A, s, o.len * 3, mode); v(last, 'l', -1); v(last, 'r', 1); v(n, 'l', -1); v(n, 'l', -1); v(last, 'r', 1); v(n, 'r', 1); }
      last = n;
    }
  }
  plank(a, b, c, d, col, along) { const Q = [a, b, c, d].map(p => this.proj(...p)); if (Q.some(q => q[2] < .12)) return; for (const [i, s, t] of [[0, -1, 0], [1, 1, 0], [2, -1, 1], [2, -1, 1], [1, 1, 0], [3, 1, 1]]) this.vert(Q[i][0], Q[i][1], col, 1, s, along + t * .12, 4); }
  dot(x, y, z, r, col, a, minpx = 1) {
    const p = this.proj(x, y, z); if (p[2] < .15) return; const h = Math.max(minpx * 2 / 1000, r / p[2] * this.f), w = h / this.asp;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]) this.vert(p[0] + i * w, p[1] + j * h, col, a, i, j, 3);
  }
  // painted trout, bent along its length. clipY: world height below which it is under water
  fish(x, y, z, len, ang, bend, flip, tint = [1, 1, 1], alpha = 1) {
    const c = this.proj(x, y, z); if (c[2] < .2) return; const S = len / c[2] * this.f, ca = Math.cos(ang), sa = Math.sin(ang), N = 12, row = [];
    for (let i = 0; i <= N; i++) { const u = i / N, a = (u - .5), th = bend * (u - .5) * 2, cx = a * S, cy = -bend * (a * a - .08) * S * .9; row.push([cx, cy, th, u]); }
    const pt = (r, s) => { const h = S * .4 * .5 * s, X = (r[0] + Math.sin(r[2]) * h) * (flip ? -1 : 1), Y = r[1] + Math.cos(r[2]) * h; return [c[0] + (X * ca - Y * sa) / this.asp, c[1] + X * sa + Y * ca]; };
    for (let i = 0; i < N; i++) for (const [k, s] of [[0, 1], [0, -1], [1, 1], [1, 1], [0, -1], [1, -1]]) { const r = row[i + k], p = pt(r, s); this.vert(p[0], p[1], tint, alpha, r[3], .5 - s * .5, 2); }
  }
  // painted cards, sorted far to near. flip = the copy hanging upside down in the water
  cards(list, flip, L) {
    const V = this.C || (this.C = new Float32Array(9 * 6 * 1500)), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), F = this.f; let n = 0;
    for (const q of list) {
      if (n + 54 > V.length) break; const s = q.s, a = ATLAS[s.n], hw = (s.wide ? s.wide : s.h * a[4]) * .5, sway = s.w ? Math.sin(this.t * 1.1 + s.x * .7 + s.z) * .010 * s.w * s.h : 0, P = [];
      for (const [ix, iy] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { let y = s.y + s.h * iy; if (flip) y = -y; y -= this.ey; const zz = q.z * cp + y * sp, yy = y * cp - q.z * sp; if (zz < .08) { P.length = 0; break; } P.push([(q.x + ix * hw + sway * iy) / zz * F / this.asp, yy / zz * F]); }
      if (P.length < 4) continue; let u0 = a[0], u1 = a[2]; if (s.f) [u0, u1] = [u1, u0]; const fog = 1 - Math.exp(-Math.max(q.d - 6, 0) * L.fog), al = Math.min(1, (q.d - (s.stone || s.rock ? .3 : s.n[0] === 'c' && s.n[1] === 'l' ? 3.5 : .7)) / (s.h > 5 ? 1.6 : .8)) * Math.min(1, (165 - q.d) / 25); if (al <= 0) continue;
      for (const k of [0, 1, 2, 2, 1, 3]) { V[n++] = P[k][0]; V[n++] = P[k][1]; V[n++] = fog; V[n++] = s.d * (flip ? 1.12 : 1); V[n++] = flip ? .92 : 1; V[n++] = al; V[n++] = k & 1 ? u1 : u0; V[n++] = k < 2 ? a[3] : a[1]; V[n++] = 0; }
    }
    if (!n) return; const gl = this.gl, C = this.pC; gl.useProgram(C.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tA); gl.uniform1i(C.u.uAtlas, 0); gl.uniform1f(C.u.uGain, L.gain); gl.uniform3fv(C.u.uTint, L.tint); gl.uniform3fv(C.u.uMist, L.mist);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.cva); gl.bindBuffer(gl.ARRAY_BUFFER, this.cb); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n / 9); gl.disable(gl.BLEND);
  }
  visible(extra) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), k = this.asp / this.f, out = []; const add = s => { const dx = s.x - this.ex, dz = s.z - this.ez, x = dx * cy - dz * sy, z = dx * sy + dz * cy; if (z < .25) return; const d = Math.hypot(dx, dz), hw = s.h * 2.2 * .55; if (d > 165 || (s.h < 2.4 && d > 60) || Math.abs(x) - hw > z * k * 1.06 + .5) return; out.push({ s, x, z, d }); };
    this.world.near(this.ex, this.ez, 165).forEach(add); extra?.forEach(add); return out.sort((a, b) => b.z - a.z);
  }
  solid(o, sun, S) { const gl = this.gl; this.flush(); if (!this.deep) { gl.clear(gl.DEPTH_BUFFER_BIT); this.deep = 1; } this.trout.draw(this, o, sun, S); } // a fish, drawn whole between the strokes
  strokes(fn) { this.nv = 0; this.deep = 0; fn && fn(this); this.flush(); }
  flush() { // whatever has been asked for so far, in one go
    const gl = this.gl; if (!this.nv) return; const G = this.pG; gl.useProgram(G.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tN); gl.uniform1i(G.u.uNoise, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tm); gl.uniform1i(G.u.uFish, 1); gl.uniform1f(G.u.uT, this.t); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.gva); gl.bindBuffer(gl.ARRAY_BUFFER, this.gb); gl.bufferData(gl.ARRAY_BUFFER, this.V.subarray(0, this.nv * 9), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, this.nv); gl.disable(gl.BLEND); this.nv = 0;
  }
  render(dt, draw, extra, under) {
    const gl = this.gl; this.t += dt; if (!this.cur || !this.world) return; const L = LIGHTS[this.cur], W = this.world; this.resize(); this.fishTint = L.fish;
    for (const r of this.rip) r[2] += dt; this.rip = this.rip.filter(r => r[2] < 5);
    const S = this.pS, u = S.u, B = (n, t, loc) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, n); }, list = this.visible(extra);
    const common = (mode, h) => {
      gl.disable(gl.BLEND); gl.useProgram(S.p); B(0, this.plates[this.cur], u.uSky); B(1, mode ? this.tN : this.tM, u.uRefl); B(2, this.tN, u.uNoise); B(3, this.tW, u.uW); gl.uniform1i(u.uMode, mode); gl.uniform1f(u.uLod, Math.max(0, Math.log2(1303.8 / (this.f * h * .5))));
      gl.uniform1f(u.uYaw, this.yaw); gl.uniform1f(u.uPitch, this.pitch); gl.uniform1f(u.uF, this.f); gl.uniform1f(u.uAsp, this.asp); gl.uniform1f(u.uT, this.t + 40); gl.uniform3f(u.uE, this.ex, this.ey, this.ez); gl.uniform4f(u.uWo, W.x0, W.z0, 1 / (W.w * CELL), 1 / (W.h * CELL));
      gl.uniform1f(u.uFog, L.fog); gl.uniform1f(u.uChop, L.chop); gl.uniform1f(u.uGain, L.gain); gl.uniform3fv(u.uMist, L.mist); gl.uniform3fv(u.uUnder, L.under); gl.uniform3fv(u.uBed, L.bed); gl.uniform3fv(u.uTint, L.tint);
      const K = new Float32Array(32); W.rocks.map(r => [Math.hypot(r[0] - this.ex, r[1] - this.ez), r]).sort((a, b) => a[0] - b[0]).slice(0, 8).forEach(([d, r], i) => { if (d < 34) K.set([r[0], r[1], r[2], r[3]], i * 4); }); gl.uniform4fv(u.uRock, K);
      const R = new Float32Array(64); this.rip.forEach((r, i) => R.set(r, i * 4)); gl.uniform4fv(u.uRip, R); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tN);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fr); gl.viewport(0, 0, this.mw, this.mh); common(1, this.mh); this.cards(list, true, L); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tM); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.sw, this.sh); common(0, this.sh); this.strokes(under); this.cards(list, false, L); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tN);
    this.strokes(draw);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.useProgram(this.pP.p); const w = this.pP.u;
    B(0, this.tS, w.uScene); gl.generateMipmap(gl.TEXTURE_2D); B(1, this.tN, w.uNoise); B(2, this.tG, w.uGrain);
    gl.uniform2f(w.uRes, this.cv.width, this.cv.height); gl.uniform4fv(w.uMar, this.margin); gl.uniform1f(w.uDpr, this.dpr); gl.uniform1f(w.uFade, this.fade);
    gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
