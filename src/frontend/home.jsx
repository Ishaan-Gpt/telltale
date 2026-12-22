import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box, Stack, Inline, Heading, Text, Strong, Em, Button, LoadingButton, Select, Textfield, Label, DatePicker,
  DynamicTable, Lozenge, SectionMessage, Link, Tabs, TabList, Tab, TabPanel, Spinner, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const card = xcss({ padding: 'space.200', backgroundColor: 'elevation.surface.sunken', borderRadius: 'border.radius.200', minWidth: '150px' });
const pad = xcss({ paddingBlock: 'space.200' });
const months = (d) => (d == null ? '—' : d < 60 ? `${d} days` : `${Math.round(d / 30.4)} months`);
const pct = (x) => `${Math.round(x * 100)}%`;
const busy = (l) => l.status === 'queued' || l.status === 'syncing';

function Stat({ value, label }) {
  return (
    <Box xcss={card}>
      <Stack space="space.050">
        <Heading size="large">{String(value)}</Heading>
        <Text size="small" color="color.text.subtle">{label}</Text>
      </Stack>
    </Box>
  );
}

function table(head, rows, emptyText) {
  return (
    <DynamicTable
      head={{ cells: head.map((h, i) => ({ key: `h${i}`, content: h })) }}
      rows={rows.map((r, i) => ({ key: `r${i}`, cells: r.map((c, j) => ({ key: `c${j}`, content: c })) }))}
      emptyView={<Text>{emptyText}</Text>}
      rowsPerPage={12}
    />
  );
}

function Setup({ onSaved }) {
  const [projects, setProjects] = useState(null);
  const [pick, setPick] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => { invoke('listProjects').then(setProjects).catch((e) => setErr(e.message)); }, []);
  return (
    <SectionMessage appearance="discovery" title="Choose where safety signals land">
      <Stack space="space.150">
        <Text>Pick the Jira project that should receive signals, and Telltale will open exactly one work item for each signal it finds there, with the evidence already written in.</Text>
        {err && <Text color="color.text.danger">{err}</Text>}
        <Inline space="space.100" alignBlock="center">
          <Box xcss={xcss({ width: '280px' })}>
            <Select
              isLoading={!projects && !err}
              options={(projects || []).map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))}
              onChange={setPick}
              value={pick}
              placeholder="Jira project"
            />
          </Box>
          <LoadingButton appearance="primary" isLoading={saving} isDisabled={!pick} onClick={async () => {
            setSaving(true);
            try { await invoke('saveConfig', { projectKey: pick.value }); onSaved(); } catch (e) { setErr(e.message); } finally { setSaving(false); }
          }}>Save</LoadingButton>
        </Inline>
      </Stack>
    </SectionMessage>
  );
}

function SignalsTab({ state }) {
  const open = state.signals.filter((s) => s.status === 'open');
  const known = state.signals.filter((s) => s.status === 'covered by a recall');
  const refused = state.signals.filter((s) => s.status === 'refused');
  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="small">Lit now</Heading>
        {table(['Vehicle', 'Failure', 'Evidence', 'Lit', 'Work item'],
          open.map((s) => [s.vehicle, <Lozenge appearance="removed" isBold>{s.label}</Lozenge>, s.evidenceLine, s.lit || '—', s.issueKey ? <Link href={`/browse/${s.issueKey}`}>{s.issueKey}</Link> : <Text color="color.text.subtle">opening…</Text>]),
          state.lines.length ? 'Nothing is lit for the vehicles you watch, which is the answer you hope for.' : 'Nothing is lit yet, because no vehicles are being watched; add one on the Watchlist tab, or start with the four demo vehicles.')}
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Lit before a recall that has since been issued</Heading>
        {table(['Vehicle', 'Failure', 'Telltale lit', 'Recall', 'Head start'],
          known.map((s) => [s.vehicle, s.label, s.lit || '—', s.recall ? `${s.recall.campaign} on ${s.recall.date}` : (s.knownRecall?.campaign || '—'), s.leadDays != null ? <Lozenge appearance="success">{months(s.leadDays)}</Lozenge> : '—']),
          'No recalls have been issued yet for failures Telltale is tracking.')}
      </Stack>
      <Stack space="space.100">
        <Heading size="small">Caught by the wide net, then refused by the verifier</Heading>
        <Text color="color.text.subtle">These clusters looked unusual in the numbers, but failed a strict check, so nobody was paged for them.</Text>
        {table(['Vehicle', 'Failure', 'Why it was refused'], refused.map((s) => [s.vehicle, s.label, (s.reasons || []).join('; ')]), 'Nothing refused right now.')}
      </Stack>
    </Stack>
  );
}

