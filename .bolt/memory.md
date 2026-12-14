# Project memory

## Product intent & audience

- Project intent not yet explicitly stated by user; currently inferred only from framework setup (Vite + React).

## Brand personality & voice

- Not yet established.

## Visual design & UX direction

- No design preferences expressed yet.

## Decisions, constraints & rationale

- Package manager: project is set up for bun; bun was unavailable in the environment, so npm was used instead.
- A prior dependency install failed halfway (internal error, missing `packages`/node_modules), which broke the preview; clean reinstall with npm resolved it and the build was verified.
- If preview errors recur, first check that dependencies installed completely before debugging app code.

## Open questions & assumptions

- Actual product purpose, target audience, and features are unknown — waiting on user direction.
- Assuming npm remains a reliable fallback; bun availability may change and would be preferred per project setup.