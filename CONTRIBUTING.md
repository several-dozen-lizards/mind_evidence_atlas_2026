# Contributing an assessment

Start with a stable system and criterion key, for example pigeon.r10. Reproduce the task and identify its closest alternative explanation. Link the primary study and any direct replication, null finding or critique. Separate observations from the proposed interpretation. Record what would revise the assessment in either direction.

Add bibliographic metadata to data/sources.json and append a dated entry to data/revisions.json using an existing record as a template. Preserve previous entries. Set disputed or replicated only with documentation. Avoid private logs, identifiers and unpublished third-party conversations. Discuss cultural readings with appropriate contributors and identify which part of a composite summary each citation supports.

Run python build.py and python tests/browser.py. Include the generated page and report which comparisons changed. For a new edition add its dated selector and regression test before publishing.