function AddLine({ onAdded }) {
  const [year, setYear] = useState('');
  const [makes, setMakes] = useState(null);
  const [make, setMake] = useState(null);
  const [models, setModels] = useState(null);
  const [model, setModel] = useState(null);
  const [err, setErr] = useState(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    setMakes(null); setMake(null); setModels(null); setModel(null);
    if (/^(19|20)\d\d$/.test(year)) invoke('listMakes', { year }).then(setMakes).catch((e) => setErr(e.message));
  }, [year]);
  useEffect(() => {
    setModels(null); setModel(null);
    if (make) invoke('listModels', { year, make: make.value }).then(setModels).catch((e) => setErr(e.message));
  }, [make]);
  return (
    <Stack space="space.100">
      <Heading size="small">Watch another vehicle</Heading>
      {err && <Text color="color.text.danger">{err}</Text>}
      <Inline space="space.100" alignBlock="end" shouldWrap>
        <Stack space="space.050">
          <Label labelFor="year">Model year</Label>
          <Box xcss={xcss({ width: '110px' })}><Textfield id="year" name="year" placeholder="2019" onChange={(e) => setYear(e.target.value.trim())} /></Box>
        </Stack>
        <Stack space="space.050">
          <Label labelFor="make">Make</Label>
          <Box xcss={xcss({ width: '200px' })}><Select inputId="make" isDisabled={!makes} options={(makes || []).map((m) => ({ label: m, value: m }))} value={make} onChange={setMake} placeholder="Make" /></Box>
        </Stack>
        <Stack space="space.050">
          <Label labelFor="model">Model</Label>
          <Box xcss={xcss({ width: '220px' })}><Select inputId="model" isDisabled={!models} options={(models || []).map((m) => ({ label: m, value: m }))} value={model} onChange={setModel} placeholder="Model" /></Box>
        </Stack>
        <LoadingButton appearance="primary" isLoading={adding} isDisabled={!model} onClick={async () => {
          setAdding(true);
          try { await invoke('addLine', { year, make: make.value, model: model.value }); setModel(null); onAdded(); } catch (e) { setErr(e.message); } finally { setAdding(false); }
        }}>Watch</LoadingButton>
      </Inline>
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Text>Or replay the case everyone knows, GM's ignition switch: Telltale lit "airbag did not deploy" in February 2006, eight years before the recall.</Text>
        <LoadingButton isLoading={adding} onClick={async () => {
          setAdding(true);
          try { await invoke('addLine', { year: 2005, make: 'CHEVROLET', model: 'COBALT' }); onAdded(); } catch (e) { setErr(e.message); } finally { setAdding(false); }
        }}>Watch the 2005 Chevrolet Cobalt</LoadingButton>
      </Inline>
    </Stack>
  );
}

function WatchlistTab({ state, reload }) {
  const [adding, setAdding] = useState(false);
  return (
    <Stack space="space.300">
      {table(['Vehicle', 'Complaints', 'Recalls', 'Lit', 'Status', 'Synced', ''],
        state.lines.map((l) => [
          l.vehicle, l.complaints != null ? l.complaints.toLocaleString() : '—', l.recalls ?? '—',
          l.open ? <Lozenge appearance="removed" isBold>{l.open}</Lozenge> : String(l.open ?? '—'),
          l.status === 'error' ? <Lozenge appearance="danger">{l.error || 'error'}</Lozenge> : busy(l) ? <Inline space="space.050" alignBlock="center"><Spinner size="small" /><Text>{l.status}</Text></Inline> : <Lozenge appearance="success">{l.source === 'bundled snapshot' ? 'ready (snapshot)' : 'ready'}</Lozenge>,
          l.syncedAt ? l.syncedAt.slice(0, 16).replace('T', ' ') : '—',
          <Inline space="space.050">
            <Button spacing="compact" appearance="subtle" isDisabled={busy(l)} onClick={async () => { await invoke('refreshLine', { id: l.id }); reload(); }}>Refresh</Button>
            <Button spacing="compact" appearance="subtle" onClick={async () => { await invoke('removeLine', { id: l.id }); reload(); }}>Remove</Button>
          </Inline>,
        ]),
        'You are not watching any vehicles yet.')}
      {state.demoLines.some((d) => !state.lines.some((l) => l.id === d.id)) && (
        <SectionMessage appearance="information" title="Start with four vehicles whose stories are already public">
          <Stack space="space.100">
            <Text>{state.demoLines.map((d) => d.vehicle).join(', ')} each had a failure that drivers kept reporting long before the recall, so they show what Telltale would have told you, and when.</Text>
            <Inline><LoadingButton isLoading={adding} onClick={async () => { setAdding(true); try { await invoke('addDemoLines'); reload(); } finally { setAdding(false); } }}>Watch the four demo vehicles</LoadingButton></Inline>
          </Stack>
        </SectionMessage>
      )}
      <AddLine onAdded={reload} />
    </Stack>
  );
}

