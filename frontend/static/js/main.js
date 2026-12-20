/*
 * Aashray repair guide (main page).
 *
 * Flow when the person presses "Analyse My Problem" (all calls go through
 * AashrayAPI -> FastAPI backend):
 *
 *   1. POST /api/analyze-image     photo            -> damage analysis
 *   2. POST /api/repair-options    analysis         -> repair options per problem
 *   3. POST /api/research-prices   repair plan      -> material prices   } in
 *      POST /api/calculate-cost    options + prices -> cost per option   } parallel
 *   4. POST /api/generate-geometry analysis + plan  -> 3D damage / repair } with 3
 *
 * Before an analysis exists the page shows the built-in sample guide.
 */
(() => {
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const API=window.AashrayAPI;
const MAX_UPLOAD=8*1024*1024;            // backend limit (8 MB)
const MAX_SIDE=1600;                     // photos are shrunk to this before upload
const OK_TYPES=/^image\/(jpeg|png|webp)$/;
const HOUSE_OF={tin_sheet_house:'tin',plastic_sheet_shelter:'plastic',mud_house:'mud'};

let lang=0, house='tin', opt=0, repaired=true, done=new Set([0]);
let photoFile=null, photoUrl=null;       // the person's own photo (File) + object URL
let busy=false, runId=0, cache=newCache();
let live=null, prob=0;                   // live results view-model + selected problem
const stages={read:'idle',plan:'idle',price:'idle',model:'idle'};
const t=p=>Array.isArray(p)?p[lang]:p;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function newCache(){return {file:null,analysis:null,plan:null,prices:null,costs:null,geometry:null,geometryProvider:null,priceError:null,geometryError:null}}

const DATA={
tin:{problem:['Roof gap detected','छत में छेद मिला'],
 opts:[
 {name:['Standard Solution','मानक समाधान'],sub:['Recommended • Waterproof tape, sealant & fasteners','सुझाया गया • वॉटरप्रूफ़ टेप, सीलेंट और पेंच'],extra:100,items:[[['Waterproof repair tape','वॉटरप्रूफ़ मरम्मत टेप'],['1 roll','1 रोल'],120],[['Compatible roof sealant','छत का सीलेंट'],['1 tube','1 ट्यूब'],180],[['Fasteners','पेंच'],['1 pack','1 पैक'],80]]},
 {name:['Cheaper Solution','सस्ता समाधान'],sub:['Low-cost • Reclaimed tarpaulin, bitumen & wire','कम लागत • पुरानी तिरपाल, डामर और तार'],extra:0,items:[[['Reclaimed tarpaulin','पुरानी तिरपाल'],['1 piece','1 टुकड़ा'],80],[['Bitumen','डामर'],['500 g','500 ग्राम'],70],[['Binding wire','बाँधने का तार'],['1 coil','1 गुच्छा'],40]]},
 {name:['Alternative Materials','वैकल्पिक सामग्री'],sub:['Reclaimed scrap tin, washers & gasket screws','पुराना टीन, वॉशर और गैस्केट पेंच'],extra:0,items:[[['Reclaimed scrap tin','पुराना टीन'],['1 sheet','1 चादर'],180],[['Gasket screws','गैस्केट पेंच'],['1 pack','1 पैक'],100],[['Rubber washers','रबर वॉशर'],['1 pack','1 पैक'],70]]}],
 steps:[['Inspect the damaged area','टूटे हिस्से की जाँच करें'],['Prepare the repair material','मरम्मत का सामान तैयार करें'],['Prepare the damaged surface','टूटी सतह को साफ़ और सूखा करें'],['Fit the patch, overlapping the gap by 15 cm','छेद से 15 सेमी आगे तक पैच लगाएँ'],['Fix on the raised ridges and seal every edge','उभरी धारियों पर पेंच कसें और किनारे सील करें'],['Pour water over it to check for leaks','पानी डालकर रिसाव जाँचें']]},
plastic:{problem:['Torn plastic sheet detected','फटी प्लास्टिक चादर मिली'],
 opts:[
 {name:['Standard Solution','मानक समाधान'],sub:['New tarpaulin, rope & tape','नई तिरपाल, रस्सी और टेप'],extra:50,items:[[['Heavy tarpaulin','मोटी तिरपाल'],['1 piece','1 टुकड़ा'],350],[['Nylon rope','नायलॉन रस्सी'],['10 m','10 मीटर'],80],[['Repair tape','मरम्मत टेप'],['1 roll','1 रोल'],70]]},
 {name:['Cheaper Solution','सस्ता समाधान'],sub:['Patch the tear with tape','टेप से फटा हिस्सा जोड़ें'],extra:0,items:[[['Repair tape','मरम्मत टेप'],['1 roll','1 रोल'],70],[['Offcut plastic','प्लास्टिक का टुकड़ा'],['1 piece','1 टुकड़ा'],30]]},
 {name:['Alternative Materials','वैकल्पिक सामग्री'],sub:['Old flex banner & rope','पुराना फ़्लेक्स बैनर और रस्सी'],extra:0,items:[[['Used flex banner','पुराना फ़्लेक्स बैनर'],['1 piece','1 टुकड़ा'],120],[['Nylon rope','नायलॉन रस्सी'],['10 m','10 मीटर'],80]]}],
 steps:[['Find every tear and loose corner','हर फटा हिस्सा और ढीला कोना देखें'],['Dry and wipe the sheet','चादर को पोंछकर सुखाएँ'],['Cut the patch wider than the tear','फटे हिस्से से बड़ा पैच काटें'],['Fix it on the outside, upper edge overlapping','बाहर से लगाएँ, ऊपरी किनारा ऊपर रखें'],['Tie down tightly so water runs off','कसकर बाँधें ताकि पानी बह जाए']]},
mud:{problem:['Wall crack detected','दीवार में दरार मिली'],
 opts:[
 {name:['Standard Solution','मानक समाधान'],sub:['Lime-stabilised mud plaster','चूना मिला मिट्टी प्लास्टर'],extra:60,items:[[['Lime','चूना'],['5 kg','5 किलो'],90],[['Sand','रेत'],['1 bag','1 बोरी'],80],[['Jute fibre','जूट का रेशा'],['1 bundle','1 गट्ठर'],50]]},
 {name:['Cheaper Solution','सस्ता समाधान'],sub:['Local soil & straw','स्थानीय मिट्टी और भूसा'],extra:0,items:[[['Local soil','स्थानीय मिट्टी'],['as needed','ज़रूरत भर'],0],[['Straw','भूसा'],['1 bundle','1 गट्ठर'],40]]},
 {name:['Alternative Materials','वैकल्पिक सामग्री'],sub:['Soil, cow dung & husk plaster','मिट्टी, गोबर और धान की भूसी'],extra:0,items:[[['Cow dung','गोबर'],['1 basket','1 टोकरी'],30],[['Rice husk','धान की भूसी'],['1 bag','1 बोरी'],60]]}],
 steps:[['Check how deep and wide the crack is','दरार की गहराई और चौड़ाई देखें'],['Scrape out loose mud','ढीली मिट्टी निकालें'],['Wet the crack lightly','दरार को हल्का गीला करें'],['Press the mix in, layer by layer','मिश्रण परत-दर-परत भरें'],['Smooth it and let it dry in shade','चिकना करें और छाँव में सूखने दें']]}
};
const UI={
home:['Home','होम'],
tin:['Tin-sheet House','टीन की छत वाला घर'],plastic:['Plastic-sheet Shelter','प्लास्टिक की झोपड़ी'],mud:['Mud Hut','मिट्टी का घर'],
show:['Show Us What Needs Fixing','बताइए क्या ठीक करना है'],analyse:['Analyse My Problem','मेरी समस्या जाँचें'],
cur:['Your Current Structure','आपका मौजूदा घर'],exp:['Expected Repaired Structure','मरम्मत के बाद'],orig:['Original','पहले'],rep:['Repaired','मरम्मत के बाद'],
pick:['Select Repair Option','मरम्मत का तरीका चुनें'],mats:['Materials Required','ज़रूरी सामान'],budget:['Your Estimated Repair Budget','अनुमानित खर्च'],
mc:['Material cost:','सामान का खर्च:'],tc:['Tools and additional expenses:','औज़ार और अन्य खर्च:'],tot:['Total estimated expense:','कुल अनुमानित खर्च:'],
proc:['Step-by-Step Repair Procedure','मरम्मत के चरण'],
safe:['Do not climb on a wet, rusty or weak roof. Never stand on the sheets between supports, and keep someone with you.','गीली, जंग लगी या कमज़ोर छत पर न चढ़ें। सहारों के बीच चादर पर खड़े न हों और किसी को साथ रखें।'],
drag:['Drag to rotate','घुमाने के लिए खींचें'],
sample:['Sample photo and guide. Prices are estimates and vary by area.','नमूना फ़ोटो और जानकारी। दाम जगह के हिसाब से बदलते हैं।'],
own:['Your photo is added. This prototype cannot detect damage yet, so the guide below is a sample.','आपकी फ़ोटो जुड़ गई। यह नमूना अभी खराबी नहीं पहचान सकता, नीचे की जानकारी उदाहरण है।']
};

/* strings added for the backend-connected flow: [English, हिंदी] */
Object.assign(UI,{
own:['Your photo is added. Press “Analyse My Problem” to find the damage. Until then the guide below is a sample.','आपकी फ़ोटो जुड़ गई। खराबी जानने के लिए “मेरी समस्या जाँचें” दबाएँ। तब तक नीचे की जानकारी नमूना है।'],
busy:['Analysing…','जाँच हो रही है…'],
loc:['Your village or town (helps find local prices)','आपका गाँव या शहर (स्थानीय दाम खोजने के लिए)'],
locph:['e.g. Patna, Bihar','जैसे पटना, बिहार'],
stRead:['1. Reading photo','1. फ़ोटो की जाँच'],stPlan:['2. Repair options','2. मरम्मत के तरीके'],stPrice:['3. Prices & cost','3. दाम और खर्च'],stModel:['4. 3D preview','4. 3D मॉडल'],
needPhoto:['Please add a photo of the damage first.','पहले खराबी की फ़ोटो जोड़ें।'],
badType:['Please choose a JPEG, PNG or WEBP photo.','कृपया JPEG, PNG या WEBP फ़ोटो चुनें।'],
tooBig:['This photo is too large (limit 8 MB). Please choose a smaller one.','यह फ़ोटो बहुत बड़ी है (सीमा 8 MB)। कृपया छोटी फ़ोटो चुनें।'],
netErr:['Cannot reach the Aashray server. Check your internet connection and try again.','Aashray सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचकर फिर कोशिश करें।'],
timeoutErr:['The server took too long to answer. Please try again.','सर्वर ने जवाब देने में बहुत देर लगाई। कृपया फिर कोशिश करें।'],
srvErr:['The server could not finish this step','सर्वर यह चरण पूरा नहीं कर सका'],
noPlan:['The repair options could not be prepared. Press “Analyse My Problem” to try again.','मरम्मत के तरीके तैयार नहीं हो सके। फिर कोशिश करने के लिए “मेरी समस्या जाँचें” दबाएँ।'],
assess:['What we found in your photo','आपकी फ़ोटो में क्या मिला'],
proFlag:['A trained person should inspect this home.','किसी जानकार कारीगर या इंजीनियर से इस घर की जाँच करवाएँ।'],
warns:['Safety warnings','सुरक्षा चेतावनी'],
unknown:['Cannot be judged from the photo','फ़ोटो से पता नहीं चल सकता'],
noDamage:['No visible damage was found in this photo.','इस फ़ोटो में कोई दिखने वाली खराबी नहीं मिली।'],
pending:['Preparing repair options…','मरम्मत के तरीके तैयार हो रहे हैं…'],
needPro:['Professional help needed','विशेषज्ञ की मदद ज़रूरी है'],
safeNow:['What you can do safely now','अभी सुरक्षित रूप से क्या करें'],
why:['Why','क्यों'],
noDiy:['No do-it-yourself repair is suggested for this problem.','इस समस्या के लिए खुद मरम्मत करने की सलाह नहीं दी गई है।'],
sev:{low:['Low','कम'],medium:['Medium','मध्यम'],high:['High','ज़्यादा'],critical:['Critical','गंभीर']},
aff:{very_low_cost:['Very low cost','बहुत कम खर्च'],low_cost:['Low cost','कम खर्च'],moderate_cost:['Moderate cost','मध्यम खर्च']},
diff:{easy:['Easy','आसान'],moderate:['Moderate','मध्यम'],professional:['Professional','विशेषज्ञ']},
cautions:['Safety precautions','सावधानियाँ'],limits:['Limitations','सीमाएँ'],
priceWait:['Researching prices…','दाम खोजे जा रहे हैं…'],
priceNone:['Price not found','दाम नहीं मिला'],
priceFail:['Prices could not be researched, so costs are not shown.','दाम नहीं खोजे जा सके, इसलिए खर्च नहीं दिखाया गया।'],
priceWeb:['Prices were researched on the web by AI (Gemini). They are guides, not shop quotes.','AI (Gemini) ने वेब पर दाम खोजे हैं। ये अनुमान हैं, दुकान का भाव नहीं।'],
priceEst:['Prices are AI estimates, not live quotes.','दाम AI के अनुमान हैं, असली भाव नहीं।'],
partial:['Some prices were not found, so this total is incomplete.','कुछ दाम नहीं मिले, इसलिए यह कुल खर्च अधूरा है।'],
unitMix:['Unit of quantity and price differ – check with the shop.','मात्रा और दाम की इकाई अलग है – दुकान पर पूछ लें।'],
notIncl:['Not included','शामिल नहीं'],
costNote:['Material cost only. Labour, transport and tools are not included.','केवल सामान का खर्च। मज़दूरी, ढुलाई और औज़ार शामिल नहीं हैं।'],
srcs:['Price sources','दाम के स्रोत'],
liveNote:['Based on your photo. AI guidance is not an engineer’s inspection.','आपकी फ़ोटो पर आधारित। AI की सलाह इंजीनियर की जाँच नहीं है।'],
geoOk:['The 3D model shows the damage found in your photo and the recommended repair.','3D मॉडल में आपकी फ़ोटो में मिली खराबी और सुझाई गई मरम्मत दिखती है।'],
geoWait:['Preparing the 3D view of your damage…','आपकी खराबी का 3D दृश्य तैयार हो रहा है…'],
geoFail:['The 3D view of your damage could not be prepared, so a plain model is shown.','आपकी खराबी का 3D दृश्य तैयार नहीं हो सका, इसलिए सादा मॉडल दिखाया गया है।'],
geoNone:['No safe 3D view of this damage could be made, so a plain model is shown.','इस खराबी का सुरक्षित 3D दृश्य नहीं बन सका, इसलिए सादा मॉडल दिखाया गया है।'],
geoType:['A 3D model is not available for this type of house, so a plain model is shown.','इस तरह के घर का 3D मॉडल उपलब्ध नहीं है, इसलिए सादा मॉडल दिखाया गया है।'],
aiEn:['AI-written details are shown in English.','AI द्वारा लिखा विवरण अंग्रेज़ी में दिखाया गया है।'],
photoCap:['Your photo','आपकी फ़ोटो'],
htype:{tin_sheet_house:['Tin-sheet house','टीन की छत वाला घर'],plastic_sheet_shelter:['Plastic-sheet shelter','प्लास्टिक की झोपड़ी'],mud_house:['Mud house','मिट्टी का घर'],brick_house:['Brick house','ईंट का घर'],concrete_house:['Concrete house','कंक्रीट का घर'],other:['Other type of house','दूसरी तरह का घर'],uncertain:['House type not certain','घर का प्रकार स्पष्ट नहीं']}
});

/* ---------- 3D ---------- */
const T=window.T; let renderer,scene,camera,controls,model,dirty=true;
const box=$('#view');
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,side:T.DoubleSide,...o});
const M={wood:mat(0x9a6b42),mud:mat(0xb89070,{roughness:1}),dark:mat(0x2b1d14),tin:mat(0xb9c2c6,{metalness:.35,roughness:.45}),rust:mat(0x9b5236,{metalness:.2}),
 new:mat(0xdde5e8,{metalness:.4,roughness:.35}),tape:mat(0x454b50),tarp:mat(0x2f6fb0),plastic:mat(0x4d86bd),banner:mat(0xd9b44a),screw:mat(0x555555,{metalness:.6}),
 lime:mat(0xd9c5a5),straw:mat(0xc19a68),dung:mat(0x8f7a55),ground:mat(0xd9c3a3),mark:new T.MeshBasicMaterial({color:0xe8702a})};
