/* JoogadTools 1.0.0 */
/* Page flattening for the Document Scanner. Uses kit.js.
   An outline is {c, s}: c = four corners as parts of the photo (0 to 1) from the top left, clockwise; s = four sides (top, right, bottom, left).
   A side is {fine, pts}: how far the edge bends away from a straight line, either 33 measured values or a few points {t, o} joined smoothly. */
const Flat = (() => {
const lerp = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), tick = () => new Promise(r => setTimeout(r));

/* ---- Geometry, tables, boxes, QR corners and text lines ---- */
function homography(p){
 const [a,b,c,d]=p;
 const dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x;
 const dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
 const det=dx1*dy2-dx2*dy1;
 let g=0,h=0;
 if(Math.abs(dx3)+Math.abs(dy3)>1e-9){if(Math.abs(det)<1e-10)throw Error('Degenerate perspective corners');g=(dx3*dy2-dx2*dy3)/det;h=(dx1*dy3-dx3*dy1)/det}
 const H=[b.x-a.x+g*b.x,d.x-a.x+h*d.x,a.x,b.y-a.y+g*b.y,d.y-a.y+h*d.y,a.y,g,h,1];
 if([1,1+g,1+h,1+g+h].some(x=>x<=1e-8))throw Error('Invalid perspective corners');
 return H;
}
function invert3(m){const [a,b,c,d,e,f,g,h,i]=m,det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);if(Math.abs(det)<1e-12)throw Error('Non-invertible perspective matrix');return [(e*i-f*h),(c*h-b*i),(b*f-c*e),(f*g-d*i),(a*i-c*g),(c*d-a*f),(d*h-e*g),(b*g-a*h),(a*e-b*d)].map(v=>v/det)}
function project(m,x,y){const z=m[6]*x+m[7]*y+m[8];return{x:(m[0]*x+m[1]*y+m[2])/z,y:(m[3]*x+m[4]*y+m[5])/z}}
function downsample(canvas,max){const c=document.createElement('canvas'),s=Math.min(1,max/Math.max(canvas.width,canvas.height));c.width=Math.max(2,Math.round(canvas.width*s));c.height=Math.max(2,Math.round(canvas.height*s));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,c.width,c.height);return ctx.getImageData(0,0,c.width,c.height)}
function otsu(values){const hist=new Uint32Array(256);let sum=0;for(const v of values){hist[v]++;sum+=v}let count=0,s=0,best=-1,t=128;for(let i=0;i<255;i++){count+=hist[i];s+=i*hist[i];const other=values.length-count;if(!count||!other)continue;const variance=count*other*(s/count-(sum-s)/other)**2;if(variance>best){best=variance;t=i}}return t}
function largestComponent(values,w,h,threshold){
 const n=w*h,seen=new Uint8Array(n),queue=new Int32Array(n);let best=null;
 for(let i=0;i<n;i++){
 if(seen[i]||values[i]<=threshold)continue;
 let head=0,tail=1;queue[0]=i;seen[i]=1;
 while(head<tail){const j=queue[head++],x=j%w;
 for(const k of [x?j-1:-1,x<w-1?j+1:-1,j>=w?j-w:-1,j<n-w?j+w:-1]){
 if(k>=0&&!seen[k]&&values[k]>threshold){seen[k]=1;queue[tail++]=k}
 }}
 if(!best||tail>best.length)best=queue.slice(0,tail)
 }return best
}
function median(a){if(!a.length)return NaN;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)]}
// Read guide points as a function of the line's independent coordinate.
// Interpolate piecewise linearly; the desired line is the mean height/width.
function prepareGuide(points,mode){
 if(mode!=='h'&&mode!=='v')throw Error('Choose horizontal or vertical guides');
 const nodes=points.map(p=>mode==='h'?{a:p.x,b:p.y}:{a:p.y,b:p.x}).sort((p,q)=>p.a-q.a);
 if(nodes.length<2||nodes.at(-1).a-nodes[0].a<12)throw Error('Guide must span at least 12 pixels');
 for(let i=1;i<nodes.length;i++)if(nodes[i].a-nodes[i-1].a<1)throw Error('Guide points must advance along the line');
 let total=0;for(let i=1;i<nodes.length;i++)total+=(nodes[i].a-nodes[i-1].a)*(nodes[i].b+nodes[i-1].b)/2;
 const target=total/(nodes.at(-1).a-nodes[0].a);
 function value(a){
   if(a<=nodes[0].a)return nodes[0].b;if(a>=nodes.at(-1).a)return nodes.at(-1).b;
   let i=0;while(i+1<nodes.length&&a>nodes[i+1].a)i++;return lerp(nodes[i].b,nodes[i+1].b,(a-nodes[i].a)/(nodes[i+1].a-nodes[i].a));
 }
 return{nodes,target,value};
}
function smoothstep(t){t=clamp(t,0,1);return t*t*(3-2*t)}
/* For horizontal guides, only Y changes; for vertical guides only X changes.
   Along the orthogonal axis, guide displacement is blended between neighboring
   guide levels, with identity anchors at the region boundary. This is a
   line-constrained piecewise mesh rather than an unconstrained global TPS. */