function ReplayTab({ state }) {
  const ready = state.lines.filter((l) => l.syncedAt);
  const [line, setLine] = useState(null);
  const [date, setDate] = useState('2016-04-01');
  const [res, setRes] = useState(null);
  const [err, setErr] = useState(null);
  const [running, setRunning] = useState(false);
  const [opening, setOpening] = useState(false);
  const run = async (into) => {
    setErr(null);
    into ? setOpening(true) : setRunning(true);
    try { setRes(await invoke(into ? 'replayIntoJira' : 'replay', { id: line.value, asOf: date })); } catch (e) { setErr(e.message); } finally { setRunning(false); setOpening(false); }
  };
  return (
    <Stack space="space.300">
      <Text>Pick a vehicle and a day in the past, and Telltale will judge it using only the complaints that had been filed by that day, so you can see what it would have told you then and which recall came after.</Text>
      <Inline space="space.100" alignBlock="end" shouldWrap>
        <Stack space="space.050">
          <Label labelFor="rline">Vehicle</Label>
          <Box xcss={xcss({ width: '260px' })}><Select inputId="rline" options={ready.map((l) => ({ label: l.vehicle, value: l.id }))} value={line} onChange={setLine} placeholder={ready.length ? 'Vehicle' : 'Sync a vehicle first'} /></Box>
        </Stack>
        <Stack space="space.050">
          <Label labelFor="rdate">As of</Label>
          <DatePicker id="rdate" value={date} onChange={setDate} />
        </Stack>
        <LoadingButton appearance="primary" isLoading={running} isDisabled={!line || !date} onClick={() => run(false)}>Replay</LoadingButton>
      </Inline>
      {err && <Text color="color.text.danger">{err}</Text>}
      {res && (
        <Stack space="space.200">
          <Text>On <Strong>{res.asOf}</Strong> drivers had filed <Strong>{res.complaintsSoFar.toLocaleString()}</Strong> complaints about this vehicle, and Telltale would have flagged {res.signals.length ? 'these failures:' : 'nothing new.'}</Text>
          {res.signals.length > 0 && table(['Failure', 'Evidence that day', 'Recall that followed', 'Head start'],
            res.signals.map((s) => [<Lozenge appearance="removed" isBold>{s.label}</Lozenge>, s.evidenceLine, s.cameTrue ? `${s.cameTrue.campaign} on ${s.cameTrue.date}` : <Em>none yet</Em>, s.cameTrue ? <Lozenge appearance="success">{months(s.cameTrue.leadDays)}</Lozenge> : '—']), '')}
          {res.known.length > 0 && <Text color="color.text.subtle">Already covered by an earlier recall that day: {res.known.map((s) => `${s.label} (${s.knownRecall?.campaign})`).join(', ')}.</Text>}
          {res.refused.length > 0 && <Text color="color.text.subtle">Refused by the verifier that day: {res.refused.map((s) => `${s.label}, because ${s.reasons[0]}`).join('; ')}.</Text>}
          {res.upcoming.length > 0 && table(['Recalls still to come', 'Date', 'Component'], res.upcoming.map((r) => [r.campaign, r.date, r.component]), '')}
          {res.signals.length > 0 && (
            <Inline space="space.100" alignBlock="center">
              <LoadingButton isLoading={opening} onClick={() => run(true)} isDisabled={!state.config.projectKey}>Open these as replay work items</LoadingButton>
              {res.issues && <Text>{res.issues.map((i) => i.issueKey).filter(Boolean).join(', ')} {res.issues.some((i) => i.created) ? 'created' : 'already existed, so nothing was doubled'}</Text>}
            </Inline>
          )}
        </Stack>
      )}
    </Stack>
  );
}

