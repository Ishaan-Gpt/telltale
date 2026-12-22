# Telltale — Devpost story

## 1. Implementation

Telltale turns public vehicle safety complaints into evidence that a team can investigate in Jira. Its purpose is to surface a developing pattern, show the complaints behind it, and help a reviewer decide what deserves attention.

The application runs on Atlassian Forge. A `globalPage` provides the broader investigation workspace, while an `issuePanel` brings supporting evidence into an individual issue. A `scheduledTrigger` initiates recurring work, a queue handles background processing, and Forge KVS stores application state. The declared external egress is limited to `api.nhtsa.gov`, keeping the public data dependency narrow and explicit.

The same investigation capabilities are available through Rovo, with **six actions**, and MCP, with **five tools**. These interfaces connect the evidence workflow to assistant interactions without making generated prose the source of truth. A useful answer must remain connected to the underlying complaint records and the checks applied to them.

The statistical foundation is an Evans-style proportional reporting ratio, or PRR, screen with a chi-square (`chi²`) check. This identifies disproportionate reporting worth examining; it does not establish that a defect exists. A verifier checks supporting quotations against source text. Verbatim quotes provide the evidence trail, and refused outputs remain visible rather than being silently presented as successful answers.

Reliability receives its own evaluation. Across **four tested crash points**, the recovery checks recorded **0 lost and 0 doubled** work items. That is a bounded result for the exercised failure scenarios, not a claim of universal exactly-once processing. The project also includes **315 tests**. Together, these checks support the implementation story while leaving room for production validation under larger workloads, additional failure modes, and changing upstream behavior.

## 2. Design

Telltale’s central design decision is to make a signal inspectable. A warning is useful only if someone can understand what triggered it, examine the evidence, and decide whether further investigation is justified.

The Forge surfaces support two levels of attention. The `globalPage` gives the application a home for reviewing patterns across the available data. The `issuePanel` places the investigation alongside the Jira work it informs. This connects discovery with an existing review workflow, where people can assign responsibility, discuss evidence, and record a decision.

The evidence model separates three things that are easy to blur: what a complainant reported, what the statistical screen detected, and what an assistant says about those findings. A verbatim quotation supports a statement about the source record. PRR and `chi²` support a statement about reporting patterns. Neither, on its own, proves a mechanical failure or establishes causation.

The verifier reinforces that separation. When an output cannot satisfy the evidence requirements, refusal is a visible outcome. Showing a refusal lets a reviewer see where the system’s support ends. It also makes the demonstration more informative: the audience can inspect both a supported result and a boundary the system enforces.

Time is another essential part of the design. Recall comparisons use a **Part 573 reporting clock**, giving the evaluation an explicit reference point. That clock must not be confused with the date a manufacturer first suspected a problem, the date a regulator began investigating, or the date an owner received a notice.

The resulting experience supports a human decision: inspect the pattern, read the source material, and determine the next step. It does not turn a statistical threshold into an automatic safety judgment.

## 3. Impact

The motivating example is concrete: the **Sonata signal lit on 31 March 2016**, with recall **17V226 appearing 365 days later** on the evaluation’s recall clock. That retrospective interval illustrates the opportunity Telltale explores: whether public complaints can provide a useful investigation lead before a formal recall report.

The case everyone knows makes the stakes plain. GM's Cobalt ignition switch could turn the engine off while driving, and the airbags then did not fire; GM's compensation fund counted **124 deaths**, and recall **14V047** came on **10 February 2014**. Replaying Telltale, unchanged, over the real NHTSA complaints, it lit **"Airbag did not deploy" on the 2005 Cobalt on 28 February 2006, 2,903 days (about 8 years) before that recall**, quoting drivers verbatim ("UPON IMPACT, THE AIRBAGS DID NOT DEPLOY…", complaint 10134639). It flags the symptom, not the cause; an engineer still finds the switch. What changes is that the warning reaches someone's desk in 2006.

A single example is not enough to establish performance. The held-out evaluation covers **102 vehicle lines, 81,844 complaints, and 703 recalls**. Across that evaluation, reported precision was **22%, compared with 7% for the baseline**. The reported results also include **10× fewer false alarms**, a **median lead of 10 months**, and **47% of first recalls flagged early**.