function guideMap(r,guides,mode){
 if(!guides.length)throw Error('Add at least one guide');
 const horizontal=mode==='h',models=guides.map(g=>prepareGuide(g,mode)).sort((a,b)=>a.target-b.target);
 const a0=horizontal?r.x0:r.y0,a1=horizontal?r.x1:r.y1,b0=horizontal?r.y0:r.x0,b1=horizontal?r.y1:r.x1;
 const targets=[b0,...models.map(m=>m.target),b1];
 if(targets.some((t,i)=>i&&t-targets[i-1]<2))throw Error('Guides overlap or lie too close to the region border.');
 // Validate source order at every guide knot (linear interpolation cannot
 // cross between knots if order is correct at both ends).
 const knots=[a0,a1,...models.flatMap(m=>m.nodes.map(p=>p.a))];
 for(const a of knots){const b=[b0,...models.map(m=>m.value(a)),b1];if(b.some((t,i)=>i&&t-b[i-1]<1))throw Error('Guides cross or touch the region border. Separate the guides.')}
 const first=Math.min(...models.map(m=>m.nodes[0].a)),last=Math.max(...models.map(m=>m.nodes.at(-1).a));
 const padA=Math.max(1,first-a0),padB=Math.max(1,a1-last);
 // Cache the line field for each integer column/row.
 const cache=new Map();
 function section(a){
   if(cache.has(a))return cache.get(a);
   const b=[b0,...models.map(m=>m.value(a)),b1],weight=smoothstep((a-a0)/padA)*smoothstep((a1-a)/padB);
   const p={b,weight};cache.set(a,p);return p;
 }
 return(x,y)=>{
 const a=horizontal?x:y,b=horizontal?y:x;
 if(a<a0||a>a1||b<b0||b>b1)return{x,y};
 let i=0;while(i<targets.length-2&&b>targets[i+1])i++;
 const t=clamp((b-targets[i])/(targets[i+1]-targets[i]),0,1),s=section(a),v=lerp(s.b[i],s.b[i+1],t),mapped=lerp(b,v,s.weight);
 return horizontal?{x,y:mapped}:{x:mapped,y};
 };
}
function quadBox(p,ratio){
 if(p.length!==4)throw Error('Select four corners in clockwise order');
 const [a,b,c,d]=p;let w=(dist(a,b)+dist(d,c))/2,h=(dist(a,d)+dist(b,c))/2;
 const cx=(a.x+b.x+c.x+d.x)/4,cy=(a.y+b.y+c.y+d.y)/4;
 // For a known ratio, preserve approximate area rather than forcing width.
 if(ratio!=='auto'){const v=Number(ratio),area=w*h;w=Math.sqrt(area*v);h=Math.sqrt(area/v)}
 return{x0:cx-w/2,x1:cx+w/2,y0:cy-h/2,y1:cy+h/2};
}
function quadMap(r,p,ratio='auto',extension=.16){
 if(p.length!==4)throw Error('Select four corners');
 const q=quadBox(p,ratio),H=homography(p);
 if(!p.every(a=>inRegion(a,r))||q.x0<=r.x0+3||q.x1>=r.x1-3||q.y0<=r.y0+3||q.y1>=r.y1-3)throw Error('Expand the region around the shape before applying.');
 // Extend the projective core slightly beyond the selected four
 // corners so adjacent dimension lines/labels can follow the same warp;
 // smoothly taper into the untouched surrounding region.
 const extent=(space,size)=>Math.min(space*extension,size*extension/3);
 const bx0=q.x0-extent(q.x0-r.x0,q.x1-q.x0),bx1=q.x1+extent(r.x1-q.x1,q.x1-q.x0);
 const by0=q.y0-extent(q.y0-r.y0,q.y1-q.y0),by1=q.y1+extent(r.y1-q.y1,q.y1-q.y0);
 const map=(x,y)=>{
   if(x<=r.x0||x>=r.x1||y<=r.y0||y>=r.y1)return{x,y};
   const u=(clamp(x,bx0,bx1)-q.x0)/(q.x1-q.x0),v=(clamp(y,by0,by1)-q.y0)/(q.y1-q.y0);
   const dx=project(H,u,v),tx=lerp(q.x0,q.x1,u),ty=lerp(q.y0,q.y1,v);
   const wx=x<bx0?smoothstep((x-r.x0)/(bx0-r.x0)):x>bx1?smoothstep((r.x1-x)/(r.x1-bx1)):1;
   const wy=y<by0?smoothstep((y-r.y0)/(by0-r.y0)):y>by1?smoothstep((r.y1-y)/(r.y1-by1)):1;
   return{x:x+(dx.x-tx)*wx*wy,y:y+(dx.y-ty)*wx*wy};
 };
 if(extension&&!validateLocal(r,map))return quadMap(r,p,ratio,0);
 return map;
}
function validateLocal(r,map){
 // Numerical Jacobian on a dense grid; reject likely local foldovers.
 const n=64,e=.01;
 for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
 const x=lerp(r.x0,r.x1,i/n),y=lerp(r.y0,r.y1,j/n),a=map(x-e,y),b=map(x+e,y),c=map(x,y-e),d=map(x,y+e),J=((b.x-a.x)*(d.y-c.y)-(b.y-a.y)*(d.x-c.x))/(4*e*e);
 if(!Number.isFinite(J)||J<.035)return false;
 }return true;
}
// Extract 8-connected strokes and record their bounding boxes, corners and mass.
function regions(mask,w,h,keep){
 const labels=new Int32Array(w*h),q=new Int32Array(w*h),boxes=[];
 let id=0;
 for(let i=0;i<mask.length;i++){
  if(!mask[i]||labels[i])continue;
  let head=0,n=1,x0=w,y0=h,x1=0,y1=0;
  const limits=[Infinity,-Infinity,-Infinity,Infinity],corners=[];
  q[0]=i;labels[i]=++id;
  while(head<n){
   const j=q[head++],x=j%w,y=(j/w)|0;
   if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
   if(x+y<limits[0]){limits[0]=x+y;corners[0]={x,y}}
   if(x-y>limits[1]){limits[1]=x-y;corners[1]={x,y}}
   if(x+y>limits[2]){limits[2]=x+y;corners[2]={x,y}}
   if(x-y<limits[3]){limits[3]=x-y;corners[3]={x,y}}
   for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)
    for(let k=yy*w+Math.max(0,x-1),end=yy*w+Math.min(w-1,x+1);k<=end;k++)
     if(mask[k]&&!labels[k]){labels[k]=id;q[n++]=k}
  }
  const b={x0,x1,y0,y1,n,id,corners,w:x1-x0+1,h:y1-y0+1};
  if(keep(b))boxes.push(b);
 }
 return {boxes,labels};
}
function pixelFeatures(im){
 const {width:w,height:h,data:d}=im,gray=new Uint8Array(w*h),ink=new Uint8Array(w*h),thin=new Uint8Array(w*h);
 const integral=new Float64Array((w+1)*(h+1)),s=w+1,r=clamp(Math.round(w/200),4,12);
 for(let y=0;y<h;y++){
  let sum=0;
  for(let x=0;x<w;x++){
   const j=y*w+x,k=4*j;
   gray[j]=(.299*d[k]+.587*d[k+1]+.114*d[k+2]+.5)|0;
   sum+=gray[j];integral[(y+1)*s+x+1]=sum+integral[y*s+x+1];
  }
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const l=Math.max(0,x-r),a=Math.max(0,y-r),b=Math.min(w,x+r+1),c=Math.min(h,y+r+1),j=y*w+x;
  const bg=(integral[c*s+b]-integral[a*s+b]-integral[c*s+l]+integral[a*s+l])/((c-a)*(b-l));
  thin[j]=bg-gray[j]>15?1:0;
  ink[j]=gray[j]<155?1:0;
 }
 return {gray,thin,ink};
}
// Trace every long grid rule through a connected line network. Profiles are
// seeded on a central strip. At intersections we follow the predicted path.
function gridRules(box,labels,gray,w,vertical){
 const a0=vertical?box.y0:box.x0,a1=vertical?box.y1:box.x1,
       b0=vertical?box.x0:box.y0,b1=vertical?box.x1:box.y1;
 const span=a1-a0,step=clamp(Math.round(span/56),5,16),seed=Math.round(a0+.47*span);
 const idx=(a,b)=>vertical?a*w+b:b*w+a;
 const band=Math.max(4,Math.round(step*.6));
 function peak(a,b,rad){
  let t=0,v=0,hits=0;
  for(let x=Math.max(a-band,a0+1);x<=Math.min(a+band,a1-1);x++){
   let mass=0,center=0,count=0;
   for(let y=Math.max(b0,Math.round(b)-rad);y<=Math.min(b1,Math.round(b)+rad);y++){
    const j=idx(x,y);if(labels[j]!==box.id)continue;
    const m=Math.max(8,222-gray[j]);mass+=m;center+=m*y;count++;
   }
   if(count>0&&count<=Math.max(4,rad+1)){v+=center/mass;t++;hits++}
  }
  return hits<band*.55?null:v/t;
 }
 const seeds=[];
 for(let b=b0;b<=b1;b++){
  let n=0;for(let a=seed-band;a<=seed+band;a++)if(labels[idx(a,b)]===box.id)n++;
  if(n>=band*.45){
   const v=peak(seed,b,4);if(v!==null&&(!seeds.length||v-seeds.at(-1)>5))seeds.push(v);
  }
 }
 const lines=[];
 for(const v of seeds){
  let pts=[{a:seed,b:v}],good=1,total=1;
  for(const sign of [-1,1]){
   let prev=v,drift=0,miss=0;
   for(let a=seed+sign*step;a>a0&&a<a1;a+=sign*step){
    const pred=prev+drift;
    const b=peak(a,pred,Math.ceil(step*.21)+2);total++;
    if(b===null||Math.abs(b-pred)>step*.29+1){if(++miss>=3)break;prev=pred;continue}
    good++;miss=0;drift=.65*drift+.35*(b-prev);prev=b;
    pts.push({a,b});
   }
  }
  pts.sort((a,b)=>a.a-b.a);
  if(good<total*.77||pts.at(-1).a-pts[0].a<span*.83)continue;
  const smooth=pts.map((p,i)=>({a:p.a,b:i&&i<pts.length-1?(pts[i-1].b+2*p.b+pts[i+1].b)/4:p.b}));
  function extend(a,p,q){return {a,b:p.b+clamp((p.b-q.b)/(p.a-q.a),-.24,.24)*(a-p.a)}}
  smooth.unshift(extend(a0,smooth[0],smooth[1]));smooth.push(extend(a1,smooth.at(-1),smooth.at(-2)));
  if(vertical){
   const baseline=median(smooth.map(p=>p.b)),slopes=[];
   for(const p of smooth)for(const q of smooth)if(q.a-p.a>span*.42)slopes.push((q.b-p.b)/(q.a-p.a));
   const slope=median(slopes),mid=(a0+a1)*.5;
   if(median(smooth.map(p=>Math.abs(p.b-baseline-slope*(p.a-mid))))<1.4){
    const center=median(smooth.map(p=>p.b-slope*(p.a-mid)));
    for(const p of smooth)p.b=center+slope*(p.a-mid);
   }
  }
  const line=smooth.map(({a,b})=>vertical?{x:b,y:a}:{x:a,y:b});
  lines.push(line);
 }
 return lines;
}
function overlap(a,b){return a.x0<=b.x1&&a.x1>=b.x0&&a.y0<=b.y1&&a.y1>=b.y0}
function padRect(b,dx,dy,w,h){return{x0:Math.max(0,Math.floor(b.x0-dx)),y0:Math.max(0,Math.floor(b.y0-dy)),x1:Math.min(w-1,Math.ceil(b.x1+dx)),y1:Math.min(h-1,Math.ceil(b.y1+dy))}}
function findGrids(f,w,h){
 const {labels,boxes}=regions(f.thin,w,h,b=>b.w>w*.22&&b.h>h*.05&&b.w>=60&&b.h>=32&&b.n>2*b.w+2*b.h&&b.n<.33*b.w*b.h);
 const grids=[];
 for(const b of boxes.sort((a,b)=>b.n-a.n).slice(0,10)){
  if(grids.some(t=>overlap(b,t.box)))continue;
  const rows=gridRules(b,labels,f.gray,w,false),cols=gridRules(b,labels,f.gray,w,true);
  if(rows.length<3||cols.length<2)continue;
  const r=padRect(b,Math.max(8,b.w*.02),Math.max(7,b.h*.045),w,h);
  try{
   const horizontal=guideMap(r,rows,'h'),vertical=guideMap(r,cols,'v');
   const map=(x,y)=>({x:vertical(x,y).x,y:horizontal(x,y).y});
   if(validateLocal(r,map))grids.push({box:b,r,map,rows:rows.length,cols:cols.length,h:rows,v:cols});
  }catch{}
 }
 return grids;
}
// Link similarly sized glyphs into lines, then estimate a robust baseline
// from the median pairwise slope (Theil–Sen) to reduce descender bias.
function textGroups(boxes,w,h,blocked){
 const minHeight=Math.max(5,Math.round(Math.min(w,h)*.008));
 const glyphs=boxes.filter(b=>b.h>=minHeight&&b.h<h*.09&&b.w<2.1*b.h&&b.w>=2&&b.n>6&&b.n>.075*b.w*b.h&&!blocked.some(r=>overlap(b,r)));
 glyphs.sort((a,b)=>a.x0-b.x0);
 if(glyphs.length>14000)return [];
 const groups=[];
 for(const b of glyphs){
  const cy=(b.y0+b.y1)/2;
  let choice=null,best=Infinity;
  for(let j=groups.length-1;j>=0;j--){
   const g=groups[j],p=g.at(-1),gap=b.x0-p.x1,dy=Math.abs(cy-(p.y0+p.y1)/2),height=Math.max(p.h,b.h);
   if(gap<-.28*height||gap>1.65*height||dy>.46*height||Math.min(p.h,b.h)<.4*height)continue;
   const cost=Math.abs(gap)+2*dy;if(cost<best){best=cost;choice=g}
  }
  if(choice)choice.push(b);else groups.push([b]);
 }
 const rows=[];
 for(const g of groups){
  if(g.length<6)continue;
  const x0=g[0].x0,x1=g.at(-1).x1,span=x1-x0,mid=(x0+x1)/2,ht=median(g.map(b=>b.h));
  if(span<ht*4||span<w*.055)continue;
  const slopes=[],a=g.map(b=>({x:(b.x0+b.x1)/2,y:b.y1}));
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
   const dx=a[j].x-a[i].x;if(dx>span*.28)slopes.push((a[j].y-a[i].y)/dx);
  }
  if(!slopes.length)continue;
  const slope=median(slopes),offset=median(a.map(p=>p.y-slope*(p.x-mid)));
  if(Math.abs(slope)>.14||median(a.map(p=>Math.abs(p.y-offset-slope*(p.x-mid))))>Math.max(1.6,.16*ht))continue;
  rows.push({x0,x1,mid,ht,slope,y:offset-ht*.48,y0:Math.min(...g.map(b=>b.y0)),y1:Math.max(...g.map(b=>b.y1))});
 }
 return rows;
}
function textWarps(lines,w,h,amount,blocked){
 const groups=[];
 for(const a of lines.sort((a,b)=>a.y-b.y)){
  const g=groups.find(g=>{
   const b=g.at(-1);
   return Math.abs(a.x0-b.x0)<1.55*a.ht&&a.y-b.y>Math.max(a.ht,b.ht)*.97&&a.y-b.y<Math.max(a.ht,b.ht)*3.5&&Math.abs(a.slope-b.slope)<.055;
  });
  if(g)g.push(a);else groups.push([a]);
 }
 const warps=[];
 for(const g of groups.sort((a,b)=>b.length-a.length)){
  const slope=median(g.map(b=>b.slope)),ht=median(g.map(b=>b.ht));
  const b={x0:Math.min(...g.map(b=>b.x0)),x1:Math.max(...g.map(b=>b.x1)),y0:Math.min(...g.map(b=>b.y0)),y1:Math.max(...g.map(b=>b.y1))};
  const cx=(b.x0+b.x1)/2;
  if(Math.abs(slope)*(b.x1-b.x0)<1.6||Math.abs(slope)>.12||g.length===1&&Math.abs(slope)<.019)continue;
  const r=padRect(b,ht*.75,ht*.75,w,h);
  for(const c of blocked){
   if(c.x1>=r.x0&&c.x0<=r.x1){
    if(c.y0>b.y1)r.y1=Math.min(r.y1,c.y0-1);
    if(c.y1<b.y0)r.y0=Math.max(r.y0,c.y1+1);
   }
  }
  if(blocked.some(c=>overlap(b,c))||warps.some(t=>overlap(t.r,b)))continue;
  const y0=g[0].y-ht*.4,y1=g.at(-1).y+ht*.45,cap=.65*Math.min(y0-r.y0,r.y1-y1);
  if(cap<1.5)continue;
  const map=(x,y)=>{
   const sx=smoothstep((x-r.x0)/Math.max(1,b.x0-r.x0))*smoothstep((r.x1-x)/Math.max(1,r.x1-b.x1));
   const sy=clamp((y-r.y0)/(y0-r.y0),0,1)*clamp((r.y1-y)/(r.y1-y1),0,1);
   return {x,y:y+sx*sy*clamp(slope*(x-cx)*amount,-cap,cap)};
  };
  if(validateLocal(r,map))warps.push({r,map,count:g.length});
 }
 return warps;
}
// Only consider sparse closed outlines with four well supported edges.
// Measure residual bowing along the upper and lower rules of a box.
// Apply only where a continuous dark stroke supports the correction.
function outlineOffset(p,f,w,h){
 const H=homography(p);
 const fields=[0,1].map(v=>{
  const data=[0],N=32;
  let hits=0;
  for(let i=1;i<N;i++){
   const pos=project(H,i/N,v),r=clamp(Math.round(dist(p[0],p[1])*.018),3,10);
   let mass=0,total=0;
   for(let x=Math.round(pos.x)-1;x<=Math.round(pos.x)+1;x++)
    for(let y=Math.max(0,Math.round(pos.y)-r);y<=Math.min(h-1,Math.round(pos.y)+r);y++){
     const m=Math.max(0,170-f.gray[y*w+x]);
     mass+=m;total+=m*(y-pos.y);
    }
   data.push(mass>80?total/mass:0);if(mass>80)hits++;
  }
  data.push(0);
  return data.map((a,i)=>hits<29||!i||i===N?0:(data[i-1]+2*a+data[i+1])/4);
 });
 return(u,v)=>{
  const x=clamp(u,0,1)*32,i=Math.min(31,Math.floor(x));
  return lerp(lerp(fields[0][i],fields[0][i+1],x-i),lerp(fields[1][i],fields[1][i+1],x-i),clamp(v,0,1));
 };
}

