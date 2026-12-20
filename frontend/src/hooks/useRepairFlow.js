/*
 * useRepairFlow - everything that changes on the repair page, and the pipeline
 * that runs when the person presses "Analyse My Problem" (all calls go through
 * repairApi -> FastAPI backend):
 *
 *   1. POST /api/analyze-image     photo            -> damage analysis
 *   2. POST /api/repair-options    analysis         -> repair options per problem
 *   3. POST /api/research-prices   repair plan      -> material prices   } in
 *      POST /api/calculate-cost    options + prices -> cost per option   } parallel
 *   4. POST /api/generate-geometry analysis + plan  -> 3D damage / repair } with 3
 *
 * Before an analysis exists the page shows the built-in sample guide.
 *
 * Results are kept in `cache` (state, so the page re-renders) and mirrored in
 * cacheRef (so a second press of the button carries on where a failed run stopped).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { repairApi } from '../api/repairApi';
import { HOUSE_OF } from '../lib/repairData';
import { buildLive, computeCosts, preparePhoto } from '../lib/costing';

const OK_TYPES = /^image\/(jpeg|png|webp)$/;
const IDLE = { read: 'idle', plan: 'idle', price: 'idle', model: 'idle' };

const newCache = () => ({
  analysis: null, plan: null, prices: null, costs: null,
  geometry: null, geometryProvider: null, priceError: null, geometryError: null,
});

/* an error -> { key } into the UI texts (translated when it is shown) */
function errorMessage(e) {
  if (e && e.kind === 'network') return { key: 'netErr' };
  if (e && e.kind === 'timeout') return { key: 'timeoutErr' };
  if (e && e.kind === 'toobig') return { key: 'tooBig' };
  if (e && e.kind === 'http') return { key: 'srvErr', detail: e.message };
  return { raw: String((e && e.message) || e) };
}