M.plasticSoft=mat(0x4d86bd,{transparent:true,opacity:.45});

/* Named parts of the current house. The backend's AI geometry (GeometryRepairPlan)
   refers to these names; positions it gives are local to the part's group. */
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

/* ----- AI geometry from POST /api/generate-geometry ----- */
/* Roof sheets and side panels lie in their group's local XZ plane, so a flat 'plane'
   sent with no rotation is laid down onto that surface instead of standing upright. */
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

function disposeTree(o){o.traverse(n=>{if(n.geometry)n.geometry.dispose()})}
function liveGeometry(){const g=live&&live.geometry;return g&&g.house_type===house&&g.modifications&&g.modifications.length?g:null}
function build(){
 if(!renderer)return;
 if(model){scene.remove(model);disposeTree(model)}
 model=new T.Group();scene.add(model);
 for(const k in COMP)delete COMP[k];
 ({tin:tinHouse,plastic:plasticHouse,mud:mudHouse})[house](live?'intact':'sample');
 add(new T.CylinderGeometry(2.9,2.9,.06,64),M.ground,[0,-.04,0]);
 const g=liveGeometry();if(g)applyGeometry(g);
 dirty=true;
}
function home(){camera.position.set(4.2,4.6,6.3);controls.target.set(0,1.1,0);fit();controls.update()}
function fit(){const w=box.clientWidth,h=box.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=w/h<1.3?2*Math.atan(Math.tan(19*Math.PI/180)*1.3/(w/h))*180/Math.PI:38;camera.updateProjectionMatrix();dirty=true}
function zoom(f){const o=camera.position.clone().sub(controls.target);o.setLength(Math.min(11,Math.max(3,o.length()*f)));camera.position.copy(controls.target).add(o)}
try{
 renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;
 box.prepend(renderer.domElement);
 scene=new T.Scene();camera=new T.PerspectiveCamera(38,1,.1,100);
 scene.add(new T.HemisphereLight(0xffffff,0x9a7a5a,1.9));
 const sun=new T.DirectionalLight(0xfff2dd,2);sun.position.set(3,7,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.002;sun.shadow.normalBias=.03;
 Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});scene.add(sun);
 controls=new window.Orbit(camera,renderer.domElement);controls.enablePan=false;controls.enableZoom=false;controls.enableDamping=true;controls.maxPolarAngle=1.5;
 renderer.domElement.style.touchAction='pan-y';
 home();new ResizeObserver(fit).observe(box);
 renderer.setAnimationLoop(()=>{if(controls.update()||dirty){dirty=false;renderer.render(scene,camera)}});
 $('#zin').onclick=()=>zoom(.82);$('#zout').onclick=()=>zoom(1.22);$('#reset').onclick=home;
 box.tabIndex=0;box.onkeydown=e=>{const a={ArrowLeft:-.25,ArrowRight:.25}[e.key];if(a){e.preventDefault();camera.position.applyAxisAngle(new T.Vector3(0,1,0),a)}};
}catch(e){renderer=null;$('#hint').textContent='3D view is not supported on this device.'}
/* ---------- quantities, prices, costs ---------- */
/* Repair plans give quantities as free text ("2 kg", "1 roll") and the price research gives a unit
   ("kg", "piece"). Units of the same kind are converted (500 g -> 0.5 kg); if the kinds differ the
   line is flagged so the person checks it with the shop instead of trusting a wrong multiplication. */
