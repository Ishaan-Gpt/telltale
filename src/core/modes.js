// Failure modes: what drivers say went wrong, in their own words.
// Each mode is a set of phrase patterns; a match yields the verbatim sentence it came from, so every claim the
// app makes about a complaint can be checked against the complaint itself.

/** @typedef {{ key: string, label: string, safety: boolean, patterns: RegExp[], recallText: RegExp }} Mode */

/** @type {Mode[]} */
export const MODES = [
  {
    key: 'fire', label: 'Fire, smoke or melting', safety: true,
    patterns: [/caught (on )?fire/, /\bon fire\b/, /burst into flames?/, /\bflames?\b/, /(?<!mis)(?<!cease)\bfire\b(?! (department|truck|fighter|station|alarm|extinguisher|marshal))/, /\bsmok(e|ing)\b(?! (detector|alarm))/, /burning (smell|odor|plastic)/, /smell(ed)? (of )?burning/, /\bmelt(ed|ing)\b/, /\bscorch/],
    recallText: /fire|burn|smoke|melt|thermal/,
  },
  {
    key: 'stall', label: 'Stall or loss of power while driving', safety: true,
    patterns: [/\bstall(ed|s|ing)?\b/, /shut (off|down) (while|when|on|in)/, /(engine|vehicle|car) (shut|turned) off/, /lost (all )?(motive )?(power|propulsion)/, /loss of (motive )?(power|propulsion)/, /engine (died|quit|cut out)/, /died while driving/, /reduced (engine |propulsion )?power/, /limp mode/],
    recallText: /stall|loss of (drive |motive )?power|lose (drive |motive )?power|propulsion|shut ?off|limp/,
  },
  {
    key: 'brakes', label: 'Brakes failed or weakened', safety: true,
    patterns: [/brakes? (failed|failure|went out|did not work|didn'?t work|stopped working|gave out)/, /no brakes/, /pedal (went |sank |dropped )?(to|into) the floor/, /(unable|could not|couldn'?t) (to )?stop/, /loss of (power )?brak/, /brake (assist|booster) (failed|failure)/, /increased stopping distance/],
    recallText: /brak|stopping distance/,
  },
  {
    key: 'steering', label: 'Steering lost or locked', safety: true,
    patterns: [/steering (wheel )?(locked|lock(ed|s)? up|failed|failure|went out|gave out)/, /lost (power )?steering/, /loss of (power )?steering/, /power steering (failed|failure|assist (failed|loss|lost))/, /(hard|difficult|unable) to steer/, /steering became (hard|difficult|stiff|heavy)/],
    recallText: /steer/,
  },
  {
    key: 'airbag', label: 'Airbag did not deploy, or deployed by itself', safety: true,
    patterns: [/air ?bags? (did not|didn'?t|failed to|never|would not) deploy/, /air ?bags? deployed (without|for no|while driving|on (its|their) own)/, /inadvertent(ly)? deploy/, /air ?bag inflator/, /shrapnel/, /metal fragments/],
    recallText: /air ?bag|inflator|deploy/,
  },
  {
    key: 'acceleration', label: 'Unintended acceleration', safety: true,
    patterns: [/unintend(ed|ed)?(ly)? accelerat/, /sudden(ly)? accelerat/, /accelerated (on its own|by itself)/, /surged (forward|ahead)/, /lunged (forward|ahead)/, /unexpected(ly)? accelerat/, /throttle stuck/],
    recallText: /accelerat|throttle/,
  },
  {
    key: 'rollaway', label: 'Rolled away or slipped out of park', safety: true,
    patterns: [/rolled? away/, /roll(ed)? (back|forward|down)[^.]{0,40}\bpark\b/, /slipped out of (park|gear)/, /shift(ed|s)? (itself )?(in)?to neutral/, /moved while in park/, /lost (drive|all gears)/],
    recallText: /roll ?away|rollaway|park|neutral|unintended (vehicle )?movement/,
  },
  {
    key: 'wheel', label: 'Wheel, axle or suspension separated', safety: true,
    patterns: [/wheel (came|fell|flew) off/, /tire (separated|delaminated)/, /tread separat/, /(control arm|ball joint|axle|tie rod|coil spring|strut)[^.]{0,30}(broke|snapped|failed|separated|cracked|fractured)/, /(broke|snapped|failed|separated|fractured)[^.]{0,20}(control arm|ball joint|axle|tie rod|coil spring)/],
    recallText: /wheel|axle|control arm|ball joint|tie rod|suspension|spring|tire|tread/,
  },
  {
    key: 'fuel_leak', label: 'Fuel leak or fuel smell', safety: true,
    patterns: [/fuel leak/, /gas(oline)? leak/, /leaking (fuel|gas)/, /(smell|odor) of (gas|fuel)/, /(gas|fuel|gasoline) (smell|odor)/],
    recallText: /fuel leak|fuel (may )?leak|leak(ing)? fuel/,
  },
  {
    key: 'engine_failure', label: 'Engine seized or failed', safety: true,
    patterns: [/engine (seized|failure|failed|blew|blown|knock(ing)?)/, /rod (bearing|knock)/, /threw a rod/, /catastrophic engine/, /connecting rod/, /engine (block|bearing) (damage|failure)/],
    recallText: /engine (failure|seizure|seize|damage)|connecting rod|bearing|engine (may )?stall/,
  },
  {
    key: 'hv_battery', label: 'High-voltage battery fault', safety: true,
    patterns: [/high[ -]voltage battery/, /traction battery/, /\bhv battery/, /battery (pack )?(fire|overheat(ed|ing)?|failure|failed|thermal)/, /propulsion (power )?(reduced|warning)/, /(battery|charging) (smoke|smell)/],
    recallText: /high[ -]voltage|battery|cell|thermal/,
  },
  {
    key: 'phantom_brake', label: 'Braked on its own (phantom braking)', safety: true,
    patterns: [/phantom brak/, /(braked|braking|stopped) (suddenly |abruptly |hard )?(on its own|by itself|for no (apparent )?reason)/, /automatic emergency brak[^.]{0,40}(no|nothing|without)/, /false (forward )?collision/],
    recallText: /automatic emergency brak|unexpected(ly)? brak|unintended brak|forward collision/,
  },
  {
    key: 'lights_out', label: 'Headlights or lights went out', safety: true,
    patterns: [/head ?lights? (went out|failed|stopped working|turned off|flicker)/, /lost (all )?(head)?lights/, /no head ?lights/, /tail ?lights? (went out|failed|stopped working)/],
    recallText: /light|lamp|visib/,
  },
  {
    key: 'seatbelt', label: 'Seat belt did not hold', safety: true,
    patterns: [/seat ?belts? (failed|did not|didn'?t|would not|won'?t) (lock|latch|hold|retract|restrain)/, /belt (unlatched|came unbuckled|released)/],
    recallText: /seat ?belt|restraint|pretensioner/,
  },
  {
    key: 'door', label: 'Door opened or would not latch', safety: true,
    patterns: [/door (opened|flew open|came open) (while|when)/, /door (will not|won'?t|would not|did not|didn'?t) (latch|close|stay closed)/],
    recallText: /door|latch/,
  },
  {
    key: 'camera', label: 'Rear camera image missing', safety: true,
    patterns: [/(rear ?view|backup|back-up|reverse) camera[^.]{0,40}(blank|black|not work|stopped|failed|no image|no picture|froze|frozen|blue screen)/, /(blank|black|frozen|no) (screen|image|picture)[^.]{0,40}(rear ?view|backup|reverse) camera/],
    recallText: /camera|rear ?view|rear visib/,
  },
  {
    key: 'transmission', label: 'Transmission slipping, jerking or failing', safety: false,
    patterns: [/transmission (failed|failure|slipping|slipped|jerk)/, /harsh(ly)? shift/, /\bjerk(ed|s|ing)?\b/, /\bhesitat(e|es|ed|ion|ing)\b/, /shudder/],
    recallText: /transmission|shift|gear/,
  },
  {
    key: 'electrical', label: 'Electrical or display fault', safety: false,
    patterns: [/(instrument|dash) ?(panel|cluster|board) (went |goes )?(blank|black|dark|dead)/, /(screen|display) (went |goes )?(blank|black|dead)/, /electrical (problem|issue|failure|short)/, /battery (dead|drain)/],
    recallText: /electrical|display|instrument|wiring|short/,
  },
];

export const MODE_BY_KEY = Object.fromEntries(MODES.map((m) => [m.key, m]));

// Which failure modes a recall is about, from NHTSA's own component taxonomy (first match per prefix wins),
// plus fire whenever the recall's consequence names a fire. Used to say whether a signal "came true".
const RECALL_COMPONENT_MODES = [
  [/^ELECTRICAL SYSTEM:PROPULSION SYSTEM|^HYBRID PROPULSION|TRACTION BATTERY|HIGH VOLTAGE/, ['hv_battery', 'fire', 'stall']],
  [/^AIR BAGS/, ['airbag']],
  [/^SEAT BELTS/, ['seatbelt']],
  [/^PARKING BRAKE/, ['rollaway', 'brakes']],
  [/^SERVICE BRAKES/, ['brakes']],
  [/^STEERING/, ['steering']],
  [/^FUEL SYSTEM/, ['fuel_leak', 'fire', 'stall']],
  [/^ENGINE/, ['engine_failure', 'stall', 'fire']],
  [/^POWER TRAIN/, ['rollaway', 'transmission', 'stall', 'wheel']],
  [/^EXTERIOR LIGHTING/, ['lights_out']],
  [/^BACK OVER PREVENTION|REARVIEW|REAR VISIBILITY/, ['camera']],
  [/^LATCHES\/LOCKS\/LINKAGES:DOORS|^LATCHES/, ['door']],
  [/^SUSPENSION|^WHEELS|^TIRES/, ['wheel']],
  [/^FORWARD COLLISION AVOIDANCE|AUTOMATIC EMERGENCY BRAKING/, ['phantom_brake']],
  [/^VEHICLE SPEED CONTROL|ACCELERATOR/, ['acceleration']],
  [/^ELECTRICAL SYSTEM/, ['electrical', 'fire', 'stall', 'lights_out']],
];

// Hazards named in a recall's Consequence field (NHTSA's one-line statement of the safety risk).
const CONSEQUENCE_MODES = [
  [/\bfire\b/, 'fire'],
  [/stall|loss of (drive |motive )?power|lose (drive |motive )?power|loss of propulsion/, 'stall'],
  [/loss of steering|steering (control|assist)|steer/, 'steering'],
  [/stopping distance|brak(e|ing) (performance|function|assist)|loss of brak|reduced brak/, 'brakes'],
  [/roll ?away|unintended (vehicle )?movement|vehicle (may )?roll/, 'rollaway'],
  [/wheel (separation|detach|may separate)|tire (separation|failure)/, 'wheel'],
  [/air ?bag/, 'airbag'],
  [/rear ?view|camera|rear visib/, 'camera'],
  [/unintended accelerat|unexpected accelerat/, 'acceleration'],
  [/fuel leak/, 'fuel_leak'],
  [/door (may )?open/, 'door'],
];

/**
 * The failures a recall is about: the main failure of its component (NHTSA taxonomy) plus every hazard its
 * Consequence names. Deliberately narrow, so a signal only "comes true" when the recall is about that failure.
 * @param {{component:string, consequence?:string, summary?:string}} recall
 */
export function recallModes(recall) {
  const comp = String(recall.component || '').toUpperCase();
  const set = new Set();
  for (const [re, modes] of RECALL_COMPONENT_MODES) {
    if (re.test(comp)) { set.add(modes[0]); break; }
  }
  const cons = String(recall.consequence || '').toLowerCase();
  for (const [re, m] of CONSEQUENCE_MODES) if (re.test(cons)) set.add(m);
  return [...set];
}

/** Split a narrative into sentences (NHTSA narratives are often upper case and loosely punctuated). */
export function sentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+|\s*\*TR\s*|\s*\*\w{2}\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Tag a complaint narrative with failure modes.
 * Returns [{ mode, quote }] where quote is the verbatim sentence (original case) that matched.
 */
export function tagModes(summary) {
  const out = [];
  const sents = sentences(summary);
  for (const m of MODES) {
    for (const s of sents) {
      const low = s.toLowerCase();
      if (m.patterns.some((p) => p.test(low))) {
        out.push({ mode: m.key, quote: s.length > 280 ? s.slice(0, 277) + '...' : s });
        break;
      }
    }
  }
  return out;
}

/** A quote is valid evidence only if it appears verbatim in the complaint it is attributed to. */
export function quoteIsVerbatim(quote, summary) {
  const q = String(quote).replace(/\.\.\.$/, '').replace(/\s+/g, ' ').trim();
  const s = String(summary).replace(/\s+/g, ' ');
  return q.length > 0 && s.includes(q);
}
