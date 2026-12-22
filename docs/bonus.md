# docs/bonus.md

> Verification gate: Repository access failed, so live availability, evidence quotes, benchmark results, and installation steps remain unverified. Replace bracketed fields with actual output before submission. Claim only surfaces demonstrated working in the installed build.

## Best Rovo Agent

Telltale’s submission should demonstrate one complete investigation: identify the Sonata lamp appearing a year early, inspect its history, and connect the answer to evidence in a Jira work item.

Show the user’s question, the action invoked, the returned evidence, and the resulting answer. Keep source text distinct from the agent’s interpretation.

### Actions

Include each action in the submission only after demonstrating it live:

| Action | Demonstration |
|---|---|
| `list-signals` | Find the Sonata lamp signal in the returned results. |
| `get-signal-timeline` | Inspect the signal’s dated evidence. |
| `replay-as-of` | Show the historical view at the selected cutoff. |
| `add-vehicle-line` | Demonstrate adding a vehicle line and show the resulting state. |
| `get-benchmark` | Display the measured result, unit, and workload. |
| `check-every-stage` | Show the stage checks and their reported outcomes. |

### Evidence-carrying answers

For the recorded answer, show the actual returned JSON alongside the Rovo response. Preserve the JSON unchanged, including its real field names.

The evidence shown must let a reviewer identify:

- The claim being supported.
- The source and its relevant date.
- A verbatim quotation from that source.
- The source link or identifier.
- Any cutoff used for the historical answer.

**Live JSON evidence**

```json
[LIVE_JSON_RESPONSE_WITH_VERBATIM_SOURCE_QUOTES]
```

**Matching source quotation**

> [EXACT_SOURCE_TEXT_MATCHING_THE_JSON_QUOTE]

Source: [Jira work item or original source]([LIVE_SOURCE_URL])

Do not turn a paraphrase into a quotation. Do not describe an agent-generated explanation as source evidence. If the live response lacks supporting evidence, narrow the claim.

## Best MCP

Demonstrate an MCP client performing the same evidence-backed investigation. Show live tool discovery, one actual invocation, and its returned JSON.

### MCP tools

The demonstrated MCP tool set should contain:

- `list-signals`
- `get-signal-timeline`
- `replay-as-of`
- `get-benchmark`
- `check-every-stage`

`add-vehicle-line` belongs in the Rovo action list above; do not list it as an MCP tool.

### Evidence to capture

1. The connected client’s tool list.
2. A `get-signal-timeline` call for the Sonata lamp signal.
3. Its unmodified JSON response, with verbatim evidence quotes visible.
4. A `replay-as-of` call with the cutoff visible.
5. The measured output from `get-benchmark`.
6. The actual output from `check-every-stage`.

Only claim capabilities visible in these working surfaces. A tool declaration alone does not establish successful execution.

### Reliability and performance claims

Use the crash-test claim **“0 lost, 0 doubled”** only when the recorded run visibly reports both counts after recovery. Describe the tested run, rather than promising universal delivery guarantees.

Report the benchmark as **[NUMBER] [UNIT] for [WORKLOAD]**, using the value returned by the demonstrated build. Do not substitute an estimate or imply a comparison that was not measured.