const UNIT_FAMILY={kg:['w',1],g:['w',.001],l:['v',1],ml:['v',.001],m:['len',1],cm:['len',.01],ft:['len',.3048],sqft:['area',1]};
const UNIT_RX=[['sqft',/sq\.?\s?(?:ft|feet|foot)|square\s(?:feet|foot)/],['kg',/\b(?:kgs?|kilos?|kilograms?)\b/],['ml',/\b(?:ml|millilit(?:re|er)s?)\b/],
 ['l',/\b(?:l|ltrs?|lit(?:re|er)s?)\b/],['g',/\b(?:g|gms?|grams?)\b/],['cm',/\b(?:cm|centimet(?:re|er)s?)\b/],['m',/\b(?:m|mtrs?|met(?:re|er)s?)\b/],['ft',/\b(?:ft|feet|foot)\b/]];
function unitOf(text){const s=String(text||'').toLowerCase();for(const [u,rx] of UNIT_RX)if(rx.test(s))return u;return s.trim()?'count':''}
function parseQty(text){
 const s=String(text||'').toLowerCase(),m=s.match(/(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?/);
 let v=null;
 if(m){v=+m[1];if(m[2])v/=+m[2];else if(m[3])v=Math.max(v,+m[3])}else if(/\bhalf\b/.test(s))v=.5;
 return {value:v>0?v:null,unit:unitOf(m?s.slice(m.index+m[0].length):s)}}
function qtyFor(q,priceUnit){
 let v=q.value!=null?q.value:1,mismatch=false;
 const qu=q.unit,pu=unitOf(priceUnit),fq=qu&&(UNIT_FAMILY[qu]?UNIT_FAMILY[qu][0]:'count'),fp=pu&&(UNIT_FAMILY[pu]?UNIT_FAMILY[pu][0]:'count');
 if(fq&&fp){if(fq!==fp)mismatch=true;else if(fq!=='count')v=v*UNIT_FAMILY[qu][1]/UNIT_FAMILY[pu][1]}
 return {qty:v,mismatch}}
/* lower-case, drop punctuation and common word endings so "Roofing sealant" matches "Roof sealants" */
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]+/g,' ').split(/\s+/).filter(Boolean).map(w=>w.length>4?w.replace(/(ing|es|s)$/,''):w).join(' ');
function findPrice(list,name){
 const n=norm(name);if(!n)return null;const nt=new Set(n.split(' '));let best=null,score=0;
 for(const p of list){const k=norm(p.material_name);if(!k)continue;
  let sc=k===n?1:(k.includes(n)||n.includes(k))?.8:0;
  if(!sc){const kt=new Set(k.split(' ')),inter=[...kt].filter(x=>nt.has(x)).length;sc=inter/(kt.size+nt.size-inter)}
  if(sc>score){score=sc;best=p}}
 return score>=.5?best:null}
