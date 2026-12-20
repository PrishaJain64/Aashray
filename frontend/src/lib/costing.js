/*
 * Quantities, prices and costs of a repair option, and the "live" view-model of
 * an analysis. Pure functions - no DOM, no React.
 *
 * Repair plans give quantities as free text ("2 kg", "1 roll") and the price
 * research gives a unit ("kg", "piece"). Units of the same kind are converted
 * (500 g -> 0.5 kg); if the kinds differ the line is flagged so the person checks
 * it with the shop instead of trusting a wrong multiplication.
 */
import { repairApi } from '../api/repairApi';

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
export const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]+/g,' ').split(/\s+/).filter(Boolean).map(w=>w.length>4?w.replace(/(ing|es|s)$/,''):w).join(' ');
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

/* POST /api/calculate-cost for every repair option; the server sends Decimals as strings.
   Resolves with { "<problem>.<option>": {lines, missing, mismatch, totMin, totMax} }. */
export async function computeCosts(prices, plan) {
  const r = prices.research || {};
  const list = r.material_prices || [];
  const costs = {};
  const jobs = [];

  plan.plans.forEach((p, i) =>
    p.repair_options.forEach((o, j) => {
      const lines = o.materials.map((m) => lineFor(m, list));
      const priced = lines.filter((l) => l.priced);
      const e = { lines, missing: lines.length - priced.length, mismatch: priced.some((l) => l.mismatch), totMin: null, totMax: null };
      costs[i + '.' + j] = e;
      if (!priced.length) return;

      // same sums done here, used when the server cannot be reached
      const local = () => {
        priced.forEach((l) => {
          l.totMin = l.qty * l.lo;
          l.totMax = l.qty * l.hi;
        });
        e.totMin = priced.reduce((s, l) => s + l.totMin, 0);
        e.totMax = priced.reduce((s, l) => s + l.totMax, 0);
      };

      jobs.push(
        repairApi
          .calculateCost({
            location: r.location || 'India',
            materials: priced.map((l) => ({
              material_name: l.name,
              quantity: l.qty,
              unit: l.unit || 'unit',
              price_min: l.lo,
              price_max: l.hi,
            })),
          })
          .then((res) => {
            const ce = res.cost_estimate;
            priced.forEach((l, k) => {
              l.totMin = +ce.items[k].total_min;
              l.totMax = +ce.items[k].total_max;
            });
            e.totMin = +ce.total_min;
            e.totMax = +ce.total_max;
          })
          .catch(local)
      );
    })
  );

  await Promise.all(jobs);
  return costs;
}

/* ---------- live view-model: the analysis arranged as one entry per problem ---------- */
export function buildLive(cache) {
  const A = cache.analysis;
  if (!A) return null;
  const damage = A.damage || [];
  const plans = cache.plan && cache.plan.plans;
  const used = new Set();
  const problems = plans
    ? plans.map((p, i) => {
        let d = damage.findIndex((x, k) => !used.has(k) && norm(x.problem) === norm(p.problem));
        if (d < 0 && damage[i] && !used.has(i)) d = i;
        if (d >= 0) used.add(d);
        return { title: p.problem, severity: p.severity, dmg: d, plan: p };
      })
    : damage.map((d, i) => ({ title: d.problem, severity: d.severity, dmg: i, plan: null }));
  return { analysis: A, problems, geometry: cache.geometry };
}

/* ---------- photo: phone photos are large, so shrink before upload ---------- */
const MAX_UPLOAD = 8 * 1024 * 1024; // backend limit (8 MB)
const MAX_SIDE = 1600;

export async function preparePhoto(file) {
  let bmp = null;
  try {
    bmp = await createImageBitmap(file);
  } catch (e) {
    /* not decodable here; send the file as it is */
  }
  if (bmp) {
    const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (file.size > 1.5 * 1024 * 1024 || s < 1) {
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * s);
      c.height = Math.round(bmp.height * s);
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
      if (bmp.close) bmp.close();
      if (blob && blob.size < file.size) return blob;
    } else if (bmp.close) bmp.close();
  }
  if (file.size > MAX_UPLOAD) throw { kind: 'toobig' };
  return file;
}
