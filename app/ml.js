/* Fototeca ML: InsightFace SCRFD (det_500m) + ArcFace (w600k_mbf) for people, YOLOv8n + YOLOv8n-cls for animals. Runs locally with onnxruntime-web (wasm). */
(()=>{
let ort=null;const S={},P={};
const ANIMALS={14:'uccello',15:'gatto',16:'cane',17:'cavallo',18:'pecora',19:'mucca',20:'elefante',21:'orso',22:'zebra',23:'giraffa'};
const TPL=[[38.2946,51.6963],[73.5318,51.5014],[56.0252,71.7366],[41.5493,92.3655],[70.7299,92.2041]];
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.charset='utf-8';s.src=src;s.onload=ok;s.onerror=()=>no(new Error('file non caricato: '+src));document.head.append(s)})}
function b64u8(s){const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u}
async function init(){
  if(ort)return;
  if(!window.ort)await loadScript('ort/ort.wasm.min.js');
  ort=window.ort;ort.env.wasm.wasmPaths=new URL('ort/',location.href).href;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
}
let MAN=null;
async function pngBytes(url,len){const b=new Uint8Array(await (await fetch(url)).arrayBuffer());let o=8,W=0;const idat=[];
  while(o<b.length){const L=((b[o]<<24)|(b[o+1]<<16)|(b[o+2]<<8)|b[o+3])>>>0,T=String.fromCharCode(b[o+4],b[o+5],b[o+6],b[o+7]);
    if(T==='IHDR')W=((b[o+8]<<24)|(b[o+9]<<16)|(b[o+10]<<8)|b[o+11])>>>0;if(T==='IDAT')idat.push(b.subarray(o+8,o+8+L));o+=12+L;if(T==='IEND')break}
  const raw=new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const out=new Uint8Array(len);let p=0;for(let r=0;p<len;r++){const st=r*(W+1)+1,n=Math.min(W,len-p);out.set(raw.subarray(st,st+n),p);p+=n}return out}
async function modelBytes(name){
  if(!MAN)MAN=await (await fetch('model/models.json')).json();const parts=MAN[name];if(!parts)throw new Error('modello mancante: '+name);
  const bufs=[];for(let i=0;i<parts.length;i++)bufs.push(await pngBytes('model/'+name+'.'+i+'.png',parts[i]));
  if(bufs.length===1)return bufs[0];const all=new Uint8Array(parts.reduce((a,b)=>a+b,0));let o=0;for(const u of bufs){all.set(u,o);o+=u.length}return all;
}
function sess(name){
  if(!P[name])P[name]=(async()=>{await init();
    const u8=await modelBytes(name);
    S[name]=await ort.InferenceSession.create(u8,{executionProviders:['wasm'],graphOptimizationLevel:'all'});return S[name]})();
  return P[name];
}
function draw(src,sx,sy,sw,sh,size){
  const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d',{willReadFrequently:true});
  x.fillStyle='#000';x.fillRect(0,0,size,size);const sc=size/Math.max(sw,sh);x.drawImage(src,sx,sy,sw,sh,0,0,sw*sc,sh*sc);
  return {d:x.getImageData(0,0,size,size).data,sc};
}
function chw(d,size,mean,std){const n=size*size,f=new Float32Array(3*n);for(let i=0;i<n;i++){f[i]=(d[i*4]-mean)/std;f[n+i]=(d[i*4+1]-mean)/std;f[2*n+i]=(d[i*4+2]-mean)/std}return f}
function iou(a,b){const x1=Math.max(a[0],b[0]),y1=Math.max(a[1],b[1]),x2=Math.min(a[2],b[2]),y2=Math.min(a[3],b[3]);const i=Math.max(0,x2-x1)*Math.max(0,y2-y1);
  return i/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-i||1)}
function nms(l,t){l.sort((a,b)=>b.score-a.score);const k=[];for(const r of l){if(k.every(q=>iou(q.box,r.box)<t))k.push(r)}return k}
async function scrfd(src,sx,sy,sw,sh,thr){
  const s=await sess('det_500m');const {d,sc}=draw(src,sx,sy,sw,sh,640);
  const out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',chw(d,640,127.5,128),[1,3,640,640])});
  const o=s.outputNames.map(n=>out[n].data),res=[];
  [8,16,32].forEach((st,k)=>{const sc_=o[k],bb=o[k+3],kp=o[k+6],fs=640/st;
    for(let i=0;i<fs*fs*2;i++){const score=sc_[i];if(score<thr)continue;const a=i>>1,cx=(a%fs)*st,cy=Math.floor(a/fs)*st;
      const box=[cx-bb[i*4]*st,cy-bb[i*4+1]*st,cx+bb[i*4+2]*st,cy+bb[i*4+3]*st].map((v,j)=>v/sc+(j%2?sy:sx));
      const kps=[];for(let j=0;j<5;j++)kps.push([(cx+kp[i*10+j*2]*st)/sc+sx,(cy+kp[i*10+j*2+1]*st)/sc+sy]);
      res.push({score,box,kps})}});
  return res;
}
function simT(src,dst){let msx=0,msy=0,mdx=0,mdy=0;for(let i=0;i<5;i++){msx+=src[i][0]/5;msy+=src[i][1]/5;mdx+=dst[i][0]/5;mdy+=dst[i][1]/5}
  let na=0,nb=0,den=0;for(let i=0;i<5;i++){const xs=src[i][0]-msx,ys=src[i][1]-msy,xd=dst[i][0]-mdx,yd=dst[i][1]-mdy;na+=xs*xd+ys*yd;nb+=xs*yd-ys*xd;den+=xs*xs+ys*ys}
  const a=na/den,b=nb/den;return [a,b,mdx-(a*msx-b*msy),mdy-(b*msx+a*msy)]}
