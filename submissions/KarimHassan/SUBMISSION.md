---
spec: submission.md/v1
problem: ../../PROBLEM.md
title: All 14 albums in 50 points
author: KarimHassan
date: 2026-12-23
results:
  - track: bronze
    value: 50
agent:
  model: GPT-6
  harness: OpenAI Codex
  role: assisted
code: ./
---

My order is `12670543`. Reproduce it with `node priority.mjs 12670543`.

I used Codex to score all 40,320 permutations with the official scorer.
This is the first in numerical order of 42 tied at the maximum of 50 points.
It completes all 14 rotations.

Starting at pack 1, the first difference comes at pack 4. The baseline
takes Heart, while this order takes Seed. We can still take Heart from pack 8
and Bloom from pack 9. Crown in pack 10 finishes the album for
5 points. The baseline ends that rotation one part short.
