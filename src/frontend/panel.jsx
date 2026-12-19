import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Stack, Inline, Heading, Text, Strong, Em, LoadingButton, Lozenge, SectionMessage, LineChart, Spinner, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const quoteBox = xcss({ paddingInlineStart: 'space.150', borderInlineStartWidth: 'border.width.outline', borderInlineStartStyle: 'solid', borderInlineStartColor: 'color.border' });
const months = (d) => (d == null ? '—' : d < 60 ? `${d} days` : `${Math.round(d / 30.4)} months`);

function App() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [marking, setMarking] = useState(false);
  useEffect(() => { invoke('getSignalForIssue').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <SectionMessage appearance="error" title="Telltale could not load this signal">{err}</SectionMessage>;
  if (!d) return <Spinner />;
  if (!d.signal) return <Text color="color.text.subtle">Telltale did not open this work item, so there is no signal evidence to show here.</Text>;

  const s = d.signal;
  const f = d.firstLit;
  // From two years before it lit to today, one point per month, so the climb is visible.
  const startIdx = Math.max(0, d.monthly.findIndex((m) => f && m.month === f.at.slice(0, 7)) - 24);
  const series = d.monthly.slice(startIdx).map((m) => ({ month: m.month, reports: m.count, series: 'reports a month' }));
  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Lozenge appearance={s.stage === 'signal' ? 'removed' : s.stage === 'known' ? 'success' : 'default'} isBold>{s.stage === 'signal' ? 'lit' : s.stage === 'known' ? 'recall issued' : s.stage}</Lozenge>
        <Heading size="small">{d.vehicle} · {s.label}</Heading>
        {d.replay && <Lozenge appearance="information">replay</Lozenge>}
      </Inline>
      <Text>{s.evidenceLine}</Text>
      {f && (
        <Text>
          Telltale first lit this on <Strong>{f.at}</Strong>
          {f.recall ? <>, and NHTSA recall <Strong>{f.recall.campaign}</Strong> followed on {f.recall.date}, a head start of <Strong>{months(f.leadDays)}</Strong>.</> : <>, and no recall has been issued for it yet.</>}
        </Text>
      )}
      {series.length > 2 && <LineChart data={series} xAccessor="month" yAccessor="reports" colorAccessor="series" height={220} title="Reports of this failure, month by month" />}
      <Stack space="space.100">
        <Heading size="xsmall">In the drivers' own words</Heading>
        {(s.quotes || []).slice(0, 4).map((q) => (
          <Box xcss={quoteBox} key={q.odi}>
            <Stack space="space.050">
              <Text><Em>"{q.quote}"</Em></Text>
              <Text size="small" color="color.text.subtlest">NHTSA complaint {q.odi}, filed {q.filed}{q.fire ? ' · fire' : ''}{q.crash ? ' · crash' : ''}{q.injuries ? ` · ${q.injuries} injured` : ''}{q.deaths ? ` · ${q.deaths} dead` : ''}</Text>
            </Stack>
          </Box>
        ))}
      </Stack>
      <Stack space="space.100">
        <Heading size="xsmall">Part 573 clock</Heading>
        {d.clock ? (
          <SectionMessage appearance="warning" title={`Part 573 report due by ${d.clock.dueAt.slice(0, 10)}`}>
            <Text>A defect was determined on {d.clock.determinedAt.slice(0, 10)}, and 49 CFR 573.6 allows 5 business days from that day to file the report with NHTSA.</Text>
          </SectionMessage>
        ) : (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <LoadingButton appearance="warning" isLoading={marking} onClick={async () => {
              setMarking(true);
              try { const clock = await invoke('determineDefect', { issueKey: d.issueKey }); setD({ ...d, clock }); } finally { setMarking(false); }
            }}>Defect determined</LoadingButton>
            <Text size="small" color="color.text.subtle">Press this only when your team has decided it is a safety defect, which starts the 5-business-day clock.</Text>
          </Inline>
        )}
      </Stack>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