function lineFor(m,list){
 const q=parseQty(m.quantity_estimate),pr=findPrice(list,m.name);
 const lo=pr?(pr.price_min??pr.price_max):null,hi=pr?(pr.price_max??pr.price_min):null;
 const l={name:m.name,qtyText:m.quantity_estimate,priced:false,qty:q.value||1,unit:pr?pr.unit:'',mismatch:false,lo:null,hi:null,totMin:null,totMax:null};
 if(lo!=null&&hi!=null){const f=qtyFor(q,pr.unit);Object.assign(l,{priced:true,qty:f.qty,mismatch:f.mismatch,lo:Math.min(lo,hi),hi:Math.max(lo,hi)})}
 return l}
/* POST /api/calculate-cost for every repair option; the server sends Decimals as strings */
async function computeCosts(){
 const r=cache.prices.research||{},list=r.material_prices||[],jobs=[];
 cache.costs={};
 cache.plan.plans.forEach((p,i)=>p.repair_options.forEach((o,j)=>{
  const lines=o.materials.map(m=>lineFor(m,list)),priced=lines.filter(l=>l.priced);
  const e={lines,missing:lines.length-priced.length,mismatch:priced.some(l=>l.mismatch),totMin:null,totMax:null};
  cache.costs[i+'.'+j]=e;
  if(!priced.length)return;
  const local=()=>{priced.forEach(l=>{l.totMin=l.qty*l.lo;l.totMax=l.qty*l.hi});e.totMin=priced.reduce((s,l)=>s+l.totMin,0);e.totMax=priced.reduce((s,l)=>s+l.totMax,0)};
  jobs.push(API.calculateCost({location:r.location||'India',materials:priced.map(l=>({material_name:l.name,quantity:l.qty,unit:l.unit||'unit',price_min:l.lo,price_max:l.hi}))})
   .then(res=>{const ce=res.cost_estimate;priced.forEach((l,k)=>{l.totMin=+ce.items[k].total_min;l.totMax=+ce.items[k].total_max});e.totMin=+ce.total_min;e.totMax=+ce.total_max},local))}));
 await Promise.all(jobs)}