export default function useRepairFlow(initialHouse) {
  const [house, setHouse] = useState(initialHouse);
  const [opt, setOpt] = useState(0);
  const [prob, setProb] = useState(0);
  const [repaired, setRepaired] = useState(true);
  const [done, setDone] = useState(() => new Set([0]));
  const [photo, setPhoto] = useState(null); // { file, url }
  const [busy, setBusy] = useState(false);
  const [stages, setStages] = useState(IDLE);
  const [showStages, setShowStages] = useState(false);
  const [msg, setMsg] = useState(null); // { key, detail?, raw?, info? }
  const [cache, setCache] = useState(newCache);
  const [loc, setLoc] = useState('');

  const runId = useRef(0);
  const busyRef = useRef(false);
  const cacheRef = useRef(cache);
  const stagesRef = useRef(IDLE);
  const photoRef = useRef(null);
  const locRef = useRef('');
  const scrolledRef = useRef(false);
  locRef.current = loc;

  const live = useMemo(() => buildLive(cache), [cache]);

  const patch = useCallback((p) => {
    cacheRef.current = { ...cacheRef.current, ...p };
    setCache(cacheRef.current);
  }, []);

  const setStage = useCallback((k, s) => {
    stagesRef.current = { ...stagesRef.current, [k]: s };
    setStages(stagesRef.current);
  }, []);

  const resetResults = useCallback(() => {
    runId.current++;
    busyRef.current = false;
    setBusy(false);
    cacheRef.current = newCache();
    setCache(cacheRef.current);
    setProb(0);
    setOpt(0);
    setDone(new Set([0]));
    stagesRef.current = IDLE;
    setStages(IDLE);
    setShowStages(false);
    setMsg(null);
  }, []);

  const dropPhoto = useCallback((next) => {
    if (photoRef.current) URL.revokeObjectURL(photoRef.current.url);
    photoRef.current = next;
    setPhoto(next);
  }, []);

  /** Use a chosen file as the photo. Returns false (with a message) if it is not an image we accept. */
  const choosePhoto = useCallback(
    (file) => {
      scrolledRef.current = false;
      if (!OK_TYPES.test(file.type)) {
        setMsg({ key: 'badType' });
        return false;
      }
      resetResults();
      dropPhoto({ file, url: URL.createObjectURL(file) });
      return true;
    },
    [resetResults, dropPhoto]
  );

  /** A different house type from the header: start again with the sample guide. */
  const resetAll = useCallback(
    (h) => {
      resetResults();
      setHouse(h);
      setRepaired(true);
      dropPhoto(null);
      scrolledRef.current = false;
      setDone(new Set());
    },
    [resetResults, dropPhoto]
  );

  const toggleStep = useCallback((i) => {
    setDone((d) => {
      const n = new Set(d);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  }, []);

  /** Pick a repair option (live results start its step list afresh). */
  const chooseOpt = useCallback((j, clearSteps) => {
    setOpt(j);
    setRepaired(true);
    if (clearSteps) setDone(new Set());
  }, []);

  /** Pick one of the problems found in the photo. */
  const chooseProb = useCallback((i) => {
    setProb(i);
    setOpt(0);
    setDone(new Set());
  }, []);

  /* ---------- the pipeline ---------- */
  async function priceJob(run) {
    if (cacheRef.current.costs) return setStage('price', 'done');
    const plan = cacheRef.current.plan;
    if (!plan.plans.some((p) => p.repair_options.some((o) => o.materials.length))) return setStage('price', 'done');
    setStage('price', 'active');
    try {
      if (!cacheRef.current.prices) {
        const r = await repairApi.researchPrices(plan, locRef.current.trim() || 'India');
        if (run !== runId.current) return;
        patch({ prices: r });
      }
      const costs = await computeCosts(cacheRef.current.prices, plan);
      if (run !== runId.current) return;
      patch({ costs, priceError: null });
      setStage('price', 'done');
    } catch (e) {
      if (run !== runId.current) return;
      patch({ priceError: e });
      setStage('price', 'fail');
    }
  }

  async function geometryJob(run) {
    if (cacheRef.current.geometry) return setStage('model', 'done');
    const { analysis, plan } = cacheRef.current;
    if (!HOUSE_OF[analysis.housing_type]) return setStage('model', 'done');
    setStage('model', 'active');
    try {
      const r = await repairApi.generateGeometry(analysis, plan);
      if (run !== runId.current) return;
      patch({ geometry: r.geometry_plan, geometryProvider: r.provider, geometryError: null });
      setStage('model', 'done');
    } catch (e) {
      if (run !== runId.current) return;
      patch({ geometryError: e });
      setStage('model', 'fail');
    }
  }

  async function analyse(file = photoRef.current && photoRef.current.file) {
    if (busyRef.current) return;
    if (!file) {
      setMsg({ key: 'needPhoto' });
      return;
    }
    const run = ++runId.current;
    busyRef.current = true;
    setBusy(true);
    setMsg(null);
    setShowStages(true);
    try {
      /* 1. read the photo */
      if (!cacheRef.current.analysis) {
        setStage('read', 'active');
        const blob = await preparePhoto(file);
        const r = await repairApi.analyzeImage(blob, 'photo.jpg');
        if (run !== runId.current) return;
        patch({ analysis: r.analysis });
      }
      setStage('read', 'done');
      const analysis = cacheRef.current.analysis;
      const h = HOUSE_OF[analysis.housing_type];
      if (h) setHouse(h);
      setProb(0);
      setOpt(0);
      setDone(new Set());
      if (!analysis.damage.length) {
        ['plan', 'price', 'model'].forEach((k) => setStage(k, 'done'));
        return;
      }

      /* 2. repair options */
      if (!cacheRef.current.plan) {
        setStage('plan', 'active');
        const r = await repairApi.repairOptions(analysis);
        if (run !== runId.current) return;
        patch({ plan: r.repair_plan });
      }
      setStage('plan', 'done');

      /* 3 + 4. prices/costs and the 3D geometry do not depend on each other */
      await Promise.all([priceJob(run), geometryJob(run)]);
    } catch (e) {
      if (run !== runId.current) return;
      const active = Object.keys(stagesRef.current).find((k) => stagesRef.current[k] === 'active');
      if (active) setStage(active, 'fail');
      setMsg(errorMessage(e));
    } finally {
      if (run === runId.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }

  /* leaving the page: stop any running analysis and free the photo */
  useEffect(
    () => () => {
      runId.current++;
      if (photoRef.current) URL.revokeObjectURL(photoRef.current.url);
    },
    []
  );

  return {
    house, opt, prob, repaired, setRepaired, done, toggleStep,
    photo, busy, stages, showStages, msg, setMsg, cache, live, loc, setLoc,
    scrolledRef, chooseOpt, chooseProb, choosePhoto, resetAll, analyse,
  };
}
