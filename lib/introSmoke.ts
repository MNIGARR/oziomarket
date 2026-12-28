/**
 * Girişin pərdəsi: motorun izi çəhrayı fonu yarır, yarığın kənarında tüstü burulur, içində səhifə görünür.
 * Tüstü GPU-da hesablanır (WebGL). Nəticə şəffaf kətandır, introScene onu öz canvas-ına çəkir.
 */

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

/* Uzunluqlar ekranın hündürlüyü ilə ölçülür (hündürlük = 1), y aşağı artır */
const FRAGMENT = `
precision highp float;
uniform vec2 size;    // kətan, piksel
uniform float t;      // gedişdən keçən saniyə
uniform vec2 start;   // gedəndə arxa təkərin yerə dəydiyi nöqtə
uniform float run;    // motorun gedişdə keçdiyi yol
uniform float ride;   // həmin yolun müddəti
uniform float grow;   // yarığın tam açılma müddəti
uniform vec3 pink;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.,a=.5;
  for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}
  return v;
}

void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size.y;
  float dx=p.x-start.x,dy=p.y-start.y;

  // Motor bu sütundan nə vaxt keçib və o vaxtdan yarıq nə qədər açılıb
  // (yolun əvvəlində əyri çox dikdir: orada toxunan düz xətt götürülür ki, kənar sınmasın)
  float near=.22*run,at=ride*pow(.22,1./2.3),slope=at/2.3/near;
  float right=dx>near?ride*pow(dx/run,1./2.3):at+slope*(dx-near);
  float left=at-slope*near-dx*.28;
  float gap=max(.12-abs(right-left),0.)/.12;
  float passed=max(right,left)+gap*gap*.03;
  float age=t-passed;
  float open=clamp(age/grow,0.,1.);
  float reach=max(start.y,1.-start.y)+.34;
  float wide=-.14+(reach+.14)*pow(open,1.45);

  // Tüstü yarıqla birgə kənara itələnir və motorun arxasınca dartılır
  vec2 q=vec2(dx*.8-t*.35,dy*(1.-.75*max(wide,0.)/(abs(dy)+max(wide,0.)+.15)))*4.;
  vec2 warp=vec2(fbm(q+vec2(0.,t*.5)),fbm(q+vec2(5.2,1.3-t*.4)));
  vec2 w=q+1.7*warp;
  float n=fbm(w);
  float lit=clamp(.5+(n-fbm(w+vec2(-.12,-.2)))*1.9,0.,1.); // işıq yuxarı soldan

  float s=wide-abs(dy)+(n-.5)*.34;
  float curtain=1.-smoothstep(-.015,.035,s);
  // Yarığın kənarında sıx, səhifəyə doğru seyrəlir, pərdənin üstünə azca daşır
  float band=smoothstep(-.17,-.01,s)*(1.-smoothstep(.02,.2,s));
  float wisps=smoothstep(.3,.62,n)*(1.-smoothstep(.1,.42,s))*smoothstep(-.02,.05,s)*.55;
  float smoke=clamp(max(band*smoothstep(.18,.5,n+band*.32),wisps),0.,1.);
  smoke*=smoothstep(0.,.08,age)*(1.-smoothstep(grow*.75,grow*1.15,age));

  vec3 tone=mix(vec3(.9,.81,.85),vec3(1.),smoothstep(.1,.8,lit));
  float alpha=smoke+curtain*(1.-smoke);
  gl_FragColor=vec4(tone*smoke+pink*curtain*(1.-smoke),alpha);
}`;

export type Wake = { x: number; y: number; run: number; ride: number; grow: number };

/** WebGL yoxdursa null qaytarır */
export function makeSmoke(pink: [number, number, number]) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { size: at("size"), t: at("t"), start: at("start"), run: at("run"), ride: at("ride"), grow: at("grow") };
  gl.uniform3fv(at("pink"), pink);

  return {
    canvas,
    /** Tüstü yumşaqdır: az piksellə hesablanıb böyüdülür */
    fit(w: number, h: number) {
      const k = Math.min(1, Math.sqrt(6e5 / (w * h)));
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.size, canvas.width, canvas.height);
    },
    draw(t: number, h: number, wake: Wake) {
      gl.uniform1f(u.t, t);
      gl.uniform2f(u.start, wake.x / h, wake.y / h);
      gl.uniform1f(u.run, wake.run / h);
      gl.uniform1f(u.ride, wake.ride);
      gl.uniform1f(u.grow, wake.grow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