const costFor=(i,j)=>cache.costs&&cache.costs[i+'.'+j];

/* ---------- live view-model ---------- */
function buildLive(){
 const A=cache.analysis;if(!A)return null;
 const damage=A.damage||[],plans=cache.plan&&cache.plan.plans,used=new Set();
 const problems=plans?plans.map((p,i)=>{
   let d=damage.findIndex((x,k)=>!used.has(k)&&norm(x.problem)===norm(p.problem));
   if(d<0&&damage[i]&&!used.has(i))d=i;if(d>=0)used.add(d);
   return {title:p.problem,severity:p.severity,dmg:d,plan:p}})
  :damage.map((d,i)=>({title:d.problem,severity:d.severity,dmg:i,plan:null}));
 return {analysis:A,problems,geometry:cache.geometry}}

/* ---------- photo ---------- */
/* Phone photos are large: shrink before upload (faster on slow networks, stays under the 8 MB limit). */
async function preparePhoto(file){
 let bmp=null;try{bmp=await createImageBitmap(file)}catch(e){}
 if(bmp){
  const s=Math.min(1,MAX_SIDE/Math.max(bmp.width,bmp.height));
  if(file.size>1.5*1024*1024||s<1){
   const c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
   const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);
   const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));
   if(bmp.close)bmp.close();
   if(blob&&blob.size<file.size)return blob}
  else if(bmp.close)bmp.close()}
 if(file.size>MAX_UPLOAD)throw {kind:'toobig'};
 return file}
function setPhoto(f){
 if(!OK_TYPES.test(f.type)){showMsg(t(UI.badType));return false}
 resetResults();
 if(photoUrl)URL.revokeObjectURL(photoUrl);
 photoFile=f;photoUrl=URL.createObjectURL(f);
 $('#photo').src=$('#thumb').src=photoUrl;
 build();return true}
function resetResults(){
 runId++;busy=false;cache=newCache();live=null;prob=0;opt=0;done=new Set([0]);
 Object.keys(stages).forEach(k=>stages[k]='idle');$('#stages').hidden=true;showMsg('')}

/* ---------- pipeline ---------- */
function setStage(k,s){stages[k]=s;$$('#stages [data-stage]').forEach(e=>e.dataset.state=stages[e.dataset.stage])}
function showMsg(text,kind){const m=$('#msg');m.hidden=!text;m.textContent=text||'';m.className='msg'+(kind==='info'?' info':'')}
function errText(e){
 if(e&&e.kind==='network')return t(UI.netErr);
 if(e&&e.kind==='timeout')return t(UI.timeoutErr);
 if(e&&e.kind==='toobig')return t(UI.tooBig);
 if(e&&e.kind==='http')return t(UI.srvErr)+': '+e.message;
 return String(e&&e.message||e)}
