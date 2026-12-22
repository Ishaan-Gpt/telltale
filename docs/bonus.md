# Bonus prize write-ups

## Best Rovo Agent

The Telltale Rovo agent answers from stored evidence, never from memory. Its prompt requires
calling an action before answering, quoting drivers word for word with their NHTSA complaint
number, giving numbers exactly as returned, and never claiming a defect exists.

Six actions: `list-signals`, `get-signal-timeline`, `replay-as-of`, `add-vehicle-line`,
`get-benchmark`, `check-every-stage`. Try: "Which safety signals are lit right now?",
"What would Telltale have flagged for the 2013 Hyundai Sonata on 1 April 2016?",
"How often is Telltale right?" Every answer carries its evidence line, verbatim quotes,
first-lit date and the recall that followed, so a human can check it in seconds.

## Best app with Atlassian MCP

Five of the six actions are exposed as MCP tools through the `rovo:mcp` module:
`list-signals`, `get-signal-timeline`, `replay-as-of`, `get-benchmark`, `check-every-stage`.
Outside AI clients ask the same questions and get the same evidence-carrying JSON: signal,
stage, PRR/chi-squared, verbatim quotes with ODI numbers, reasons for refused clusters, and
the held-out benchmark. The write action `add-vehicle-line` stays in Rovo only, so external
clients get a read-only, auditable surface.
