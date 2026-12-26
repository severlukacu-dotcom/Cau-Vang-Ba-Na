import * as T from 'three'
import { V, rng } from './art'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js'

function noiseTexture() {
  const r = rng(848),
    n = 64,
    arr = new Uint8Array(n * n * n)
  for (let i = 0; i < arr.length; i++) arr[i] = r() * 256
  const tex = new T.Data3DTexture(arr, n, n, n)
  tex.format = T.RedFormat
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.wrapS = tex.wrapR = tex.wrapT = T.RepeatWrapping
  tex.needsUpdate = true
  return tex
}
const vert = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const common = `
varying vec2 v;uniform float clock,moon,ink,veil,ritual,nearP,farP,budget;uniform mat4 inverseP,world;uniform vec3 sun;
uniform highp sampler3D field;
vec3 ray(){vec4 p=inverseP*vec4(v*2.-1.,1.,1.);return normalize(mat3(world)*p.xyz);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec3 p){return texture(field,p*.015625).r;}
vec3 mode(vec3 a,vec3 b,vec3 c){return mix(mix(a,b,moon),c,ink);}
float viewDepth(float z){return nearP*farP/max(.005,(farP-(farP-nearP)*z));}
`
const sky =
  common +
  `
void main(){
 vec3 d=ray();
 float h=max(0.,d.y);
 float l=distance(d,sun);
 float middle=exp(-h*11.);
 vec3 zenith=mode(vec3(.027,.067,.15),vec3(.002,.005,.027),vec3(.038,.214,.54));
 vec3 horizon=mode(vec3(1.83,.42,.129),vec3(.075,.119,.265),vec3(.99,1.65,1.91));
 vec3 col=mix(zenith,horizon,middle);
 col+=mode(vec3(.38,.052,.02),vec3(.01,.017,.045),vec3(.031,.05,.092))*exp(-abs(h-.095)*14.);
 vec2 uv=d.xz/(.14+abs(d.y));
 vec3 p=vec3(uv.x*2.1+clock*.009,uv.y*2.2,.91);
 float mist=noise(p)*.52+noise(p*2.1)*.26+noise(p*4.4)*.13+noise(p*9.)*.064+noise(p*18.)*.031;
 float cirrus=smoothstep(.45,.8,mist)*smoothstep(-.031,.08,d.y);
 col=mix(col,mode(vec3(1.55,.567,.244),vec3(.048,.065,.142),vec3(1.6,1.85,2.15)),cirrus*.69);
 vec3 sunlight=mode(vec3(1.55,.761,.193),vec3(.12,.2,.55),vec3(.38,.33,.217));
 col+=sunlight*(.46*exp(-l*5.5)+.68*exp(-l*14.)+.79*exp(-l*39.));
 float disk=1.-smoothstep(.035,.0365,l);
 col=mix(col,mode(vec3(4.27,2.92,.78),vec3(.98,1.56,2.13),vec3(2.83,2.5,1.62)),disk);
 vec2 stars=vec2(atan(d.x,d.z+.000001),asin(clamp(d.y,-1.,1.)))*459.;
 float star=hash(floor(stars));float b=length(fract(stars)-.5);
 col+=moon*step(.990,star)*(1.-smoothstep(.0,.38,b))*(.8+.43*sin(clock*2.+star*2900.))*vec3(.67,.91,1.5);
 gl_FragColor=vec4(col,1.);
}`
const clouds =
  common +
  `
uniform sampler2D depthMap;
float density(vec3 p){
 vec3 q=p*vec3(.044,.078,.044);
 q.x+=clock*.028;q.z-=clock*.019;
 float f=noise(q)*.568; q=q*2.09+vec3(1.83,.057*clock,4.2);
 f+=noise(q)*.26; if(budget<12.)return f+noise(q*2.14)*.122+.05;q=q*2.14+vec3(.73,3.1,2.7);
 f+=noise(q)*.117+noise(q*2.17)*.065+noise(q*4.24)*.04;
 return f;
}
float mass(vec3 p){
 float height=p.y+17.+ink*6.-veil*14.;
 return density(p)-.644-height*.021;
}
void main(){
 vec3 ro=world[3].xyz,rd=ray();
 float dz=dot(rd,-world[2].xyz);
 float stopAt=viewDepth(texture2D(depthMap,v).x)/max(.03,dz);
 float top=-3.-ink*6.+veil*14.;
 if(rd.y>=-.0001&&ro.y>top){gl_FragColor=vec4(0.);return;}
 float enter=ro.y>top?(top-ro.y)/min(-.0001,rd.y):0.;
 float leave=rd.y<-.0001?(-46.-ro.y)/min(rd.y,-.0001):(top-ro.y)/max(rd.y,.0001);
 float endT=min(540.,min(stopAt,leave));
 if(enter>=endT){gl_FragColor=vec4(0.);return;}
 float dt=clamp((endT-enter)/budget,.36,248./budget);
 float t=enter+dt*hash(gl_FragCoord.xy);
 float cosL=clamp(dot(rd,sun),0.,1.);
 vec3 cold=mode(vec3(.034,.072,.157),vec3(.019,.036,.089),vec3(.16,.31,.43));
 vec3 warm=mode(vec3(1.25,.67,.48),vec3(.275,.425,.754),vec3(1.53,1.7,1.94));
 vec4 acc=vec4(0.);
 vec3 ld=normalize(sun+vec3(.2,.59,0.));
 for(int i=0;i<32;i++){
  if(float(i)>budget+1.||t>endT||acc.a>.987)break;
  vec3 pt=ro+rd*t;
  float rho=mass(pt);
  if(rho>0.){
   float light=clamp(.43+(rho-mass(pt+ld*5.14))*2.57,0.,1.);
   float sh=clamp(.26+.022*(pt.y+17.+ink*6.-veil*14.)+.76*light-.84*rho,0.,1.);
   vec3 c=mix(cold,warm,sh);
   c+=warm*(.31*pow(cosL,9.)+.13*ritual)*light;
   c=mix(c,mix(cold,warm,.81),smoothstep(174.,429.,t)*.83);
   float alpha=1.-exp(-rho*dt*.9);
   acc+=vec4(c*alpha,alpha)*(1.-acc.a);
  }
  t+=dt;
 }
 gl_FragColor=acc;
}`
const layer = `varying vec2 v;uniform sampler2D image,cloud;
void main(){vec4 fog=texture2D(cloud,v);vec3 col=texture2D(image,v).rgb;
gl_FragColor=vec4(col*(1.-fog.a)+fog.rgb,1.);}`
const finish =
  common +
  `
 uniform sampler2D tDiffuse,fastFog;uniform float motion;uniform vec2 solar,apex;uniform float ratio,visibleSun;
 void main(){
  vec3 c=texture2D(tDiffuse,v).rgb;
  if(motion>.5){
   vec4 fog=texture2D(fastFog,v);
   c=c*(1.-fog.a)+fog.rgb;
  }
  vec2 p=(v-.5)*vec2(ratio,1.);
  vec2 s=(v-solar)*vec2(ratio,1.),a=(v-apex)*vec2(ratio,1.);
  float h=length(s);
  float theta=atan(s.x,s.y+.00001);
  float star=pow(.5+.5*sin(15.*theta+clock*.061+sin(theta*31.)),4.)*.25+pow(.5+.5*sin(theta*51.-clock*.086),7.)*.12;
  float t=atan(a.x,a.y+.00001);
  float shaft=pow(.5+.5*sin(t*24.+sin(t*46.+clock*.37)),4.)+.31*sin(t*12.+clock*.17);
  c+=vec3(1.,.509,.14)*(star+.095)*exp(-h*3.8)*visibleSun*(1.-moon)*(.27-.18*ink);
  c+=ritual*vec3(1.,.56,.153)*(.192*shaft+.13)*exp(-length(a)*2.3)*smoothstep(.03,.13,length(a));
  c+=max(.0,1.-moon-ink)*vec3(1.,.383,.085)*.47*exp(-h*5.)*visibleSun;
  c=mix(c,vec3(.82,.96,.925)*dot(c,vec3(.3,.6,.1)),veil*.59);
  c*=1.-.4*smoothstep(.27,1.16,length(p*vec2(.93,1.44)));
  c=pow(max(c,vec3(0.)),vec3(1.086));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(hash(gl_FragCoord.xy+.5)-.5)*.014;
 }`
