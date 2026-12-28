// The brook trout: a sculpted fish on a flexing spine. The skull stays stiff, the body bends behind it, the jaw and fins move on their own.
import { MESH, SPAN } from './troutmesh.js';
const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// o: x y z (middle of the fish), len, yaw (0 faces +z), pitch (nose up), roll, phase & amp (tail beat), bend (whole-body curl), arch (back humped or hollow), gape (mouth), flare (fins)
export function spine(o) {
  const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), cr = Math.cos(o.roll), sr = Math.sin(o.roll);
  const F = [sy * cp, sp, cy * cp], R0 = [cy, 0, -sy], U0 = [-sy * sp, cp, -cy * sp], R = [0, 1, 2].map(i => R0[i] * cr + U0[i] * sr), U = [0, 1, 2].map(i => U0[i] * cr - R0[i] * sr);
  const L = o.len / 1.13, out = []; let P = [0, 0, 0]; const M = 36;
  for (let i = 0; i <= M; i++) { // nose to tail tip, turning a little at every vertebra behind the skull
    const s = i / M * 1.13, q = s < .3 ? .2 + Math.pow(Math.max(0, s - .1), 2) * 2.5 : s, a = o.bend * (q - .38) * 1.5 + o.amp * (.25 + q * q * 1.5) * Math.sin(o.phase - q * 5.2), b = (o.arch || 0) * (q - .42) * 1.4;
    const f = unit([0, 1, 2].map(k => F[k] * Math.cos(a) * Math.cos(b) + R[k] * Math.sin(a) + U[k] * Math.sin(b))), r = unit([0, 1, 2].map(k => R[k] * Math.cos(a) - F[k] * Math.sin(a))), u = cross(f, r); out.push({ s, P, f, r, u }); P = add(P, f, -L * 1.13 / M);
  }
  const m = out[15].P, c = [o.x - m[0], o.y - m[1], o.z - m[2]]; for (const q of out) q.P = add(q.P, c, 1); out.L = L; return out;
}

const VS = `#version 300 es
precision highp float; in vec3 p; in vec2 m; in vec2 u; out vec2 vu; out vec3 vP,vR,vU,vF; flat out float vk; out float vs;
uniform vec3 uS[111]; uniform vec4 uCam,uEye; uniform float uAsp,uL,uJaw,uSway,uCurl; uniform vec4 uFin; invariant gl_Position;
void turn(inout vec2 a,float t){ float c=cos(t),s=sin(t); a=vec2(a.x*c-a.y*s,a.x*s+a.y*c); }
void main(){ vec3 q=p*${SPAN.toFixed(1)}; float k=floor(m.x*255.+.5), w=m.y; vec3 ex=vec3(1,0,0),ey=vec3(0,1,0),ez=vec3(0,0,1); vu=u; vk=k; vs=q.z;
  if(k==1.){ float t=uJaw*w; vec2 h=vec2(-.0245,.108), d=q.yz-h; turn(d,-t); q.yz=h+d; ey=vec3(0,cos(t),-sin(t)); ez=vec3(0,sin(t),cos(t)); }        // the jaw swings from the corner of the mouth
  else if(k==2.){ float r=max(0.,abs(q.y)-.05); q.x+=uSway*w*w*(.05+r*.6)+uCurl*q.y*q.y*2.2*smoothstep(.98,1.1,q.z); }
  else if(k>2.5&&k<6.5){ bool pec=k<4.5; float sd=(k==3.||k==5.)?1.:-1., t=(pec?(sd>0.?uFin.x:uFin.y):(sd>0.?uFin.z:uFin.w))*(.55+.45*w*w)*sd; vec2 h=pec?vec2(.0330*sd,-.0660):vec2(.0250*sd,-.1095), d=q.xy-h; turn(d,t); q.xy=h+d; ex=vec3(cos(t),sin(t),0); ey=vec3(-sin(t),cos(t),0); }
  float x=clamp(q.z/1.13*36.,0.,35.999); int i=int(x); float t=x-float(i); vec3 P=mix(uS[i*3],uS[i*3+3],t),R=normalize(mix(uS[i*3+1],uS[i*3+4],t)),U=normalize(mix(uS[i*3+2],uS[i*3+5],t)),F=cross(R,U);
  P-=F*(q.z-x/36.*1.13)*uL; P+=(R*q.x+U*q.y)*uL; vP=P; vR=R*ex.x+U*ex.y; vU=R*ey.x+U*ey.y-F*ey.z; vF=-(R*ez.x+U*ez.y-F*ez.z);
  vec3 e=P-uEye.xyz; float cy=cos(uCam.x),sy=sin(uCam.x),cp=cos(uCam.y),sp=sin(uCam.y),a=e.x*cy-e.z*sy,b=e.x*sy+e.z*cy,yy=e.y*cp-b*sp,zz=b*cp+e.y*sp;
  gl_Position=vec4(a*uCam.z/uAsp,yy*uCam.z,zz*1.002-.1002,zz); }`;
