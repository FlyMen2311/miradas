# Miradas

Read `.specify/memory/constitution.md` first; it overrides everything else. Spec order: `docs/roadmap.md`.

- Talk to the product owner and write specs in Spanish; code and commits in English.
- One spec at a time. Do not start implementing before the spec and its plan are approved.
- Everything goes through Spec Kit (`/speckit-specify`, `-clarify`, `-plan`, `-tasks`, `-analyze`, `-implement`).
- Never commit on `main`: branch, Conventional Commits, pull request (`docs/git.md`).
- Before copying a piece from the sister project Cuidacola, read it: bring only what the spec asks for.

## Handoff between agents

When you start, read `HANDOFF.md` and continue from "Next task". When you finish or are asked to stop: tick the
current `specs/NNN-*/tasks.md`, run the checks and write their result, update `HANDOFF.md`, and commit on the branch.