function shapeField(r,p,box,offset){
 const H=homography(p),{x0,x1,y0,y1}=box,W=x1-x0,B=y1-y0;
 // Use projective coordinates in the interior, then feather displacement
 // across the margin. Retain a small extension for adjacent dimension marks.
 for(const extension of [.735,.715,.695,.675,.65,.62,.58,.54,.5,.46,.42,.4,.16,0]){
  const left=x0-(x0-r.x0)*extension*.55,right=x1+(r.x1-x1)*extension*.55;
  const top=y0-(y0-r.y0)*Math.max(.735,extension),bottom=y1;
  const map=(x,y)=>{
   const X=clamp(x,left,right),Y=clamp(y,top,bottom),pt=project(H,(X-x0)/W,(Y-y0)/B);
   const sx=clamp(Math.min((x-r.x0)/(left-r.x0),(r.x1-x)/(r.x1-right)),0,1);
   const sy=clamp(Math.min((y-r.y0)/(top-r.y0),(r.y1-y)/(r.y1-bottom)),0,1);
   const t=sx*sy;
   const curve=offset((X-x0)/W,(Y-y0)/B);
   return{x:x+(pt.x-X)*t,y:y+(pt.y-Y+curve)*t};
  };
  if(validateLocal(r,map))return map;
 }
 return quadMap(r,p,'auto');
}
function shapeWarps(boxes,f,w,h,obstacles){
 const out=[];
 for(const b of boxes){
  if(b.w<w*.085||b.h<h*.085||b.w>w*.8||b.h>h*.75||b.n>.09*b.w*b.h||b.n<1.55*(b.w+b.h)||obstacles.some(r=>overlap(b,r)))continue;
  const p=b.corners;
  let support=0;
  for(let i=0;i<4;i++){
   const a=p[i],c=p[(i+1)%4];
   if(dist(a,c)<Math.min(b.w,b.h)*.55)continue;
   let hits=0;
   for(let j=1;j<40;j++){
    const x=Math.round(lerp(a.x,c.x,j/40)),y=Math.round(lerp(a.y,c.y,j/40)),r=Math.ceil(Math.max(b.w,b.h)*.014);
    for(let t=-r;t<=r;t++)if(f.ink[(y+(i%2?0:t))*w+x+(i%2?t:0)]){hits++;break}
   }
   if(hits>=34)support++;
  }
  if(support!==4)continue;
  const box=quadBox(p,'auto'),delta=Math.max(...p.map((a,i)=>dist(a,{x:i===0||i===3?box.x0:box.x1,y:i<2?box.y0:box.y1})));
  if(delta<2||delta>.25*Math.min(b.w,b.h))continue;
  const r=padRect(b,b.w*.26,b.h*.215,w,h);
  for(const c of obstacles){
   if(c.x0<b.x1&&c.x1>b.x0){
    if(c.y0>b.y1)r.y1=Math.min(r.y1,c.y0-1);
    if(c.y1<b.y0)r.y0=Math.max(r.y0,c.y1+1);
   }
   if(c.y0<b.y1&&c.y1>b.y0){
    if(c.x0>b.x1)r.x1=Math.min(r.x1,c.x0-1);
    if(c.x1<b.x0)r.x0=Math.max(r.x0,c.x1+1);
   }
  }
  try{
   const map=shapeField(r,p,box,outlineOffset(p,f,w,h));
   if(validateLocal(r,map))out.push({r,map});
  }catch{}
 }
 return out;
}
// Verify three nested finder patterns before aligning a code-like region.
// The data is never regenerated, interpreted or advertised as decodable.
function finderWarps(boxes,w,h,blocked){
 const candidates=boxes.filter(b=>b.w>10&&b.h>10&&b.w<.19*w&&b.h<.19*h&&b.w/b.h>.62&&b.w/b.h<1.55&&b.n>.25*b.w*b.h&&b.n<.7*b.w*b.h);
 if(candidates.length>1200)return [];
 const rings=candidates.filter(b=>boxes.some(c=>c.w>.25*b.w&&c.w<.65*b.w&&c.h>.25*b.h&&c.h<.65*b.h&&c.n>c.h*c.w*.66&&Math.abs(c.x0+c.x1-b.x0-b.x1)<b.w*.22&&Math.abs(c.y0+c.y1-b.y0-b.y1)<b.h*.22));
 const found=[];
 for(const a of rings){
  const alike=rings.filter(b=>b!==a&&Math.abs(b.w-a.w)<a.w*.32&&Math.abs(b.h-a.h)<a.h*.32);
  const right=alike.find(b=>b.x0>a.x1+a.w*.5&&Math.abs(b.y0-a.y0)<.48*a.h);
  const lower=alike.find(b=>b.y0>a.y1+a.h*.5&&Math.abs(b.x0-a.x0)<.48*a.w);
  if(!right||!lower)continue;
  const tl=a.corners[0],tr=right.corners[1],bl=lower.corners[3],br={x:tr.x+bl.x-tl.x,y:tr.y+bl.y-tl.y};
  const p=[tl,tr,br,bl],B=quadBox(p,'1'),side=B.x1-B.x0;
  if(dist(tl,tr)/dist(tl,bl)<.7||dist(tl,tr)/dist(tl,bl)>1.4||Math.abs((tr.x-tl.x)/a.w-(bl.y-tl.y)/a.h)>1.8)continue;
  const r=padRect(B,side*.14,side*.055,w,h);
  if(blocked.some(b=>overlap(b,r))||found.some(b=>overlap(b.r,r)))continue;
  try{
   const map=quadMap(r,p,'1',0);
   if(validateLocal(r,map))found.push({r,map});
  }catch{}
 }
 return found;
}

