/*
 * 3D house models of the repair page, built with three.js.
 *
 *   buildModel({ house, live, repaired, opt, geometry }) -> THREE.Group
 *
 *   house     'tin' | 'plastic' | 'mud'
 *   live      false: the built-in sample damage and repair (depends on `repaired` and `opt`)
 *             true:  the undamaged house, with the AI geometry drawn on top of it
 *   geometry  the backend's geometry plan (POST /api/generate-geometry) or null
 *
 * The AI geometry refers to named parts of the house (frontRoof, mudWall ...);
 * positions it gives are local to the part's group.
 */
import * as T from 'three';

const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,side:T.DoubleSide,...o});
const M={wood:mat(0x9a6b42),mud:mat(0xb89070,{roughness:1}),dark:mat(0x2b1d14),tin:mat(0xb9c2c6,{metalness:.35,roughness:.45}),rust:mat(0x9b5236,{metalness:.2}),
 new:mat(0xdde5e8,{metalness:.4,roughness:.35}),tape:mat(0x454b50),tarp:mat(0x2f6fb0),plastic:mat(0x4d86bd),banner:mat(0xd9b44a),screw:mat(0x555555,{metalness:.6}),
 lime:mat(0xd9c5a5),straw:mat(0xc19a68),dung:mat(0x8f7a55),ground:mat(0xd9c3a3),mark:new T.MeshBasicMaterial({color:0xe8702a})};
M.plasticSoft=mat(0x4d86bd,{transparent:true,opacity:.45});

const FLAT=new Set(['frontRoof','backRoof','leftSidePanel','rightSidePanel']);
const END_PANELS=new Set(['frontPanel','backPanel']);
const overlayMats=new Map();
function overlayMat(name,target){
 const k=name+'|'+target;let m=overlayMats.get(k);
 if(!m){m=(M[name]||M.dark).clone();m.polygonOffset=true;const f=target==='repair'?-2:-1;m.polygonOffsetFactor=f;m.polygonOffsetUnits=f;overlayMats.set(k,m)}
 return m}
const pos=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v:[0,0,0];
function geometryFor(g,part){
 const d=g.dimensions||[],n=v=>Number.isFinite(v)&&v>0?v:.1;
 switch(g.type){
  case 'box':return new T.BoxGeometry(n(d[0]),n(d[1]),n(d[2]));
  case 'plane':{const p=new T.PlaneGeometry(n(d[0]),n(d[1]));if(FLAT.has(part)&&pos(g.rotation).every(r=>Math.abs(r)<1e-3))p.rotateX(-Math.PI/2);return p}
  case 'cylinder':return new T.CylinderGeometry(n(d[0]),n(d[1]),n(d[2]),24);
  case 'cone':return new T.ConeGeometry(n(d[0]),n(d[1]),32);
  case 'sphere':return new T.SphereGeometry(n(d[0]),20,14);
  case 'custom_mesh':{const v=g.vertices,f=g.faces,pa=new Float32Array(v.length*3),idx=[];
   v.forEach((p,i)=>pa.set(p,i*3));f.forEach(fc=>{for(let i=1;i<fc.length-1;i++)idx.push(fc[0],fc[i],fc[i+1])});
   const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(pa,3));bg.setIndex(idx);bg.computeVertexNormals();return bg}
 }
 return null}
/* the plastic shelter has open ends; draw a see-through panel only where AI damage lands on one */
function ensurePanel(grp){
 if(grp.userData.base)return;
 const sh=new T.Shape();sh.moveTo(-1.7,0);sh.lineTo(1.7,0);sh.lineTo(0,2.3);sh.closePath();
 grp.userData.base=new T.Mesh(new T.ShapeGeometry(sh),M.plasticSoft);grp.add(grp.userData.base)}
/* add_geometry / overlay_damage / replace_component are drawn on top of the intact part.
   remove_geometry carries no shape, so it cannot say what to remove and is ignored. */

export function disposeModel(o) {
  o.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
  });
}

export function buildModel({ house, live, repaired, opt, geometry }) {
const model=new T.Group();
const COMP={};
function comp(name,parent=model,pos,rot){const g=new T.Group();g.name=name;if(pos)g.position.set(...pos);if(rot)g.rotation.set(...rot);parent.add(g);COMP[name]=g;return g}
function add(g,m,p,parent=model,r){const o=new T.Mesh(g,m);o.position.set(...p);if(r)o.rotation.set(...r);o.castShadow=o.receiveShadow=true;parent.add(o);return o}
const bx=(w,h,d,m,p,parent,r)=>add(new T.BoxGeometry(w,h,d),m,p,parent,r);
function beam(a,b,th,m=M.wood,parent){const A=new T.Vector3(...a),B=new T.Vector3(...b),o=bx(th,th,A.distanceTo(B),m,A.clone().add(B).multiplyScalar(.5).toArray(),parent);o.lookAt(B);return o}
/* corrugated sheet: x along ridge, v down the slope (z of the local group) */
function sheet(parent,m,x0,x1,v0,v1,lift=0,edge){
 const w=x1-x0,h=v1-v0,g=new T.PlaneGeometry(w,h,Math.max(4,Math.round(w*40)),12);g.rotateX(-Math.PI/2);
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){let x=p.getX(i)+(x0+x1)/2,z=p.getZ(i)+(v0+v1)/2;
  if(edge)z+=edge(x,(z-v0)/h);
  p.setXYZ(i,x,lift+Math.sin(x*Math.PI*2/.22)*.032,z)}
 g.computeVertexNormals();return add(g,m,[0,0,0],parent)}