const FS = `#version 300 es
precision highp float; in vec2 vu; in vec3 vP,vR,vU,vF; flat in float vk; in float vs; out vec4 o;
uniform sampler2D uSkin,uRel,uNoise; uniform vec4 uEye; uniform vec3 uSun,uTint; uniform float uT,uAl,uVeil,uMurk; uniform int uPass;
void main(){ bool fin=vk>1.5&&vk<6.5; float sub=clamp(-vP.y/.05+.1,0.,1.), b=sub*uMurk*min(1.,.16-vP.y*1.05);
  vec4 f=texture(uSkin,vu,-.5+3.2*smoothstep(.15,1.,b)); if(!fin&&f.a<.5) discard; if(uPass==0){ o=vec4(0.); return; } if(f.a<.03) discard;
  vec3 e=normalize(uEye.xyz-vP), k=texture(uRel,vu,-.4).rgb*2.-1., n=normalize(vR*k.x+vU*k.y+vF*k.z); if(fin&&dot(n,e)<0.) n=-n;
  vec3 h=normalize(e+uSun); float dl=max(0.,dot(n,uSun)), d=dl*.80+(n.y*.5+.5)*.30, nh=max(0.,dot(n,h)), gl=vk>6.5?1.:0.;
  float m=texture(uNoise,vec2(vs*1.7,vu.y*1.9)).r, l=d+(m-.5)*.20; if(fin) l+=.30*max(0.,-dot(n,uSun));       // light comes through a fin
  float lit=smoothstep(.17,.36,l), hi=smoothstep(.52,.76,l); vec3 c=f.rgb*(.62+.24*lit+.26*hi+.26*l); c*=mix(vec3(.80,.92,1.13),vec3(1.09,1.02,.91),lit*.6+hi*.4);  // three washes, cool in the shade
  c+=vec3(.16,.19,.20)*pow(1.-max(0.,dot(n,e)),3.)*(.3+.7*max(0.,n.y))*(1.-sub);                              // sky along the wet back
  float s=(pow(nh,16.)*.68+pow(nh,90.)*.9)*(1.-sub*.85)*(fin?.35:1.); s=max(s,gl*pow(nh,220.)*1.6*(1.-sub)); c=mix(c,vec3(.985,.97,.92),smoothstep(.40,.86,s+(m-.5)*.34)*.66); // and bare paper where it shines
  c=mix(c,c*vec3(.90,.80,.60)+vec3(.045,.045,.03),smoothstep(0.,.25,b)); float a=1.;
  if(b>0.){ float g=dot(c,vec3(.33)); c=mix(c,vec3(.36,.35,.22)*(.40+1.45*g),smoothstep(.22,.95,b)*.72);      // tea-coloured water takes the colour out of it
    float w=texture(uNoise,vec2(gl_FragCoord.x*.0011+uT*.012,gl_FragCoord.y*.0095+uT*.07)).b; a=mix(1.,.40+.65*smoothstep(.25,.60,w),smoothstep(.1,.5,b)); } // and the surface keeps closing over it
  if(vP.y<0.){ a*=max(uVeil>0.?.06:.34,exp(vP.y*(uVeil>0.?uVeil:1.25))); if(uVeil>0.){ if(!fin){ float q=abs(dot(n,e)); a*=1.-sub*(1.-q*sqrt(q))*.97; a*=mix(1.,.62,smoothstep(.70,1.,vs)*sub); if(vk>6.5) c=mix(c,vec3(.24,.23,.17),.75*sub); } else a*=.72; float y=dot(c,vec3(.33)); c=mix(c,mix(vec3(y),vec3(.30,.32,.25)*(.5+y),.5),.52*sub)*mix(1.,.66,sub); a=min(1.,a*mix(1.,1.12,sub)); } }
  else c=mix(c,c*vec3(.72,.76,.72),smoothstep(.02,0.,vP.y)*.6);                                              // wet and dark right at the waterline
  if(fin) a*=f.a*mix(1.,.34,smoothstep(.12,.5,b)); a=min(1.,a*uAl); c*=uTint; o=vec4(c*a,a); }`;