/* ---- The outline ---- */
const straight = () => [0, 1, 2, 3].map(() => ({fine: null, pts: [{t: .5, o: 0}]})), whole = () => ({c: [{x: 0, y: 0}, {x: 1, y: 0}, {x: 1, y: 1}, {x: 0, y: 1}], s: straight()});
/* Smooth curve through the points of a side. Both ends stay on the corners. */
function bend(s) {
  if (s.fine) return t => { const f = clamp(t, 0, 1) * 32, i = Math.min(31, Math.floor(f)); return lerp(s.fine[i], s.fine[i + 1], f - i); };
  const x = [0, ...s.pts.map(p => p.t), 1], y = [0, ...s.pts.map(p => p.o), 0], n = x.length, u = new Array(n).fill(0), m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const g = (x[i] - x[i - 1]) / (x[i + 1] - x[i - 1]), p = g * m[i - 1] + 2; m[i] = (g - 1) / p; u[i] = (6 * ((y[i + 1] - y[i]) / (x[i + 1] - x[i]) - (y[i] - y[i - 1]) / (x[i] - x[i - 1])) / (x[i + 1] - x[i - 1]) - g * u[i - 1]) / p; }
  for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i];
  return t => { t = clamp(t, 0, 1); let i = 0; while (i < n - 2 && t > x[i + 1]) i++; const h = x[i + 1] - x[i], a = (x[i + 1] - t) / h, b = 1 - a; return a * y[i] + b * y[i + 1] + ((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h / 6; };
}
const onSide = (H, s, t, o) => project(H, ...[[t, o], [1 + o, t], [t, 1 + o], [o, t]][s]);
function offSide(inv, s, p) { const q = project(inv, p.x, p.y); return [{t: q.x, o: q.y}, {t: q.y, o: q.x - 1}, {t: q.x, o: q.y - 1}, {t: q.y, o: q.x}][s]; }
/* From a place on the flat page to a place in the photo, both 0 to 1 */
function pageMap(o) { const H = homography(o.c), [T, R, B, L] = o.s.map(bend); return (u, v) => project(H, u + (1 - u) * L(v) + u * R(v), v + (1 - v) * T(u) + v * B(u)); }
function good(o) { try { const map = pageMap(o), n = 28, e = 1e-4; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = i / n, v = j / n, a = map(Math.max(0, u - e), v), b = map(Math.min(1, u + e), v), c = map(u, Math.max(0, v - e)), d = map(u, Math.min(1, v + e)), J = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x); if (!(J > 2e-10)) return false; } return true; } catch { return false; } }
/* Size of the flat page in photo pixels */
function sizeOf(o, w, h) { const map = pageMap(o), len = f => { let s = 0, p = f(0); for (let i = 1; i <= 48; i++) { const q = f(i / 48); s += Math.hypot((q.x - p.x) * w, (q.y - p.y) * h); p = q; } return s; }; return [(len(t => map(t, 0)) + len(t => map(t, 1))) / 2, (len(t => map(0, t)) + len(t => map(1, t))) / 2]; }