function ProofTab({ state }) {
  const b = state.benchmark.heldOut;
  const [test, setTest] = useState(null);
  const [running, setRunning] = useState(false);
  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="small">How Telltale did on vehicles it was never tuned on</Heading>
        <Text>We replayed {b.data.lines} vehicle model years month by month, using {b.data.complaints.toLocaleString()} public complaints and {b.data.recalls} recalls up to {b.data.through}, and scored every alarm against the recalls that followed, next to a simple counter that alarms at the third complaint about the same part.</Text>
        {table(['', 'Telltale', 'Simple counter'], [
          ['Alarms raised', String(b.telltale.fired), String(b.naive.fired)],
          ['False alarms (no matching recall within 3 years)', String(b.telltale.falseN), String(b.naive.falseN)],
          ['Alarms that came true', `${b.telltale.trueN} (${pct(b.telltale.precision)})`, `${b.naive.trueN} (${pct(b.naive.precision)})`],
          ['First recalls of a failure that it lit before', `${b.coverage.telltaleLitFirst} of ${b.coverage.detectableRecalls}`, `${b.coverage.naiveLitFirst} of ${b.coverage.detectableRecalls}`],
          ['Median head start on those recalls', months(b.coverage.telltaleLeadMedianDays), months(b.coverage.naiveLeadMedianDays)],
        ], '')}
        <Text><Strong>The counter raises {b.falseAlarmRatio.toFixed(1)}× as many false alarms,</Strong> which is why nobody trusts a raw complaint count, while Telltale still lights {b.coverage.telltaleLitFirst} first recalls early with a median head start of {months(b.coverage.telltaleLeadMedianDays)}.</Text>
      </Stack>
      <Stack space="space.100">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="small">Live check of every stage</Heading>
          <LoadingButton isLoading={running} onClick={async () => { setRunning(true); try { setTest(await invoke('selfTest')); } finally { setRunning(false); } }}>Check every stage</LoadingButton>
        </Inline>
        {test && <Text><Strong>{test.passed} of {test.total}</Strong> stages passed at {test.at.slice(11, 19)} UTC.</Text>}
        {test && table(['Stage', 'Carried by', 'Result', 'Time'], test.stages.map((s) => [s.stage, s.component, <Inline space="space.075" alignBlock="center"><Lozenge appearance={s.ok ? 'success' : 'danger'}>{s.ok ? 'pass' : 'fail'}</Lozenge><Text>{s.detail}</Text></Inline>, `${s.ms} ms`]), '')}
      </Stack>
    </Stack>
  );
}

function ProofStrip({ b }) {
  return (
    <SectionMessage appearance="success" title={`Tested on ${b.data.complaints.toLocaleString()} real complaints and ${b.data.recalls} recalls it was never tuned on`}>
      <Text>Across {b.data.lines} vehicle model years, Telltale lit {b.coverage.telltaleLitFirst} recalls before they were issued, a median of {months(b.coverage.telltaleLeadMedianDays)} early, with {b.falseAlarmRatio.toFixed(0)}× fewer false alarms than counting complaints. The full scorecard and a live check of every stage are on the Proof tab.</Text>
    </SectionMessage>
  );
}

function App() {
  const [state, setState] = useState(null);
  const [err, setErr] = useState(null);
  const reload = useCallback(() => invoke('getState').then(setState).catch((e) => setErr(e.message)), []);
  useEffect(() => { reload(); }, []);
  useEffect(() => {
    if (!state?.lines.some(busy)) return undefined;
    const t = setTimeout(reload, 4000);
    return () => clearTimeout(t);
  }, [state]);
  if (err) return <SectionMessage appearance="error" title="Telltale could not load">{err}</SectionMessage>;
  if (!state) return <Spinner size="large" />;
  const open = state.signals.filter((s) => s.status === 'open').length;
  const known = state.signals.filter((s) => s.status === 'covered by a recall').length;
  const refused = state.signals.filter((s) => s.status === 'refused').length;
  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="xlarge">Telltale</Heading>
        <Text>Telltale reads the complaints drivers file with NHTSA about the vehicles you watch, and when one failure keeps coming back it opens a Jira work item with the drivers' own words, often many months before any recall.</Text>
      </Stack>
      {state.benchmark?.heldOut && <ProofStrip b={state.benchmark.heldOut} />}
      {!state.config.projectKey && <Setup onSaved={reload} />}
      <Inline space="space.150" shouldWrap>
        <Stat value={state.lines.length} label="vehicles watched" />
        <Stat value={open} label="signals lit now" />
        <Stat value={known} label="lit before a recall" />
        <Stat value={refused} label="refused by the verifier" />
      </Inline>
      <Tabs id="telltale-tabs">
        <TabList>
          <Tab>Signals</Tab>
          <Tab>Watchlist</Tab>
          <Tab>Replay</Tab>
          <Tab>Proof</Tab>
        </TabList>
        <TabPanel><Box xcss={pad}><SignalsTab state={state} /></Box></TabPanel>
        <TabPanel><Box xcss={pad}><WatchlistTab state={state} reload={reload} /></Box></TabPanel>
        <TabPanel><Box xcss={pad}><ReplayTab state={state} /></Box></TabPanel>
        <TabPanel><Box xcss={pad}><ProofTab state={state} /></Box></TabPanel>
      </Tabs>
      <Text size="small" color="color.text.subtlest">Data: NHTSA complaints and recalls (api.nhtsa.gov, public domain). Telltale flags patterns for a person to judge, and it never decides that a defect exists.</Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
