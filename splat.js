import * as T from 'three'

// A single transparent draw, evaluated separately for each eye. The edge
// profile, melt channels and detached droplets share the same ink treatment.
export function snowSplat(parent) {
  const uniforms = {
    age: { value: 0 },
    variation: { value: 0 },
    strength: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 screen;
      void main(){
        screen=position.xy*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 screen;
      uniform float age,variation,strength;
      float rand(float x){return fract(sin(x*15.61+variation)*4273.12);}
      float joinBlobs(float a,float b,float k){
        float h=max(k-abs(a-b),0.);
        return min(a,b)-h*h*.25/k;
      }
      void main(){
        float melt=smoothstep(.18,1.88,age);
        float splash=smoothstep(0.,.105,age);
        float fall=age*age;
        vec2 p=(screen-vec2(.09*sin(variation),.07-.23*fall))/(.5+.5*splash);
        p.x*=.88;
        float a=atan(p.y,p.x);
        float r=.514+.034*sin(6.*a+variation)+.045*cos(10.*a)+.017*sin(17.*a);
        float field=length(p)-r*(1.-.55*melt);
        for(int i=0;i<15;i++){
          float n=float(i);
          float angle=n*2.39996+variation;
          vec2 axis=vec2(sin(angle),cos(angle));
          float reach=(.47+rand(n)*.22)*(1.-.63*melt);
          vec2 q=p-axis*clamp(dot(p,axis),0.,reach);
          field=joinBlobs(field,length(q)-(.063+.07*rand(n+2.))*(1.-.7*melt),.075);
          vec2 drop=p-axis*reach*(1.32+.48*rand(n+7.));
          drop.y+=fall*(.2+.75*rand(n+9.));
          field=min(field,length(drop)-(.018+.04*rand(n+8.))*(1.-melt));
        }
        for(int i=0;i<7;i++){
          float n=float(i);
          float x=(n-3.)*.145*(1.-.37*melt);
          float y=-.26+abs(x)*.23;
          float t=max(0.,age-.12-.21*rand(n));
          float tip=y-t*t*(.36+.63*rand(n+7.));
          float width=(.021+.023*rand(n+4.))*(1.-.56*melt);
          float drip=length(p-vec2(x,clamp(p.y,tip,y)))-width;
          drip=joinBlobs(drip,length(p-vec2(x,tip))-.052*(1.-.46*melt),.024);
          field=joinBlobs(field,drip,.049);
        }
        float aa=max(.001,fwidth(field));
        float opacity=(1.-smoothstep(-aa,aa,field))*(1.-smoothstep(.66,1.75,age))*strength;
        vec3 color=mix(vec3(.70,.82,.89),vec3(1.,.999,.975),smoothstep(.013,.082,-field+.043*p.y));
        color=mix(vec3(.10,.13,.18),color,1.-smoothstep(-.009-aa,-.009+aa,field));
        gl_FragColor=vec4(color,opacity);
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  mesh.visible = false
  parent.add(mesh)
  let start = -Infinity
  return {
    hit(time, xr) {
      start = time
      uniforms.variation.value += 1.37
      uniforms.strength.value = xr ? 0.74 : 0.97
    },
    reset() {
      start = -Infinity
      mesh.visible = false
    },
    step(time) {
      uniforms.age.value = time - start
      mesh.visible = time - start < 1.75
    },
  }
}