/* The outline as a path to draw. at: place in the photo to place on the screen. */
function outline(o, at) { const H = homography(o.c), l = new Path2D(); [0, 1, 2, 3].forEach(i => { const f = bend(o.s[i]); for (let n = 0; n <= 40; n++) { const t = i < 2 ? n / 40 : 1 - n / 40, q = at(onSide(H, i, t, f(t))); i || n ? l.lineTo(...q) : l.moveTo(...q); } }); l.closePath(); return l; }
/* ---- Finding the page ---- */
function hull(p) { p = [...p].sort((a, b) => a.x - b.x || a.y - b.y); const half = l => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1).x - o.at(-2).x) * (q.y - o.at(-2).y) - (o.at(-1).y - o.at(-2).y) * (q.x - o.at(-2).x) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half([...p].reverse())]; }
const tri = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
/* Several ways to separate paper from table are tried. The one with the clearest edge on all four sides is used.
   Returns {o, sure}: sure = page (found), scan (the photo is already only the page) or no (please check). */
function detect(canvas, card) {
  const im = downsample(canvas, 640), w = im.width, h = im.height, N = w * h, d = im.data, ch = [0, 1, 2].map(k => { const o = new Float32Array(N); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) { s += d[(b * w + a) * 4 + k]; n++; } o[y * w + x] = s / n; } return o; }), lum = new Float32Array(N); for (let i = 0; i < N; i++) lum[i] = .299 * ch[0][i] + .587 * ch[1][i] + .114 * ch[2][i];
  const masks = [];
  { const s = new Uint8Array(N); for (let i = 0; i < N; i++) { const lo = Math.min(ch[0][i], ch[1][i], ch[2][i]), hi = Math.max(ch[0][i], ch[1][i], ch[2][i]); s[i] = clamp(Math.round(.4 * lum[i] + .6 * lo - .15 * (hi - lo)), 0, 255); } masks.push([s, otsu(s)]); }
  const rim = []; { const bx = Math.max(2, Math.round(w * .025)), by = Math.max(2, Math.round(h * .025)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < bx || y < by || x >= w - bx || y >= h - by) rim.push(y * w + x); }
  { // how different every place is from the table, whose colour may change slowly over the photo
    const away = new Uint8Array(N); let use = rim, plane; for (let pass = 0; pass < 3; pass++) { plane = ch.map(c => { const M = [0, 0, 0, 0, 0, 0], r = [0, 0, 0]; for (const i of use) { const x = i % w / w - .5, y = (i / w | 0) / h - .5, v = c[i]; M[0] += 1; M[1] += x; M[2] += y; M[3] += x * x; M[4] += x * y; M[5] += y * y; r[0] += v; r[1] += v * x; r[2] += v * y; } const q = invert3([M[0] + 1e-6, M[1], M[2], M[1], M[3] + 1e-6, M[4], M[2], M[4], M[5] + 1e-6]); return [0, 1, 2].map(k => q[k * 3] * r[0] + q[k * 3 + 1] * r[1] + q[k * 3 + 2] * r[2]); });
      const far = i => { const x = i % w / w - .5, y = (i / w | 0) / h - .5; return Math.max(...plane.map((p, k) => Math.abs(ch[k][i] - p[0] - p[1] * x - p[2] * y))); }, e = rim.map(far), lim = Math.max(5, median(e) * 2.2); if (pass < 2) { const next = rim.filter((_, k) => e[k] <= lim); if (next.length < rim.length * .3) break; use = next; } else for (let i = 0; i < N; i++) away[i] = Math.min(255, far(i)); }
    const t = otsu(away); for (const k of new Set([t, Math.round(t * .6), 24, 14, 8])) masks.push([away, k]);
  }
  { // places that cannot be reached from the rim without crossing an edge
    const edge = new Float32Array(N), list = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, g = Math.hypot(lum[k - w + 1] + 2 * lum[k + 1] + lum[k + w + 1] - lum[k - w - 1] - 2 * lum[k - 1] - lum[k + w - 1], lum[k + w - 1] + 2 * lum[k + w] + lum[k + w + 1] - lum[k - w - 1] - 2 * lum[k - w] - lum[k - w + 1]); edge[k] = g; list.push(g); } list.sort((a, b) => a - b);
    for (const part of [.8, .88, .94]) { const lim = Math.max(9, list[list.length * part | 0]), wall = new Uint8Array(N), out = new Uint8Array(N), q = new Int32Array(N); for (let k = 0; k < N; k++) if (edge[k] > lim) { wall[k] = 1; if (k % w) wall[k - 1] = 1; if (k % w < w - 1) wall[k + 1] = 1; if (k >= w) wall[k - w] = 1; if (k < N - w) wall[k + w] = 1; } let a = 0, b = 0; const go = k => { if (k >= 0 && k < N && !wall[k] && !out[k]) { out[k] = 1; q[b++] = k; } }; for (let x = 0; x < w; x++) { go(x); go(N - w + x); } for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); } while (a < b) { const k = q[a++], x = k % w; if (x) go(k - 1); if (x < w - 1) go(k + 1); go(k - w); go(k + w); } const keep = new Uint8Array(N); for (let k = 0; k < N; k++) keep[k] = !out[k] && k >= w * 3 && k < N - w * 3 && k % w > 2 && k % w < w - 3 && !out[k - 1] && !out[k + 1] && !out[k - w] && !out[k + w] ? 1 : 0; masks.push([keep, 0]); }
  }
  const bright = median(rim.map(i => lum[i])) > 148 && !card; let best = null;
  for (const [v, t] of masks) { let r; try { r = judge(v, t); } catch { continue; } if (r && (!best || r.score > best.score)) best = r; }
  if (best) { let o = best.o; try { o = refine(canvas, refine(canvas, o, card), card); } catch {} return {o, sure: best.free > .3 ? 'no' : 'page'}; }
  const spread = rim.map(i => lum[i]).sort((a, b) => a - b); return {o: whole(), sure: !card && spread[rim.length * .12 | 0] > 190 ? 'scan' : 'no'};

  function judge(values, t) {
    const comp = largestComponent(values, w, h, t); if (!comp || comp.length < N * .05 || comp.length > N * .985) return null; const mask = new Uint8Array(N), out = new Uint8Array(N), q = new Int32Array(N); for (const i of comp) mask[i] = 1; let a = 0, b = 0; const go = k => { if (k >= 0 && k < N && !mask[k] && !out[k]) { out[k] = 1; q[b++] = k; } };
    for (let x = 0; x < w; x++) { go(x); go(N - w + x); } for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); } while (a < b) { const k = q[a++], x = k % w; if (x) go(k - 1); if (x < w - 1) go(k + 1); go(k - w); go(k + w); }
    const rimPts = []; for (const k of comp) { const x = k % w, y = k / w | 0; if (!x || !y || x === w - 1 || y === h - 1 || out[k - 1] || out[k + 1] || out[k - w] || out[k + w]) rimPts.push({x, y}); }
    let c = hull(rimPts); if (c.length < 4) return null; while (c.length > 4) { let at = 0, low = Infinity; for (let i = 0; i < c.length; i++) { const s = tri(c[(i + c.length - 1) % c.length], c[i], c[(i + 1) % c.length]); if (s < low) { low = s; at = i; } } c.splice(at, 1); }
    const first = c.reduce((m, p, i) => p.x + p.y < c[m].x + c[m].y ? i : m, 0); c = [0, 1, 2, 3].map(i => c[(first + i) % 4]); if (c.some((p, i) => dist(p, c[(i + 1) % 4]) < Math.min(w, h) * .12)) return null;
    const area = tri(c[0], c[1], c[2]) + tri(c[0], c[2], c[3]), fill = (N - b) / area; if (fill < .86 || fill > 1.16) return null;
    let H = homography(c), inv = invert3(H), prof = [0, 1, 2, 3].map(s => profile(rimPts.map(p => offSide(inv, s, p))));
    if (card || prof.every(p => Math.max(...p.slice(4, 29).map(Math.abs)) < .006)) { // straight sides: meet them outside rounded or torn corners
      const lines = [0, 1, 2, 3].map(s => { const l = rimPts.map(p => ({p, ...offSide(inv, s, p)})).filter(q => q.t > .18 && q.t < .82 && Math.abs(q.o) < .05); if (l.length < 8) return null; const mx = l.reduce((s, q) => s + q.p.x, 0) / l.length, my = l.reduce((s, q) => s + q.p.y, 0) / l.length; let xx = 0, xy = 0, yy = 0; for (const {p} of l) { xx += (p.x - mx) ** 2; xy += (p.x - mx) * (p.y - my); yy += (p.y - my) ** 2; } const f = Math.atan2(2 * xy, xx - yy) / 2; return [mx, my, Math.cos(f), Math.sin(f)]; });
      if (lines.every(Boolean)) { const meet = (p, q) => { const D = p[2] * q[3] - p[3] * q[2], k = ((q[0] - p[0]) * q[3] - (q[1] - p[1]) * q[2]) / D; return {x: p[0] + p[2] * k, y: p[1] + p[3] * k}; }, n = [meet(lines[3], lines[0]), meet(lines[0], lines[1]), meet(lines[1], lines[2]), meet(lines[2], lines[3])]; if (n.every((p, i) => dist(p, c[i]) < Math.min(w, h) * .05)) { c = n; H = homography(c); inv = invert3(H); prof = card ? prof.map(() => new Array(33).fill(0)) : [0, 1, 2, 3].map(s => profile(rimPts.map(p => offSide(inv, s, p)))); } }
    }
    const mid = project(H, .5, .5), gaps = [], tone = []; let all = 0, free = 0; for (let s = 0; s < 4; s++) for (let i = 2; i <= 30; i += 2) { const p = onSide(H, s, i / 32, prof[s][i]), L = dist(p, mid), x = (mid.x - p.x) / L, y = (mid.y - p.y) / L, at = k => { const X = Math.round(p.x + x * k), Y = Math.round(p.y + y * k); return X < 0 || Y < 0 || X >= w || Y >= h ? -1 : Y * w + X; }, i1 = at(5), i2 = at(-5); all++; if (i2 < 0 || i1 < 0) { free++; continue; } gaps.push(Math.max(...ch.map(c => Math.abs(c[i1] - c[i2])))); tone.push(lum[i1] - lum[i2]); }
    if (free > all * .6) return null; const need = all - free, hit = gaps.filter(g => g >= 5).length / need; if (hit < .7) return null; if (bright && median(tone) < 3) return null; // on a bright rim only a brighter sheet is a page, not a picture or a table in a scan
    const o = {c: c.map(p => ({x: p.x / (w - 1), y: p.y / (h - 1)})), s: prof.map(f => ({fine: f, pts: (Math.max(...f.map(Math.abs)) > .006 ? [.25, .5, .75] : [.5]).map(t => ({t, o: f[t * 32]}))}))}; if (!good(o)) { o.s = straight(); if (!good(o)) return null; }
    return {o, free: free / all, score: hit * 2 + Math.min(1, median(gaps) / 25) - 5 * Math.abs(1 - fill) + area / N - (free ? .3 : 0) - (card ? 4 * Math.abs(Math.abs(Math.log((dist(c[0], c[1]) + dist(c[3], c[2])) / (dist(c[0], c[3]) + dist(c[1], c[2])))) - .461) : 0)}; // every ID card is 1.585 times as long as it is high
  }
  function profile(l) { // how the edge bends, measured at 33 places
    const near = l.filter(q => Math.abs(q.t - .5) < .03 && Math.abs(q.o) < .2).map(q => q.o).sort((a, b) => Math.abs(a) - Math.abs(b)), m = near.length ? median(near.slice(0, Math.max(3, near.length >> 1))) : 0, v = Array.from({length: 33}, (_, i) => { if (!i || i === 32) return 0; const t = i / 32, want = 4 * t * (1 - t) * m, s = l.filter(q => Math.abs(q.t - t) < .014 && Math.abs(q.o - want) < .05).map(q => q.o); return s.length ? median(s) : want; }); return v.map((x, i) => !i || i === 32 ? 0 : (v[i - 1] + 2 * x + v[i + 1]) / 4);
  }
}