function slope(sign,name){const g=comp(name,model,[0,2.95,0]);g.rotation.order='YXZ';g.rotation.y=sign>0?0:Math.PI;g.rotation.x=.52;return g}

/* mode 'sample': built-in example damage/repair (depends on `repaired` and `opt`)
   mode 'intact': undamaged house; AI geometry is drawn on top of it            */
function tinHouse(mode){
 const sample=mode==='sample',walls=comp('walls'),frame=comp('woodenFrame'),door=comp('door'),sup=comp('roofSupports'),ridge=comp('ridgeCaps');
 bx(3.8,1.7,.14,M.mud,[0,.85,1.1],walls);bx(3.8,1.7,.14,M.mud,[0,.85,-1.1],walls);
 for(const x of[-1.83,1.83]){bx(.14,1.7,2.2,M.mud,[x,.85,0],walls);
  beam([x,1.75,1.35],[x,2.9,0],.11,M.wood,frame);beam([x,1.75,-1.35],[x,2.9,0],.11,M.wood,frame);beam([x,1.75,-1.3],[x,1.75,1.3],.11,M.wood,frame);beam([x,1.75,0],[x,2.9,0],.1,M.wood,frame)}
 bx(.72,1.25,.04,M.dark,[.55,.63,1.19],door);
 for(const z of[-.95,0,.95]){const y=2.95-Math.abs(z)*.57-.11;beam([-2.1,y,z],[2.1,y,z],.09,M.wood,sup)}
 const front=slope(1,'frontRoof'),back=slope(-1,'backRoof'),L=1.75,W=.72;
 for(let i=0;i<6;i++){const x=-2.16+i*W,m=i%2?M.rust:M.tin,y=i%2*.012;
  sheet(back,m,x,x+W+.04,0,L,y);
  if(i!==3||!sample){sheet(front,m,x,x+W+.04,0,L,y);continue}
  if(repaired){sheet(front,m,x,x+W+.04,0,L,y);patch(front,x-.08,x+W+.12)}
  else{
   sheet(front,m,x,x+W+.04,0,.72,y,(px,k)=>k*(Math.sin(px*31)*.07));
   sheet(front,m,x,x+W+.04,1.34,L,y,(px,k)=>(1-k)*(Math.cos(px*23)*.09));
   const flap=new T.Group();flap.position.set(x+.05,.05,.7);flap.rotation.set(-.28,.18,.3);front.add(flap);sheet(flap,M.rust,0,.3,0,.6);
   const ring=add(new T.TorusGeometry(.56,.022,8,64),M.mark,[x+W/2,.19,1.03],front,[Math.PI/2,0,0]);ring.castShadow=false}
 }
 bx(4.4,.05,.26,M.tin,[0,3.01,.1],ridge,[.52,0,0]);bx(4.4,.05,.26,M.tin,[0,3.01,-.1],ridge,[-.52,0,0]);
}
function patch(g,a,b){
 const v0=.56,v1=1.48,y=.05;
 if(opt===0){sheet(g,M.new,a+.06,b-.06,v0+.06,v1-.06,y);for(const v of[v0,v1])sheet(g,M.tape,a,b,v,v+.09,y+.012);for(const x of[a,b-.09])sheet(g,M.tape,x,x+.09,v0,v1+.09,y+.014)}
 else if(opt===1){sheet(g,M.tarp,a,b,v0,v1,y+.01);for(const v of[v0+.16,v1-.16])bx(b-a+.1,.025,.02,M.screw,[(a+b)/2,y+.055,v],g)}
 else sheet(g,M.rust,a,b,v0,v1,y+.012);
 if(opt!==1)for(let x=a+.08;x<b;x+=.22)for(const v of[v0+.06,v1-.03])add(new T.SphereGeometry(.028,8,6),M.screw,[x,y+.055,v],g);
}
function plasticHouse(mode){
 const sample=mode==='sample',frame=comp('woodenFrame');
 for(const z of[-1.1,1.1]){beam([-1.7,0,z],[0,2.3,z],.09,M.wood,frame);beam([1.7,0,z],[0,2.3,z],.09,M.wood,frame)}
 beam([0,2.3,-1.3],[0,2.3,1.3],.09,M.wood,frame);
 const side=(s)=>{const g=new T.PlaneGeometry(2.7,2.86,30,30),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const u=p.getX(i),v=p.getY(i);p.setZ(i,Math.sin(u*9)*.015+Math.sin(v*7+u*3)*.018)}
  if(sample&&!repaired&&s>0){const ix=g.index.array,keep=[];for(let i=0;i<ix.length;i+=3){let cx=0,cy=0;for(let j=0;j<3;j++){cx+=p.getX(ix[i+j])/3;cy+=p.getY(ix[i+j])/3}
    if(Math.hypot((cx-.2)*1.3+Math.sin(cy*22)*.07,cy)>.4)keep.push(ix[i],ix[i+1],ix[i+2])}g.setIndex(keep)}
  g.computeVertexNormals();const o=add(g,M.plastic,[s*.85,1.16,0]);o.rotation.order='ZYX';o.rotation.set(0,s*Math.PI/2,0);o.rotateX(-.635);return o};
 side(1);side(-1);
 /* panel groups: local y = outward normal, x/z lie in the sloping surface (sides) or x/y in the end walls */
 const s=comp('rightSidePanel',model,[.85,1.16,0],[0,0,-.935]);comp('leftSidePanel',model,[-.85,1.16,0],[0,0,.935]);
 comp('frontPanel',model,[0,0,1.1]);comp('backPanel',model,[0,0,-1.1],[0,Math.PI,0]);
 if(!sample)return;
 if(repaired){const m=[M.tarp,M.tape,M.banner][opt];bx(1,.03,opt===1?.85:1.3,m,[0,.07,-.2],s);
  if(opt!==1)for(const z of[-.75,.35])bx(2.2,.025,.03,M.lime,[0,.1,z],s)}
 else{const r=add(new T.TorusGeometry(.6,.022,8,64),M.mark,[0,.09,-.2],s,[Math.PI/2,0,0]);r.castShadow=false}
}
function mudHouse(mode){
 const sample=mode==='sample',wall=comp('mudWall'),roof=comp('thatchedRoof',model,[0,2.3,0]),frame=comp('woodenFrame'),door=comp('door');comp('window');
 add(new T.CylinderGeometry(1.45,1.55,1.7,48),M.mud,[0,.85,0],wall);
 add(new T.ConeGeometry(2.05,1.35,48,1,true),M.straw,[0,0,0],roof);
 for(let i=0;i<22;i++){const a=i/22*Math.PI*2;beam([0,2.99,0],[Math.sin(a)*2.07,1.62,Math.cos(a)*2.07],.03,M.dung,frame)}
 const on=(a,y,r=1.5)=>[Math.sin(a)*(r+(1-y/1.7)*.08),y,Math.cos(a)*(r+(1-y/1.7)*.08)];
 bx(.6,1.15,.12,M.dark,on(-.45,.58,1.44),door,[0,-.45,0]);
 if(!sample)return;
 const pts=[[.34,1.62],[.42,1.35],[.35,1.14],[.48,.92],[.43,.66],[.55,.42],[.5,.16]];
 if(repaired){const m=[M.lime,M.straw,M.dung][opt];for(let i=1;i<pts.length;i++)beam(on(pts[i-1][0],pts[i-1][1]),on(pts[i][0],pts[i][1]),.11,m,wall)}
 else{for(let i=1;i<pts.length;i++)beam(on(pts[i-1][0],pts[i-1][1]),on(pts[i][0],pts[i][1]),.045,M.dark,wall);
  const r=add(new T.TorusGeometry(.62,.022,8,64),M.mark,on(.43,.9,1.64),wall,[0,.43,0]);r.scale.y=1.35;r.castShadow=false}
}


