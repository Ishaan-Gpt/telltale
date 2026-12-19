// Normalise NHTSA public API records into the shapes the detector uses.
import { tagModes, recallModes } from './modes.js';

/** Complaints come as MM/DD/YYYY. */
export function parseUsDate(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || '').trim());
  if (!m) return null;
  const d = Date.UTC(+m[3], +m[1] - 1, +m[2]);
  return Number.isFinite(d) ? d : null;
}

/** Recall ReportReceivedDate comes as DD/MM/YYYY (e.g. 20V701 = "13/11/2020"). */
export function parseRecallDate(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || '').trim());
  if (!m) return null;
  const d = Date.UTC(+m[3], +m[2] - 1, +m[1]);
  return Number.isFinite(d) ? d : null;
}

export const DAY = 86400000;
export const iso = (t) => (t == null ? null : new Date(t).toISOString().slice(0, 10));

export function lineId(make, model, year) {
  return `${String(make).toUpperCase()}|${String(model).toUpperCase()}|${year}`;
}

/**
 * @returns {{odi:number, line:string, filed:number, incident:number|null, components:string[], crash:boolean,
 *   fire:boolean, injuries:number, deaths:number, vin:string, summary:string, modes:{mode:string,quote:string}[]}}
 */
export function normalizeComplaint(raw, line) {
  const p = (raw.products || []).find((x) => x.type === 'Vehicle') || {};
  return {
    odi: raw.odiNumber,
    line: line || lineId(p.productMake, p.productModel, p.productYear),
    filed: parseUsDate(raw.dateComplaintFiled),
    incident: parseUsDate(raw.dateOfIncident),
    components: String(raw.components || '').split(',').map((c) => c.trim()).filter(Boolean),
    crash: !!raw.crash,
    fire: !!raw.fire,
    injuries: +raw.numberOfInjuries || 0,
    deaths: +raw.numberOfDeaths || 0,
    vin: raw.vin || '',
    summary: raw.summary || '',
    modes: tagModes(raw.summary || ''),
  };
}

export function normalizeRecall(raw, line) {
  return {
    campaign: raw.NHTSACampaignNumber,
    line: line || lineId(raw.Make, raw.Model, raw.ModelYear),
    date: parseRecallDate(raw.ReportReceivedDate),
    component: raw.Component || '',
    top: String(raw.Component || '').split(':')[0].trim(),
    text: `${raw.Component || ''} ${raw.Summary || ''} ${raw.Consequence || ''}`.toLowerCase(),
    summary: raw.Summary || '',
    consequence: raw.Consequence || '',
    manufacturer: raw.Manufacturer || '',
    parkIt: !!raw.parkIt,
    modes: recallModes({ component: raw.Component, consequence: raw.Consequence, summary: raw.Summary }),
  };
}