These measures describe different aspects of usefulness. Precision concerns how often a flag corresponds to the evaluation’s target outcome. False-alarm volume concerns the review burden. Lead time concerns how much earlier a matched signal appears. First-recall coverage concerns whether the method can surface a problem before that vehicle line has an established recall history.

They should be read together. A system that flags everything might find problems early while overwhelming reviewers. A system that almost never flags anything might appear quiet while missing useful opportunities. Telltale’s evaluation addresses both investigation burden and early detection.

The limits are substantial. **22% precision still leaves most flags without a matching recall under the evaluation definition.** A complaint without a later matched recall is not necessarily meaningless, and a later recall does not prove every earlier complaint described the same defect. Matching choices and the observation period affect those classifications.

These are retrospective results, not evidence that Telltale prevented injuries, changed a manufacturer’s decision, or would reproduce the same performance in live deployment. The supported impact claim is narrower: the held-out results show promise for prioritizing human review.

## 4. Innovation

Telltale’s innovation is the combination of statistical screening, verifiable evidence, and a practical investigation workflow. The project does not depend on claiming that PRR or chi-square testing is new. Its contribution is bringing those established ideas into an application where a reviewer can examine a signal and act on it with appropriate context.

The Evans-style screen gives the workflow a defined analytical starting point. An assistant can help people navigate the resulting evidence, but fluent language does not substitute for that screen. The verifier adds a separate constraint: supporting quotations must be grounded in the source material.

That separation matters because statistical and language errors are different. A reporting pattern can be real but misleading. A summary can sound plausible while overstating what a complaint says. Checking one does not eliminate the other. Telltale treats the statistical finding and the textual support as distinct parts of an investigation.

Rovo’s **six actions** and MCP’s **five tools** extend access to this workflow through assistant interfaces. The Forge `globalPage` and `issuePanel` give it a persistent place in Jira. The value lies in connecting these interfaces to the same evidence discipline, so that convenience does not weaken traceability.

There are also clear boundaries to the approach. Complaint data is not a complete record of vehicle failures. Reporting behavior can vary with publicity, consumer awareness, vehicle population, and other factors. PRR measures disproportionate reporting within the available records; it is not a direct estimate of failure probability or individual driver risk.

Likewise, a verified quote is only verified as a quote. It does not independently establish the accuracy of the complainant’s account. Telltale’s distinctive feature is making these different layers visible enough for a reviewer to assess, rather than compressing them into a single authoritative-sounding answer.

## 5. Presentation

The presentation centers on a question an audience can follow: **what evidence was available before the formal recall, and what could a reviewer reasonably conclude from it?**

The Sonata example supplies the timeline. The signal lights on **31 March 2016**. Recall **17V226** follows **365 days later** on the Part 573 clock. Presenting both points makes the lead-time claim understandable while preserving the distinction between a retrospective signal and a confirmed defect.

The evidence should carry the demonstration. Show the statistical result, the underlying complaint records, and the verbatim quotations used to support the explanation. Show a refused output as well. A visible refusal demonstrates the verifier’s boundary and gives the audience a concrete way to assess what the system will—and will not—support.

The workflow then connects that evidence to the Forge application: the broader view in the `globalPage`, the investigation context in the `issuePanel`, and access through Rovo and MCP. These surfaces explain how the project fits into team activity beyond a standalone analysis.

The evaluation provides the broader context: **102 held-out vehicle lines; 81,844 complaints; 703 recalls; 22% precision versus 7%; 10× fewer false alarms; 10-month median lead; and 47% of first recalls flagged early.** These results belong beside their definitions and limitations. The Sonata example illustrates the method; the held-out evaluation supports the performance claim.

Finally, the engineering evidence is concrete and bounded: **315 tests**, plus **0 lost and 0 doubled work items across four tested crash points**. The presentation should leave reviewers with an accurate understanding of a working investigation aid, promising retrospective results, and the prospective validation still needed before making stronger operational or safety claims.