/* add_geometry / overlay_damage / replace_component are drawn on top of the intact part.
   remove_geometry carries no shape, so it cannot say what to remove and is ignored. */
function applyGeometry(plan){
 const mods=(plan.modifications||[]).filter(m=>m.geometry&&(m.target==='damage'||repaired));
 mods.sort((a,b)=>(a.target==='repair')-(b.target==='repair'));          // damage first, repairs on top
 for(const m of mods){
  const grp=COMP[m.component];if(!grp)continue;
  try{
   if(END_PANELS.has(m.component))ensurePanel(grp);
   const g=geometryFor(m.geometry,m.component);if(!g)continue;
   const mesh=new T.Mesh(g,overlayMat(m.geometry.material,m.target));
   mesh.position.set(...pos(m.geometry.position));mesh.rotation.set(...pos(m.geometry.rotation));
   mesh.renderOrder=m.target==='repair'?2:1;grp.add(mesh);
  }catch(e){console.warn('Skipped geometry for '+m.component,e)}
 }}


({tin:tinHouse,plastic:plasticHouse,mud:mudHouse})[house](live?'intact':'sample');
add(new T.CylinderGeometry(2.9,2.9,.06,64),M.ground,[0,-.04,0]);
if(geometry)applyGeometry(geometry);
return model;
}