let scrolled=false;
async function runPipeline(){
 if(busy)return;
 if(!photoFile){showMsg(t(UI.needPhoto));return}
 const run=++runId;busy=true;showMsg('');$('#stages').hidden=false;
 try{
  /* 1. read the photo */
  if(!cache.analysis){
   setStage('read','active');render();
   const blob=await preparePhoto(photoFile);
   const r=await API.analyzeImage(blob,'photo.jpg');if(run!==runId)return;
   cache.analysis=r.analysis}
  setStage('read','done');
  const h=HOUSE_OF[cache.analysis.housing_type];if(h)house=h;
  live=buildLive();prob=0;opt=0;done=new Set();build();render();
  if(!scrolled){scrolled=true;$('#compare').scrollIntoView({behavior:'smooth'})}
  if(!cache.analysis.damage.length){['plan','price','model'].forEach(k=>setStage(k,'done'));return}
  /* 2. repair options */
  if(!cache.plan){
   setStage('plan','active');render();
   const r=await API.repairOptions(cache.analysis);if(run!==runId)return;
   cache.plan=r.repair_plan}
  setStage('plan','done');
  live=buildLive();build();render();
  /* 3 + 4. prices/costs and the 3D geometry do not depend on each other */
  await Promise.all([priceJob(run),geometryJob(run)]);
 }catch(e){
  if(run!==runId)return;
  const st=Object.keys(stages).find(k=>stages[k]==='active');if(st)setStage(st,'fail');
  showMsg(errText(e));
 }finally{if(run===runId){busy=false;render()}}}
async function priceJob(run){
 if(cache.costs){setStage('price','done');return}
 if(!cache.plan.plans.some(p=>p.repair_options.some(o=>o.materials.length))){setStage('price','done');return}
 setStage('price','active');render();
 try{
  if(!cache.prices){const r=await API.researchPrices(cache.plan,$('#loc').value.trim()||'India');if(run!==runId)return;cache.prices=r}
  await computeCosts();if(run!==runId)return;
  cache.priceError=null;setStage('price','done');
 }catch(e){if(run!==runId)return;cache.priceError=e;setStage('price','fail')}
 live=buildLive();render()}
async function geometryJob(run){
 if(cache.geometry){setStage('model','done');return}
 if(!HOUSE_OF[cache.analysis.housing_type]){setStage('model','done');return}
 setStage('model','active');render();
 try{
  const r=await API.generateGeometry(cache.analysis,cache.plan);if(run!==runId)return;
  cache.geometry=r.geometry_plan;cache.geometryProvider=r.provider;cache.geometryError=null;setStage('model','done');
 }catch(e){if(run!==runId)return;cache.geometryError=e;setStage('model','fail')}
 live=buildLive();build();render()}

/* ---------- UI ---------- */
const vis=(sel,on)=>{$(sel).hidden=!on};
const money=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const range=(a,b)=>a==null||b==null?'—':(Math.round(a)===Math.round(b)?money(a):money(a)+' – '+money(b));
const sevBadge=s=>s?`<span class="sev ${esc(s)}">${esc(t(UI.sev[s])||s)}</span>`:'';
let alertKey='';

function renderPhoto(){
 const show=!!photoUrl;
 $('#thumb').hidden=!photoUrl;
 $('#current').hidden=!show;$('#none').hidden=show;
 $('#pbox').classList.toggle('own',!!photoUrl);
 $('#none').textContent=lang?'इस घर की फ़ोटो जोड़ें। नीचे 3D मॉडल में खराबी दिखाने के लिए "पहले" चुनें।':'Add a photo of this home. Choose "Original" on the 3D model to see the example damage.';
 const P=live&&live.problems[prob];
 $('#caption').innerHTML=live?(P?esc(P.title)+sevBadge(P.severity):esc(t(UI.photoCap))):esc(t(UI.photoCap));
 drawRegions()}
function drawRegions(){
 const el=$('#regions');el.innerHTML='';
 const img=$('#photo');if(!live||!photoUrl||!img.naturalWidth)return;
 const W=img.clientWidth,H=img.clientHeight,r=img.naturalWidth/img.naturalHeight;
 let w=W,h=W/r;if(h>H){h=H;w=H*r}
 const ox=(W-w)/2,oy=(H-h)/2,P=live.problems[prob];
 live.analysis.damage.forEach((d,i)=>{
  const g=d.location&&d.location.image_region;if(!g)return;
  const n=live.problems.findIndex(p=>p.dmg===i),e=document.createElement('div');
  e.className='region'+(P&&P.dmg===i?' sel':'');
  e.style.cssText=`left:${ox+g.x_min*w}px;top:${oy+g.y_min*h}px;width:${(g.x_max-g.x_min)*w}px;height:${(g.y_max-g.y_min)*h}px`;
  e.title=d.problem;e.innerHTML=`<b>${(n<0?i:n)+1}</b>`;el.appendChild(e)})}

function renderAlerts(){
 const A=live&&live.analysis;vis('#alerts',!!A);if(!A)return;
 const key=lang+'|'+A.overall_assessment+'|'+A.safety_warnings.length;if(key===alertKey)return;alertKey=key;
 let h=`<p>${esc(A.overall_assessment)}</p>`;
 if(A.professional_inspection_required)h+=`<p class="pro-flag">${esc(t(UI.proFlag))}</p>`;
 if(A.safety_warnings.length)h+=`<h3>${esc(t(UI.warns))}</h3><ul>${A.safety_warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`;
 if(A.unknowns.length)h+=`<details><summary>${esc(t(UI.unknown))}</summary><ul>${A.unknowns.map(w=>`<li>${esc(w)}</li>`).join('')}</ul></details>`;
 $('#alertBody').innerHTML=h}

function renderNote(){
 let s;
 if(!live)s=t(photoUrl?UI.own:UI.sample);
 else{
  const A=live.analysis,ht=UI.htype[A.housing_type];
  s=(ht?t(ht)+'. ':'')+t(UI.liveNote);
  if(!HOUSE_OF[A.housing_type])s+=' '+t(UI.geoType);
  else if(cache.geometryError)s+=' '+t(UI.geoFail);
  else if(liveGeometry())s+=' '+t(UI.geoOk);
  else if(cache.geometry)s+=' '+t(UI.geoNone);
  else if(stages.model==='active')s+=' '+t(UI.geoWait)}
 $('#note').textContent=s}