/* Moves every edge to the sharpest step near it in the bigger photo, then puts the corners where the edges meet */
function refine(canvas, o, card) {
  const w = canvas.width, h = canvas.height, d = canvas.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data, H = homography(o.c), inv = invert3(H), reach = Math.round(Math.max(w, h) * .014), dir = [1, -1, -1, 1], px = (x, y) => (clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1)) * 4;
  const found = o.s.map((side, s) => {
    const f = bend(side), l = []; for (let i = 1; i < 80; i++) {
      const t = i / 80, p = onSide(H, s, t, f(t)), q = onSide(H, s, t, f(t) + dir[s] * .01), X = p.x * (w - 1), Y = p.y * (h - 1), L = Math.hypot(q.x * (w - 1) - X, q.y * (h - 1) - Y), nx = (q.x * (w - 1) - X) / L, ny = (q.y * (h - 1) - Y) / L; let best = 12, at = null;
      for (let k = -reach; k <= reach; k++) { const x = X + nx * k, y = Y + ny * k; if (x < 4 || y < 4 || x > w - 5 || y > h - 5) continue; let top = 0; for (let c = 0; c < 3; c++) { let v = 0; for (const e of [1, 2.5, 4]) v += d[px(x + nx * e, y + ny * e) + c] - d[px(x - nx * e, y - ny * e) + c]; top = Math.max(top, Math.abs(v)); } top *= 1 - .25 * Math.abs(k) / reach; if (top > best) { best = top; at = k; } } l.push({t, k: at, X, Y, nx, ny});
    }
    const seen = l.filter(q => q.k !== null); if (seen.length < 40) return null; return l.map((q, i) => { const near = l.slice(Math.max(0, i - 4), i + 5).map(r => r.k).filter(k => k !== null); if (!near.length) return null; const m = median(near), k = q.k !== null && Math.abs(q.k - m) <= 2 ? q.k : m; return {x: (q.X + q.nx * k) / (w - 1), y: (q.Y + q.ny * k) / (h - 1)}; }).filter(Boolean);
  });
  const flat = card || o.s.every(s => !s.fine || Math.max(...s.fine.map(Math.abs)) < .004), fit = (s, end) => { // straight line through one end of a side
    const l = found[s] ? found[s].map(p => offSide(inv, s, p)).filter(q => flat ? q.t > .1 && q.t < .9 : end ? q.t > .86 && q.t < .98 : q.t > .02 && q.t < .14) : []; if (l.length < 5) return [0, 0]; const mt = l.reduce((a, q) => a + q.t, 0) / l.length, mo = l.reduce((a, q) => a + q.o, 0) / l.length, b = l.reduce((a, q) => a + (q.t - mt) * (q.o - mo), 0) / l.reduce((a, q) => a + (q.t - mt) ** 2, 0); return [mo - b * mt, b]; };
  const c = [[0, 0, 3, 0], [0, 1, 1, 0], [2, 1, 1, 1], [2, 0, 3, 1]].map(([a, ea, b, eb]) => { let [A, B] = fit(a, ea), [C, D] = fit(b, eb); if (a === 2) A += 1; if (b === 1) C += 1; const x = (C + D * A) / (1 - D * B); return project(H, x, A + B * x); }), inv2 = invert3(homography(c));
  const s = found.map((l, i) => { if (flat || !l) return card || !l && flat ? straight()[i] : flat ? straight()[i] : o.s[i]; const q = l.map(p => offSide(inv2, i, p)).sort((a, b) => a.t - b.t), v = Array.from({length: 33}, (_, n) => { const t = n / 32; if (!n || n === 32) return 0; let k = q.findIndex(r => r.t >= t); if (k < 0) return lerp(q.at(-1).o, 0, (t - q.at(-1).t) / (1 - q.at(-1).t)); const a = k ? q[k - 1] : {t: 0, o: 0}, b = q[k]; return lerp(a.o, b.o, (t - a.t) / (b.t - a.t)); }), fine = v.map((x, n) => !n || n === 32 ? 0 : (v[n - 1] + 2 * x + v[n + 1]) / 4); return {fine, pts: (Math.max(...fine.map(Math.abs)) > .006 ? [.25, .5, .75] : [.5]).map(t => ({t, o: fine[t * 32]}))}; });
  const r = {c, s}; return good(r) && c.every((p, i) => Math.hypot((p.x - o.c[i].x) * w, (p.y - o.c[i].y) * h) < reach * 3) ? r : o;
}

