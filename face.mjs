import { FaceLandmarker, FilesetResolver } from './vision_bundle.mjs'
let model
export async function locate(image) {
  const dir=new URL('.',import.meta.url).href
  if(!model){
    const files=await FilesetResolver.forVisionTasks(dir.slice(0,-1))
    model=await FaceLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:dir+'face_landmarker.task',delegate:'CPU'},
      runningMode:'IMAGE',numFaces:2,minFaceDetectionConfidence:.55
    })
  }
  const faces=model.detect(image).faceLandmarks
  if(faces.length!==1) throw Error(faces.length?'Выберите фото только с одним лицом.':'Не видно лица. Выберите более крупный портрет анфас.')
  const w=image.width,h=image.height
  const p=faces[0].slice(0,468).map(v=>[v.x*w,v.y*h,v.z*w])
  const span=p[263][0]-p[33][0]
  if(span<60||Math.abs(p[263][1]-p[33][1])>span*.26||Math.abs(p[1][0]-(p[33][0]+p[263][0])/2)>.29*span)
    throw Error('Подойдёт портрет крупнее, с прямым взглядом в камеру.')
  return p
}
const eyeA=[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7]
const eyeB=[362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382]
const upper=[78,191,80,81,82,13,312,311,310,415,308]
const lower=[78,95,88,178,87,14,317,402,318,324,308]
const rim=new Set(FaceLandmarker.FACE_LANDMARKS_FACE_OVAL.flatMap(e=>[e.start,e.end]))
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
function shader(gl,type,src){
  const s=gl.createShader(type)
  gl.shaderSource(s,src)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Не получилось запустить 3D. Обновите браузер.')
  return s
}
// Project a textured 3D face mesh over a fixed background. Each eye and the mouth have a separate surface.
export function rig(image,p){
  const w=image.width,h=image.height
  const W=540,H=960
  const view=document.createElement('canvas')
  view.width=W;view.height=H
  const gl=view.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:true})
  if(!gl)throw Error('Браузер не поддерживает WebGL. Откройте страницу в Chrome или Safari с аппаратным ускорением.')
  const program=gl.createProgram()
  gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,'attribute vec2 point;attribute vec2 tex;varying vec2 uv;void main(){uv=tex;gl_Position=vec4(point,0.,1.);}'))
  gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 uv;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,uv);}'))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Не удалось запустить 3D-модель.')
  gl.useProgram(program)
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  const cx=(p[234][0]+p[454][0])/2, cy=p[168][1]
  const fw=p[454][0]-p[234][0], fh=p[152][1]-p[10][1]
  const scale=Math.max(W/w,H/h,Math.min(W*.57/fw,H*.44/fh))
  const left=clamp(cx-W*.5/scale,0,w-W/scale),top=clamp(cy-H*.37/scale,0,h-H/scale)
  const pts=p.concat([[0,0,0],[w,0,0],[w,h,0],[0,h,0]])
  const tri=[468,469,470,470,471,468,...FaceLandmarker.FACE_LANDMARKS_TESSELATION.map(e=>e.start)]
  for(const eye of [eyeA,eyeB]){
    const center=pts.length
    pts.push([0,1,2].map(i=>eye.reduce((sum,j)=>sum+p[j][i],0)/eye.length))
    for(let i=0;i<eye.length;i++)tri.push(eye[i],eye[(i+1)%eye.length],center)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW)
  function attribute(key,arr){
    const slot=gl.getAttribLocation(program,key)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,arr,gl.DYNAMIC_DRAW)
    gl.vertexAttribPointer(slot,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(slot)
  }
  const out=new Float32Array(pts.length*2)
  attribute('tex',new Float32Array(pts.flatMap(([x,y])=>[x/w,y/h])))
  attribute('point',out)
  const lipsX=p[13][0],lipsY=(p[13][1]+p[14][1])/2,mw=p[308][0]-p[78][0]
  const eyes=[eyeA,eyeB].map((e,i)=>({x:pts[472+i][0],y:pts[472+i][1],width:p[e[8]][0]-p[e[0]][0]}))
  const stiffness=pts.map(([x,y,z],i)=>{
    const mx=(x-lipsX)/mw,my=(y-lipsY)/mw
    const mouth=Math.exp(-6.7*mx*mx-13*my*my)
    const jaw=clamp((y-lipsY)/(.15*fh))*.36
    const dist=Math.hypot((x-cx)/fw*2,(y-(p[10][1]+p[152][1])/2)/fh*2)
    const muscle=rim.has(i)||i>=468&&i<472?0:clamp((1-dist)*4)
    const lid=eyes.find(eye=>Math.abs(x-eye.x)<eye.width*.65&&Math.abs(y-eye.y)<eye.width*.4)
    return {muscle,mouth,jaw,lid,side:lower.includes(i)?1:upper.includes(i)?-1:my>0?1:-1}
  })
  const screen=i=>[(out[i*2]+1)*W/2,(1-out[i*2+1])*H/2]
  function frame(ctx,t,vowel,round){
    const yaw=.038*Math.sin(t*2.27)+.013*Math.sin(t*4),pitch=.021*Math.sin(t*3.07)+.009*vowel
    const blink=Math.max(...[1.48,4.32,8.62].map(at=>Math.exp(-Math.pow((t-at)/.065,2))))
    const open=.163*mw*vowel
    for(let i=0;i<pts.length;i++){
      const [x,y,z]=pts[i]
      const {muscle,mouth,jaw,lid,side}=stiffness[i]
      let xx=x,yy=y
      if(muscle){
        const dx=x-cx,dy=y-cy,dz=z-p[234][2]
        const depth=dz*Math.cos(yaw)-dx*Math.sin(yaw)
        const px=dx*Math.cos(yaw)+dz*Math.sin(yaw)
        const py=dy*Math.cos(pitch)-depth*Math.sin(pitch)
        const perspective=1+(dz-depth*Math.cos(pitch)-dy*Math.sin(pitch))/(fw*4)
        xx+=(px*perspective-dx)*muscle
        yy+=(py*perspective-dy)*muscle
        yy+=open*muscle*(mouth*(side>0?.76:-.24)+jaw)
        xx-=round*(x-lipsX)*.27*mouth
        if(lid){
          yy+=(lid.y+.04*lid.width-y)*blink*clamp(1-Math.abs((x-lid.x)/lid.width)**4*8)*clamp(1.22-Math.abs((y-lid.y)/lid.width)*2.95)
        }
      }
      out[i*2]=(xx-left)*scale*2/W-1;out[i*2+1]=1-(yy-top)*scale*2/H
    }
    gl.bufferSubData(gl.ARRAY_BUFFER,0,out)
    gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)
    ctx.drawImage(view,0,0)
    const [lx,ly]=screen(13),[bx,by]=screen(14)
    if(by-ly>1.4){
      ctx.save()
      ctx.beginPath()
      for(const i of [...upper,...lower.slice().reverse()])ctx.lineTo(...screen(i))
      ctx.closePath()
      ctx.clip()
      ctx.fillStyle='#391e21';ctx.fill()
      ctx.fillStyle='#854846'
      ctx.beginPath();ctx.ellipse(bx,by+2,.31*mw*scale,Math.max(1,(by-ly)*.36),0,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#ddc7b9'
      ctx.beginPath();ctx.ellipse(lx,ly-1,.37*mw*scale,Math.min(mw*scale*.054,(by-ly)*.39),0,0,Math.PI*2);ctx.fill()
      ctx.restore()
    }
  }
  return {frame,dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext()}}
}