function quality(f){
  const [le,re,no,lm,rm]=f.kps,w=f.box[2]-f.box[0],h=f.box[3]-f.box[1],ed=Math.hypot(re[0]-le[0],re[1]-le[1]);
  if(w<40||h<40)return false;if(ed<w*.28)return false;
  const lx=Math.min(le[0],re[0]),rx=Math.max(le[0],re[0]),m=(rx-lx)*.12;if(no[0]<lx+m||no[0]>rx-m)return false;
  if(!(no[1]>Math.min(le[1],re[1])&&Math.max(lm[1],rm[1])>no[1]))return false;
  return true;
}
async function embedFace(src,kps){
  const s=await sess('w600k_mbf');const [a,b,tx,ty]=simT(kps,TPL);
  const c=document.createElement('canvas');c.width=c.height=112;const x=c.getContext('2d',{willReadFrequently:true});
  x.setTransform(a,b,-b,a,tx,ty);x.drawImage(src,0,0);x.setTransform(1,0,0,1,0,0);
  const d=x.getImageData(0,0,112,112).data;
  const out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',chw(d,112,127.5,127.5),[1,3,112,112])});
  const v=out[s.outputNames[0]].data;let n=0;for(let i=0;i<v.length;i++)n+=v[i]*v[i];n=Math.sqrt(n)||1;
  return {e:Float32Array.from(v,q=>q/n),crop:c};
}
/* people: returns [{box:[x1,y1,x2,y2],score,e:Float32Array(512),crop:canvas112}] */
async function faces(src){
  const W=src.width,H=src.height;let l=await scrfd(src,0,0,W,H,.5);
  if(l.some(f=>f.box[2]-f.box[0]<W*.06)||nms(l.slice(),.4).length>=3||Math.max(W,H)>=1400){
    const tw=W*.56,th=H*.56;for(const [ox,oy] of [[0,0],[W-tw,0],[0,H-th],[W-tw,H-th]])l=l.concat(await scrfd(src,ox,oy,tw,th,.5))}
  l=nms(l,.4).filter(f=>f.score>=.62&&quality(f)).sort((a,b)=>(b.box[2]-b.box[0])-(a.box[2]-a.box[0])).slice(0,15);
  for(const f of l){const r=await embedFace(src,f.kps);f.e=r.e;f.crop=r.crop}
  return l;
}
/* animals: returns [{box,score,kind,e:Float32Array(1000)}] */
async function animals(src){
  const s=await sess('yolov8n'),W=src.width,H=src.height;const {d,sc}=draw(src,0,0,W,H,640);
  const out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',chw(d,640,0,255),[1,3,640,640])});
  const o=out[s.outputNames[0]].data,N=8400,res=[];
  for(let i=0;i<N;i++){let best=0,bc=-1;for(const c in ANIMALS){const v=o[(4+ +c)*N+i];if(v>best){best=v;bc=+c}}
    if(best<.5)continue;if(o[4*N+i]>=best*.8)continue;/* the same spot looks like a person: not an animal */
    const cx=o[i],cy=o[N+i],w=o[2*N+i],h=o[3*N+i];
    res.push({score:best,kind:ANIMALS[bc],box:[(cx-w/2)/sc,(cy-h/2)/sc,(cx+w/2)/sc,(cy+h/2)/sc].map((v,j)=>Math.max(0,Math.min(j%2?H:W,v)))})}
  const keep=nms(res,.45).filter(a=>(a.box[2]-a.box[0])>=W*.06||(a.box[3]-a.box[1])>=H*.06).slice(0,8);
  const cs=await sess('yolov8n_cls');
  for(const a of keep){const bw=a.box[2]-a.box[0],bh=a.box[3]-a.box[1],sz=Math.max(bw,bh)*1.1,sx=a.box[0]+bw/2-sz/2,sy=a.box[1]+bh/2-sz/2;
    const c=document.createElement('canvas');c.width=c.height=224;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#000';x.fillRect(0,0,224,224);x.drawImage(src,sx,sy,sz,sz,0,0,224,224);
    const r=await cs.run({[cs.inputNames[0]]:new ort.Tensor('float32',chw(x.getImageData(0,0,224,224).data,224,0,255),[1,3,224,224])});
    const p=r[cs.outputNames[0]].data;let mx=-1e9;for(const v of p)mx=Math.max(mx,v);
    let sum=0;for(const v of p)sum+=v;const isProb=Math.abs(sum-1)<.05&&mx<=1;
    let e=Float32Array.from(p,v=>isProb?Math.sqrt(Math.max(0,v)):v),n=0;for(const v of e)n+=v*v;n=Math.sqrt(n)||1;e=e.map(v=>v/n);
    if(isProb&&(a.kind==='cane'||a.kind==='gatto')){let pd=0,pc=0;for(let i=151;i<=268;i++)pd+=p[i];for(let i=281;i<=285;i++)pc+=p[i];if(pd+pc>.2)a.kind=pd>=pc?'cane':'gatto';else if(pd+pc<.03){a.drop=true;continue}}
    a.e=e;a.crop=c}
  return keep.filter(a=>!a.drop);
}
/* CLIP (ViT-B/32 image encoder + multilingual text encoder trimmed for Italian): search photos by description */
const CM=[0.48145466,0.4578275,0.40821073],CS=[0.26862954,0.26130258,0.27577711];
async function clipImage(src){
  const s=await sess('clip_vision'),W=src.width,H=src.height,k=224/Math.min(W,H),sw=224/k;
  const c=document.createElement('canvas');c.width=c.height=224;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';
  x.drawImage(src,(W-sw)/2,(H-sw)/2,sw,sw,0,0,224,224);const d=x.getImageData(0,0,224,224).data,n=224*224,f=new Float32Array(3*n);
  for(let i=0;i<n;i++){f[i]=(d[i*4]/255-CM[0])/CS[0];f[n+i]=(d[i*4+1]/255-CM[1])/CS[1];f[2*n+i]=(d[i*4+2]/255-CM[2])/CS[2]}
  const out=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',f,[1,3,224,224])});return norm(out[s.outputNames[0]].data);
}
function norm(v){let n=0;for(const q of v)n+=q*q;n=Math.sqrt(n)||1;return Float32Array.from(v,q=>q/n)}
let VOC=null;
async function vocab(){if(VOC)return VOC;if(!window.FTVOCAB)await loadScript('model/clip_vocab.js');VOC=new Map(window.FTVOCAB.map((t,i)=>[t,i]));return VOC}
function wordpiece(w,V){if(w.length>100)return [1];const out=[];let st=0;
  while(st<w.length){let end=w.length,cur=null;while(st<end){const sub=(st>0?'##':'')+w.slice(st,end);if(V.has(sub)){cur=V.get(sub);break}end--}
    if(cur==null)return [1];out.push(cur);st=end}return out}