function render(){
 document.documentElement.lang=lang?'hi':'en';
 $$('[data-t]').forEach(e=>e.textContent=t(UI[e.dataset.t]));
 $$('[data-tp]').forEach(e=>e.placeholder=t(UI[e.dataset.tp]));
 $$('[data-house]').forEach(b=>b.setAttribute('aria-current',b.dataset.house===house));
 $$('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.lang===lang));
 $$('[data-rep]').forEach(b=>b.setAttribute('aria-pressed',!!+b.dataset.rep===repaired));
 const an=$('#analyse');an.disabled=busy;if(busy)an.textContent=t(UI.busy);
 renderPhoto();renderAlerts();renderNote();
 $('.seg').hidden=!!live&&!liveGeometry();
 $('#aiNote').hidden=!(live&&lang);
 live?renderLive():renderSample()}

function renderSample(){
 const d=DATA[house],o=d.opts[opt],mc=o.items.reduce((s,i)=>s+i[2],0),total=x=>x.items.reduce((s,i)=>s+i[2],x.extra);
 ['#costs','#procCard','#opts'].forEach(s=>vis(s,true));
 ['#probs','#pro','#diyMsg','#precautions','#limits','#sources','#gsug'].forEach(s=>vis(s,false));
 $('#priceNote').textContent='';
 $('#opts').innerHTML=d.opts.map((x,i)=>`<button class="opt" data-opt="${i}" aria-pressed="${i===opt}"><i></i><span><b>${t(x.name)} • ₹${total(x)}</b><small>${t(x.sub)}</small></span></button>`).join('');
 $$('[data-opt]').forEach(b=>b.onclick=()=>{opt=+b.dataset.opt;repaired=true;build();render();$$('[data-opt]')[opt].focus()});
 $('#rows').innerHTML=o.items.map(i=>`<tr><td>${t(i[0])}</td><td>${t(i[1])}</td><td>₹${i[2]}</td></tr>`).join('');
 $('#mc').textContent='₹'+mc;$('#tc').textContent='₹'+o.extra;$('#tot').textContent='₹'+total(o);
 vis('#safe',house==='tin');
 renderSteps(d.steps.map(t))}

function renderSteps(list){
 $('#steps').innerHTML=list.map((s,i)=>`<li class="${done.has(i)?'done':''}"><button data-step="${i}" aria-pressed="${done.has(i)}"><i>${done.has(i)?'✓':i+1}</i><span>${esc(s)}</span></button></li>`).join('');
 $$('[data-step]').forEach(b=>b.onclick=()=>{const i=+b.dataset.step;done.has(i)?done.delete(i):done.add(i);render();$$('[data-step]')[i].focus()})}
const list=(title,items)=>items&&items.length?`<h3>${esc(title)}</h3><ul>${items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';

function renderLive(){
 const L=live,P=L.problems[prob];
 vis('#safe',false);
 vis('#probs',L.problems.length>1);
 $('#probs').innerHTML=L.problems.map((p,i)=>`<button class="prob" data-prob="${i}" aria-pressed="${i===prob}">${i+1}. ${esc(p.title)}${sevBadge(p.severity)}</button>`).join('');
 $$('[data-prob]').forEach(b=>b.onclick=()=>{prob=+b.dataset.prob;opt=0;done=new Set();render();$$('[data-prob]')[prob].focus()});
 const only=on=>{['#opts','#costs','#procCard'].forEach(s=>vis(s,on))};
 /* nothing found / plan not ready */
 if(!P||!P.plan){
  only(false);vis('#pro',false);
  $('#diyMsg').hidden=false;$('#diyMsg').textContent=t(!P?UI.noDamage:(busy?UI.pending:UI.noPlan));return}
 $('#diyMsg').hidden=true;
 const pl=P.plan,opts=pl.repair_options;
 /* professional help panel (critical / high severity) */
 const needPro=pl.professional_help_required||!opts.length;
 vis('#pro',needPro);
 if(needPro)$('#pro').innerHTML=`<h2>${esc(t(UI.needPro))}</h2><p>${esc(pl.reason)}</p>${list(t(UI.safeNow),pl.safety_actions)}${opts.length?'':`<p class="muted">${esc(t(UI.noDiy))}</p>`}`;
 if(!opts.length){only(false);return}
 only(true);
 opt=Math.min(opt,opts.length-1);
 const o=opts[opt],c=costFor(prob,opt);
 const tot=x=>x?range(x.totMin,x.totMax):(cache.priceError?'—':'…');
 $('#opts').innerHTML=opts.map((x,j)=>`<button class="opt" data-opt="${j}" aria-pressed="${j===opt}"><i></i><span><b>${esc(x.title)} • ${esc(tot(costFor(prob,j)))}</b><small>${esc(t(UI.aff[x.affordability])||'')} • ${esc(t(UI.diff[x.difficulty])||'')} — ${esc(x.approach)}</small></span></button>`).join('');
 $$('[data-opt]').forEach(b=>b.onclick=()=>{opt=+b.dataset.opt;done=new Set();repaired=true;build();render();$$('[data-opt]')[opt].focus()});
 /* materials */
 const lines=c?c.lines:o.materials.map(m=>({name:m.name,qtyText:m.quantity_estimate,priced:false}));
 const cell=l=>{
  if(l.priced&&l.totMin!=null)return `<span title="${esc(range(l.lo,l.hi)+(l.unit?' / '+l.unit:''))}">${esc(range(l.totMin,l.totMax))}</span>`+(l.mismatch?`<span class="warnmark" title="${esc(t(UI.unitMix))}">⚠</span>`:'');
  return esc(cache.costs?t(UI.priceNone):(cache.priceError?'—':(stages.price==='active'?'…':'—')))};
 $('#rows').innerHTML=lines.map(l=>`<tr><td>${esc(l.name)}</td><td>${esc(l.qtyText)}</td><td>${cell(l)}</td></tr>`).join('');
 /* budget */
 const have=c&&c.totMin!=null;
 $('#mc').textContent=have?range(c.totMin,c.totMax):(cache.priceError?'—':'…');
 $('#tc').textContent=t(UI.notIncl);
 $('#tot').textContent=have?range(c.totMin,c.totMax):(cache.priceError?'—':'…');
 const R=cache.prices,notes=[];
 if(cache.priceError)notes.push(t(UI.priceFail));
 else if(!cache.costs&&stages.price==='active')notes.push(t(UI.priceWait));
 else if(R){
  notes.push(t(R.price_type==='grounded_research'?UI.priceWeb:UI.priceEst));
  if(c&&c.missing)notes.push(t(UI.partial));
  if(c&&c.mismatch)notes.push(t(UI.unitMix));
  notes.push(t(UI.costNote));
  if(R.research&&R.research.research_notes)notes.push(R.research.research_notes)}
 $('#priceNote').textContent=notes.join(' ');
 const links=((R&&R.sources)||[]).filter(s=>/^https?:\/\//i.test(s.url||'')).slice(0,5);
 vis('#sources',links.length>0);
 $('#sources').innerHTML=links.length?`<b>${esc(t(UI.srcs))}</b><ul>${links.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title||s.url)}</a></li>`).join('')}</ul>`:'';
 /* Google asks that search suggestions from grounded answers be shown; it is sandboxed HTML supplied by Google. */
 const sg=R&&R.search_suggestions;vis('#gsug',!!sg);
 const g=$('#gsug');
 if(sg){if(g.dataset.k!==sg){g.dataset.k=sg;g.innerHTML=`<iframe sandbox="allow-popups allow-popups-to-escape-sandbox" title="Google Search suggestions" srcdoc="${esc('<base target="_blank">'+sg)}"></iframe>`}}
 else{g.innerHTML='';delete g.dataset.k}
 /* procedure */
 const caution=list(t(UI.cautions),o.safety_precautions)+(cache.plan.overall_safety_note?`<p class="muted">${esc(cache.plan.overall_safety_note)}</p>`:'');
 vis('#precautions',!!caution);$('#precautions').innerHTML=caution;
 vis('#limits',true);
 $('#limits').innerHTML=(o.requires_professional?`<p class="pro-flag">${esc(t(UI.needPro))}</p>`:'')+list(t(UI.limits),o.limitations);
 renderSteps(o.steps)}