export class Trout { // everything the graphics chip needs, kept once
  constructor(gl, prog) {
    this.gl = gl; this.P = prog(VS, FS); const un = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
    this.M = MESH.map(m => { const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, un(m.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, un(m.i), gl.STATIC_DRAW);
      for (const [n, k, t, o] of [['p', 3, gl.SHORT, 0], ['m', 2, gl.UNSIGNED_BYTE, 6], ['u', 2, gl.UNSIGNED_SHORT, 8]]) { const l = gl.getAttribLocation(this.P.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, t, true, 12, o); } gl.bindVertexArray(null); return { va, nb: m.nb, n: m.n }; });
    this.buf = new Float32Array(333);
  }
  draw(r, o, sun, S) {
    const gl = this.gl, { p, u } = this.P, B = this.buf, M = this.M[o.lod || 0], ph = o.phase; S.forEach((q, i) => { B.set(q.P, i * 9); B.set(q.r, i * 9 + 3); B.set(q.u, i * 9 + 6); });
    gl.useProgram(p); [[r.tF, u.uSkin], [r.tR, u.uRel], [r.tN, u.uNoise]].forEach(([t, l], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); });
    gl.uniform3fv(u.uS, B); gl.uniform4f(u.uCam, r.yaw, r.pitch, r.f, 0); gl.uniform4f(u.uEye, r.ex, r.ey, r.ez, 0); gl.uniform1f(u.uAsp, r.asp); gl.uniform1f(u.uL, S.L); gl.uniform1f(u.uT, r.t); gl.uniform1f(u.uAl, o.alpha ?? 1); gl.uniform1f(u.uVeil, o.veil || 0); gl.uniform1f(u.uMurk, o.murk ?? 1);
    gl.uniform3fv(u.uSun, unit(sun)); gl.uniform3fv(u.uTint, r.fishTint); gl.uniform1f(u.uJaw, (o.gape || 0) * .62); gl.uniform1f(u.uSway, Math.sin(ph * .7) * .5 - o.bend * .35); gl.uniform1f(u.uCurl, -Math.cos(ph - 5) * Math.min(1, o.amp * 3));
    const fl = (o.flare || 0) * .55, tuck = Math.min(.45, Math.max(0, o.amp - .12) * 2.2) * (1 - (o.flare || 0)), W = (q, k) => Math.sin(ph * .5 + q) * .20 * k + fl - tuck; gl.uniform4f(u.uFin, W(1, 1), W(-1.3, 1), W(2.2, .7), W(-.2, .7));
    gl.bindVertexArray(M.va); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.uniform1i(u.uPass, 0); gl.drawElements(gl.TRIANGLES, M.nb, gl.UNSIGNED_SHORT, 0); // first the solid body, so nothing shows through itself
    gl.colorMask(true, true, true, true); gl.uniform1i(u.uPass, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, M.n, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
  }
}
export function drawTrout(r, o, sun) { const S = spine(o); r.solid(o, sun, S); return S[0].P; }