async function tokenize(text){const V=await vocab();
  text=text.replace(/[\u0000\ufffd]|[\p{Cc}]/gu,c=>/\s/.test(c)?' ':'').replace(/([\u4e00-\u9fff])/g,' $1 ');
  const words=text.split(/\s+/).filter(Boolean).flatMap(w=>w.split(/([\p{P}\p{S}])/u).filter(Boolean));
  const ids=[2];for(const w of words){ids.push(...wordpiece(w,V));if(ids.length>=127)break}ids.length=Math.min(ids.length,127);ids.push(3);return ids}
async function clipText(text){
  const s=await sess('clip_text'),ids=await tokenize(text),n=ids.length;
  const out=await s.run({input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,n]),attention_mask:new ort.Tensor('int64',new BigInt64Array(n).fill(1n),[1,n])});
  return norm(out[s.outputNames[0]].data);
}
/* sharpness: 95th percentile of Laplacian variance over 100px tiles of a ~1600px image */
function sharpness(src){
  const W=src.width,H=src.height,x=src.getContext?src.getContext('2d',{willReadFrequently:true}):null;if(!x)return 0;
  const d=x.getImageData(0,0,W,H).data,g=new Float32Array(W*H);for(let i=0;i<W*H;i++)g[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;
  const ts=100,v=[];
  for(let ty=1;ty+ts<H-1;ty+=ts)for(let tx=1;tx+ts<W-1;tx+=ts){let s=0,s2=0,n=0;
    for(let y=ty;y<ty+ts;y+=2)for(let x2=tx;x2<tx+ts;x2+=2){const i=y*W+x2,l=4*g[i]-g[i-1]-g[i+1]-g[i-W]-g[i+W];s+=l;s2+=l*l;n++}
    v.push(s2/n-(s/n)**2)}
  if(!v.length)return 0;v.sort((a,b)=>a-b);return Math.round(v[Math.floor(v.length*.95)]);
}
async function warm(kind){if(kind==='clip')return sess('clip_vision');await sess(kind==='animals'?'yolov8n':'det_500m');if(kind==='animals')await sess('yolov8n_cls');else await sess('w600k_mbf')}
window.FTML={init,faces,animals,warm,clipImage,clipText,tokenize,sharpness};
})();