/* ---------- events ---------- */
function resetAll(h){
 resetResults();house=h;repaired=true;
 if(photoUrl)URL.revokeObjectURL(photoUrl);
 photoFile=null;photoUrl=null;scrolled=false;
 $('#photo').removeAttribute('src');$('#thumb').removeAttribute('src');
 done=new Set();build();render()}
$$('[data-house]').forEach(b=>b.onclick=e=>{e.preventDefault();scrollTo({top:0,behavior:'smooth'});resetAll(b.dataset.house)});
$$('[data-lang]').forEach(b=>b.onclick=()=>{lang=+b.dataset.lang;if(window.speechSynthesis)speechSynthesis.cancel();render()});
$$('[data-rep]').forEach(b=>b.onclick=()=>{repaired=!!+b.dataset.rep;build();render()});
$('#file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;scrolled=false;if(setPhoto(f))render()};
$('#analyse').onclick=()=>{
 if(!photoFile){showMsg(t(UI.needPhoto));return}
 runPipeline()};
$('#photo').addEventListener('load',drawRegions);
new ResizeObserver(drawRegions).observe($('#pbox'));
$$('.speak').forEach(b=>b.onclick=()=>{const s=window.speechSynthesis;if(!s)return;if(s.speaking){s.cancel();return}
 let text,voice;
 if(live){
  const P=live.problems[prob],pl=P&&P.plan,o=pl&&pl.repair_options[opt];
  text=[P?P.title:t(UI.noDamage),...(o?[o.title,...o.steps,...o.safety_precautions]:pl?[pl.reason,...pl.safety_actions]:[])].join('. ');voice='en-IN'}
 else{const d=DATA[house];text=[t(d.problem),...d.steps.map(t),house==='tin'?t(UI.safe):''].join('. ');voice=lang?'hi-IN':'en-IN'}
 const u=new SpeechSynthesisUtterance(text);u.lang=voice;s.speak(u)});

/* ---------- profile button ---------- */
/* Shows the signed-in person's initial; /login is the login page (or the account card when signed in). */
const pbtn=$('.pbtn');
if(pbtn){
 pbtn.onclick=()=>{location.href='/login?next=%2Fapp&lang='+(lang?'hi':'en')};
 if(window.AashrayAuth)AashrayAuth.onChange(u=>{
  pbtn.textContent=u&&u.name?[...u.name.trim()][0].toUpperCase():'P';
  pbtn.title=u?u.name:'Login'})}

/* ---------- start ---------- */
const q=new URLSearchParams(location.search);
if(q.get('lang')==='hi')lang=1;
if(DATA[q.get('house')])house=q.get('house');
build();render();
if(q.get('analyse')){
 history.replaceState(null,'',location.pathname);
 PhotoStore.take().then(f=>{if(f&&setPhoto(f)){render();runPipeline()}else showMsg(t(UI.needPhoto),'info')},()=>showMsg(t(UI.needPhoto),'info'))}
})();