export function atmosphere(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  mobile: boolean,
) {
  const sun = new V(1.265, 0.112, -1).normalize()
  const u = {
    budget: { value: mobile ? 17 : 27 },
    motion: { value: 0 },
    veil: { value: 0 },
    inverseP: { value: camera.projectionMatrixInverse },
    world: { value: camera.matrixWorld },
    clock: { value: 0 },
    ink: { value: 0 },
    moon: { value: 0 },
    ritual: { value: 0 },
    sun: { value: sun },
    field: { value: noiseTexture() },
    nearP: { value: camera.near },
    farP: { value: camera.far },
  }
  const sceneTarget = new T.WebGLRenderTarget(2, 2, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType),
    samples: 0,
  })
  const cloudTarget = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  // Allocate a second, smaller pair of targets once. Resizing on every gesture
  // would force a full WebGL framebuffer rebuild on iOS.
  const draftScene = new T.WebGLRenderTarget(2, 2, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType),
    samples: 0,
  })
  const draftCloud = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const depth = { value: sceneTarget.depthTexture }
  function pass(frag: string, uniforms: any) {
    return new T.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms,
      depthWrite: false,
      depthTest: false,
    })
  }
  const bg = pass(sky, u)
  bg.vertexShader = vert.replace('0.,1.', '1.,1.')
  bg.depthTest = true
  const skyPlane = new T.Mesh(new T.PlaneGeometry(2, 2), bg)
  skyPlane.renderOrder = 9
  skyPlane.frustumCulled = false
  scene.add(skyPlane)
  const cloudQuad = new FullScreenQuad(pass(clouds, { ...u, depthMap: depth }))
  const mergeQuad = new FullScreenQuad(
    pass(layer, { cloud: { value: cloudTarget.texture }, image: { value: sceneTarget.texture } }),
  )
  class World extends Pass {
    render(r: T.WebGLRenderer, write: T.WebGLRenderTarget) {
      r.setRenderTarget(sceneTarget)
      r.clear()
      r.render(scene, camera)
      r.setRenderTarget(cloudTarget)
      cloudQuad.render(r)
      r.setRenderTarget(write)
      mergeQuad.render(r)
    }
  }
  const composer = new EffectComposer(renderer)
  composer.addPass(new World())
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.9, 0.28, 1.31)
  bloom.bloomTintColors.forEach((t, i) => t.setScalar([0.45, 0.343, 0.26, 0.164, 0.088][i]))
  composer.addPass(bloom)
  const fxaa = new ShaderPass(FXAAShader)
  composer.addPass(fxaa)
  const solar = new T.Vector2(),
    apex = new T.Vector2(),
    vis = { value: 1 },
    ratio = { value: 1 }
  const composite = new ShaderPass(
    pass(finish, {
      ...u,
      solar: { value: solar },
      apex: { value: apex },
      visibleSun: vis,
      ratio,
      fastFog: { value: draftCloud.texture },
      tDiffuse: { value: null },
    }),
  )
  composer.addPass(composite)
  const fastFinal = new FullScreenQuad(composite.material)
  return {
    resize(w: number, h: number) {
      composer.setSize(w, h)
      sceneTarget.setSize(w, h)
      const resolution = mobile ? 0.34 : 0.48
      cloudTarget.setSize(Math.ceil(w * resolution), Math.ceil(h * resolution))
      const factor = Math.min(0.84, Math.sqrt(235000 / (w * h)))
      draftScene.setSize(Math.ceil(w * factor), Math.ceil(h * factor))
      draftCloud.setSize(Math.ceil(w * factor * 0.295), Math.ceil(h * factor * 0.295))
      bloom.setSize(Math.ceil(w * (mobile ? 0.34 : 0.56)), Math.ceil(h * (mobile ? 0.34 : 0.56)))
      fxaa.uniforms.resolution.value.set(1 / w, 1 / h)
      ratio.value = w / h
    },
    get draft() {
      return [draftScene.width, draftScene.height]
    },
    render(t: number, n: number, i: number, r: number, mist = 0, quick = false) {
      sun.set(1.265, 0.112 + i * 0.36 + n * 0.05, -1).normalize()
      u.veil.value = mist
      u.clock.value = t
      u.moon.value = n
      u.ink.value = i
      u.ritual.value = r
      camera.updateMatrixWorld()
      const sp = camera.position.clone().addScaledVector(sun, 80).project(camera),
        ap = new V(0, 11, 0).project(camera)
      solar.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5)
      apex.set(ap.x * 0.5 + 0.5, ap.y * 0.5 + 0.5)
      vis.value = sp.z > 1 ? 0 : 1
      bloom.threshold = 1.435 - 0.388 * n
      bloom.strength = 0.89 + n * 0.09 + r * 0.08
      u.budget.value = quick ? 9 : mobile ? 17 : 27
      u.motion.value = +quick
      depth.value = quick ? draftScene.depthTexture : sceneTarget.depthTexture
      if (quick) {
        renderer.setRenderTarget(draftScene)
        renderer.render(scene, camera)
        renderer.setRenderTarget(draftCloud)
        cloudQuad.render(renderer)
        renderer.setRenderTarget(null)
        composite.uniforms.tDiffuse.value = draftScene.texture
        fastFinal.render(renderer)
      } else {
        bloom.enabled = !mobile || n > 0.1 || r > 0.05
        composer.render(0)
      }
    },
  }
}