/* ---- Straightening what is printed on the page ---- */
function contentWarps(canvas) {
  const w = canvas.width, h = canvas.height, f = pixelFeatures(canvas.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h)), grids = findGrids(f, w, h), blocked = grids.map(t => t.box), {boxes} = regions(f.ink, w, h, b => b.n > 6), shapes = shapeWarps(boxes, f, w, h, blocked), codes = finderWarps(boxes, w, h, blocked), kept = blocked.concat(shapes.map(t => t.r)), texts = textWarps(textGroups(boxes, w, h, kept), w, h, 1, kept);
  return {list: [...shapes, ...codes, ...texts, ...grids], tables: grids.length, lines: texts.reduce((n, t) => n + t.count, 0), boxes: shapes.length, codes: codes.length};
}
/* Fixes made by hand: how far every place of a 96 wide net is moved, in parts of the page */
const net = (w, h) => { const n = w >= h ? 97 : Math.max(9, Math.round(96 * w / h) + 1), m = w >= h ? Math.max(9, Math.round(96 * h / w) + 1) : 97; return {n, m, a: new Float32Array(n * m * 2)}; };
function moved(f, u, v) { const X = clamp(u, 0, 1) * (f.n - 1), Y = clamp(v, 0, 1) * (f.m - 1), i = Math.min(f.n - 2, X | 0), j = Math.min(f.m - 2, Y | 0), x = X - i, y = Y - j, k = (j * f.n + i) * 2, a = f.a, r = f.n * 2; return [u + (a[k] * (1 - x) + a[k + 2] * x) * (1 - y) + (a[k + r] * (1 - x) + a[k + r + 2] * x) * y, v + (a[k + 1] * (1 - x) + a[k + 3] * x) * (1 - y) + (a[k + r + 1] * (1 - x) + a[k + r + 3] * x) * y]; }
/* Puts one more change in front of the net. g: place after the change to place before it. */
function mergeNet(f, g) { const o = {...f, a: new Float32Array(f.a.length)}; for (let j = 0; j < f.m; j++) for (let i = 0; i < f.n; i++) { const u = i / (f.n - 1), v = j / (f.m - 1), k = (j * f.n + i) * 2, [p, q] = g(u, v), [x, y] = moved(f, p, q); o.a[k] = x - u; o.a[k + 1] = y - v; } return o; }
function push(f, from, to, rad, force, w, h) { const dx = to.x - from.x, dy = to.y - from.y, parts = Math.max(1, Math.ceil(Math.hypot(dx * w, dy * h) / rad / .22)); for (let p = 0; p < parts; p++) { const cx = from.x + dx * (p + .5) / parts, cy = from.y + dy * (p + .5) / parts; f = mergeNet(f, (u, v) => { const r = Math.hypot((u - cx) * w, (v - cy) * h) / rad; if (r >= 1 || !u || !v || u === 1 || v === 1) return [u, v]; const k = force * (1 - r * r) ** 2 * Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 25) / parts; return [u - dx * k, v - dy * k]; }); } return f; }
function restoreNet(f, at, rad, force, w, h) { const o = {...f, a: Float32Array.from(f.a)}; for (let j = 0; j < f.m; j++) for (let i = 0; i < f.n; i++) { const r = Math.hypot((i / (f.n - 1) - at.x) * w, (j / (f.m - 1) - at.y) * h) / rad; if (r < 1) { const t = 1 - force * (1 - r * r), k = (j * f.n + i) * 2; o.a[k] *= t; o.a[k + 1] *= t; } } return o; }
/* pts = places along one line that should be straight, in parts of the page */
function straighten(f, pts, w, h) { const p = pts.map(q => ({x: q.x * (w - 1), y: q.y * (h - 1)})), X = p.map(q => q.x), Y = p.map(q => q.y), wide = Math.max(...X) - Math.min(...X), high = Math.max(...Y) - Math.min(...Y), mode = wide >= high ? 'h' : 'v', side = Math.min(wide, high), pad = Math.max(.06 * Math.max(w, h), side * 5), r = mode === 'h' ? {x0: Math.min(...X) - w * .07, x1: Math.max(...X) + w * .07, y0: Math.min(...Y) - pad, y1: Math.max(...Y) + pad} : {x0: Math.min(...X) - pad, x1: Math.max(...X) + pad, y0: Math.min(...Y) - h * .07, y1: Math.max(...Y) + h * .07}, box = {x0: Math.max(0, r.x0), y0: Math.max(0, r.y0), x1: Math.min(w - 1, r.x1), y1: Math.min(h - 1, r.y1)}, map = guideMap(box, [p], mode); if (!validateLocal(box, map)) throw new Error('This line is too uneven to straighten in one go. Place the points closer to the line.'); return mergeNet(f, (u, v) => { const q = map(u * (w - 1), v * (h - 1)); return [q.x / (w - 1), q.y / (h - 1)]; }); }

