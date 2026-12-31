# Architecture
Expo SDK 58, React Native 0.88, Expo Router and strict TypeScript. app/_layout.tsx loads bundled Manrope and Inter, opens local data through src/boot/bootstrap.ts and restores preferences and an unfinished workout.

Routes compose feature hooks and shared controls. Zustand owns live workout, profile and settings state. TanStack Query caches SQLite reads with networkMode always and explicit invalidation. React Hook Form and Zod handle profile entry. Native style tokens and Phosphor icons live outside feature logic.

src/features/workout/engine.ts implements immutable session transitions. Edits queue immediately and leaving the foreground requests a flush. Completing a set and starting rest share a transaction. See [fitness plan](FITNESS_PLAN.md) for profile and plan storage. Wall-clock timestamps keep rest timing independent of render frequency. Finishing commits a snapshot with its records in one transaction.

Jest exercises the repositories through Node SQLite. Browser QA uses Expo SQLite WASM. Android uses native SQLite. No server is required for application data.
