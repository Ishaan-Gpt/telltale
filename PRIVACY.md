# Telltale privacy policy

Last updated: 22 December 2026

Telltale is a Forge app for Jira. It runs entirely on Atlassian's Forge platform.

## What it reads
- Public vehicle complaint and recall records from the US National Highway Traffic Safety Administration
  (`api.nhtsa.gov`). These are public-domain records; Telltale does not send any of your data to NHTSA,
  only the vehicle make, model and year you choose to watch.
- The Jira work items Telltale itself creates, so it can update them instead of opening duplicates.

## What it stores
- In Forge app storage on your Atlassian site: the vehicle lines you watch, the signals it has raised, and a
  ledger that keeps each signal to one work item.
- In Jira: the "Safety signal" work items it opens, with the evidence (complaint counts, dates and the drivers'
  public complaint text from NHTSA).

## What it does not do
- It does not collect, store or process personal data about your users.
- It does not send your Jira data anywhere outside your Atlassian site.
- It calls no AI model outside Atlassian; the Rovo agent runs inside Rovo on your site.
- It has no analytics, tracking or advertising.

## Removing data
Uninstalling Telltale deletes its Forge app storage. The Jira work items it created stay in your project
until you delete them.

## Contact
Questions or problems: open an issue at https://github.com/Ishaan-Gpt/telltale/issues
