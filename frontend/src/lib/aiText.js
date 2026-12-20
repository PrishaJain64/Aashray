/*
 * The AI (Gemini) writes the photo assessment, repair options, steps, safety
 * notes ... in English. These helpers list every such string, so the page can
 * get a Hindi version of all of them in one call (useAiTranslation).
 */

const push = (set, v) => {
  if (typeof v === 'string' && v.trim() && /[A-Za-z]/.test(v)) set.add(v);
};
const pushAll = (set, arr) => (arr || []).forEach((v) => push(set, v));

/** Every English sentence in the analysis, repair plan and price notes. */
export function collectAiTexts({ analysis, plan, prices } = {}) {
  const set = new Set();
  if (analysis) {
    push(set, analysis.overall_assessment);
    pushAll(set, analysis.safety_warnings);
    pushAll(set, analysis.unknowns);
    (analysis.damage || []).forEach((d) => {
      push(set, d.problem);
      push(set, d.description);
      pushAll(set, d.consequences);
      if (d.location) {
        push(set, d.location.visible_component);
        push(set, d.location.description);
      }
    });
  }
  if (plan) {
    push(set, plan.overall_safety_note);
    (plan.plans || []).forEach((p) => {
      push(set, p.problem);
      push(set, p.reason);
      pushAll(set, p.safety_actions);
      (p.repair_options || []).forEach((o) => {
        push(set, o.title);
        push(set, o.approach);
        pushAll(set, o.steps);
        pushAll(set, o.safety_precautions);
        pushAll(set, o.limitations);
        (o.materials || []).forEach((m) => {
          push(set, m.name);
          push(set, m.purpose);
          push(set, m.quantity_estimate);
        });
      });
    });
  }
  const r = prices && prices.research;
  if (r) {
    push(set, r.research_notes);
    (r.material_prices || []).forEach((m) => push(set, m.price_notes));
  }
  return [...set];
}