/* ---- Drawing the flat page, straight from the photo in one step ---- */
async function render(photo, at, W, H) { // at: place on the page to place in the photo, both 0 to 1
  const S = 8, gw = Math.ceil((W - 1) / S) + 1, gh = Math.ceil((H - 1) / S) + 1, gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh); let w = photo.width, h = photo.height, s = photo;
  const a = at(.3, .3), b = at(.7, .7), k = Math.hypot((b.x - a.x) * w, (b.y - a.y) * h) / Math.hypot(.4 * W, .4 * H); for (let q = k; q >= 1.9; q /= 2) { const t = newCanvas(w / 2, h / 2), g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, t.width, t.height); s = t; w = t.width; h = t.height; }
  for (let j = 0, n = 0; j < gh; j++) for (let i = 0; i < gw; i++, n++) { const p = at(i * S / (W - 1), j * S / (H - 1)); gx[n] = p.x * (w - 1); gy[n] = p.y * (h - 1); }
  const src = s.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data, c = newCanvas(W, H), g = c.getContext('2d', {willReadFrequently: true}), im = g.createImageData(W, H), d = im.data;
  for (let y = 0, o = 0; y < H; y++) { const j = y / S | 0, fy = y / S - j, r = j * gw, q = Math.min(gh - 1, j + 1) * gw; for (let x = 0; x < W; x++, o += 4) { const i = x / S | 0, i2 = Math.min(gw - 1, i + 1), fx = x / S - i; let X = (gx[r + i] * (1 - fx) + gx[r + i2] * fx) * (1 - fy) + (gx[q + i] * (1 - fx) + gx[q + i2] * fx) * fy, Y = (gy[r + i] * (1 - fx) + gy[r + i2] * fx) * (1 - fy) + (gy[q + i] * (1 - fx) + gy[q + i2] * fx) * fy; d[o + 3] = 255; if (!(X >= -1 && Y >= -1 && X <= w && Y <= h)) { d[o] = d[o + 1] = d[o + 2] = 255; continue; } X = clamp(X, 0, w - 1); Y = clamp(Y, 0, h - 1); const x0 = X | 0, y0 = Y | 0, ax = X - x0, ay = Y - y0, n = (y0 * w + x0) * 4, e = x0 < w - 1 ? 4 : 0, z = y0 < h - 1 ? w * 4 : 0; for (let m = 0; m < 3; m++) d[o + m] = (src[n + m] * (1 - ax) + src[n + e + m] * ax) * (1 - ay) + (src[n + z + m] * (1 - ax) + src[n + z + e + m] * ax) * ay + .5; } if (y % 400 === 399) await tick(); }
  g.putImageData(im, 0, 0); return c;
}
/* Evens out the light and makes the chosen look. The tiles are parts of the page, so every size gets the same result. */
function tidy(c, {look, shadow, dark}) {
  if (look === 'colour' && !shadow) return c; const g = c.getContext('2d', {willReadFrequently: true}), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data, nx = clamp(Math.round(22 * w / Math.max(w, h)), 5, 22), ny = clamp(Math.round(22 * h / Math.max(w, h)), 5, 22), st = Math.max(1, Math.round(Math.max(w, h) / 700)); let f = new Float32Array(nx * ny); const all = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const hist = new Uint32Array(256); let n = 0; for (let y = Math.floor(j * h / ny); y < Math.floor((j + 1) * h / ny); y += st) for (let x = Math.floor(i * w / nx); x < Math.floor((i + 1) * w / nx); x += st) { const k = (y * w + x) * 4, r = d[k], q = d[k + 1], b = d[k + 2]; if (Math.max(r, q, b) - Math.min(r, q, b) < 70) { const v = Math.round(.299 * r + .587 * q + .114 * b); if (v > 45) { hist[v]++; n++; } } } let s = 0, q = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= n * .87) { q = v; break; } } f[j * nx + i] = n > 4 ? q : 0; if (q > 70 && n > 4) all.push(q); }
  const ref = all.length >= nx * ny * .25 ? median(all) : 0; if (!ref && look === 'colour') return c; const base = ref || 235, target = clamp(base + 20, 215, 250); for (let k = 0; k < f.length; k++) if (!ref || f[k] < Math.max(70, base * .4)) f[k] = base;
  for (let pass = 0; pass < 2; pass++) { const n = new Float32Array(f.length); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let s = 0, t = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = i || j ? 1 : 4; s += f[clamp(y + j, 0, ny - 1) * nx + clamp(x + i, 0, nx - 1)] * q; t += q; } n[y * nx + x] = s / t; } f = n; }
  const lo = .06 + dark * .3, cut = .5 + dark * .4; for (let y = 0, k = 0; y < h; y++) { const ty = clamp((y + .5) / h * ny - .5, 0, ny - 1), y0 = ty | 0, y1 = Math.min(ny - 1, y0 + 1), ay = ty - y0; for (let x = 0; x < w; x++, k += 4) { const tx = clamp((x + .5) / w * nx - .5, 0, nx - 1), x0 = tx | 0, x1 = Math.min(nx - 1, x0 + 1), ax = tx - x0, bg = (f[y0 * nx + x0] * (1 - ax) + f[y0 * nx + x1] * ax) * (1 - ay) + (f[y1 * nx + x0] * (1 - ax) + f[y1 * nx + x1] * ax) * ay;
    if (look === 'bw') { d[k] = d[k + 1] = d[k + 2] = (.299 * d[k] + .587 * d[k + 1] + .114 * d[k + 2]) / bg < cut ? 0 : 255; continue; } if (look === 'clean') { for (let m = 0; m < 3; m++) d[k + m] = (d[k + m] / bg - lo) / (.9 - lo) * 255; continue; } const gain = 1 + shadow * (clamp(target / Math.max(70, bg), 1, 2.1) - 1); for (let m = 0; m < 3; m++) d[k + m] *= gain; if (look === 'grey') d[k] = d[k + 1] = d[k + 2] = .299 * d[k] + .587 * d[k + 1] + .114 * d[k + 2]; } }
  g.putImageData(im, 0, 0); return c;
}
return {detect, outline, whole, straight, good, bend, pageMap, sizeOf, homography, invert3, project, onSide, offSide, contentWarps, net, moved, mergeNet, push, restoreNet, straighten, render, tidy, regions, dist};
})();
