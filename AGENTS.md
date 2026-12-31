# NourishBase engineering
Read docs/MEMORY.md and docs/TASKS.md first, then the relevant feature documents. Update them after significant changes.

- Use Expo Go with one Metro worker for phone previews. Defer APK builds and emulators until requested. Run checks sequentially and use Jest with --runInBand.
- Preserve offline use. Never send personal data to external services or put secrets in the app. No cloud dependency for workout tracking.
- Keep routes in app, reusable UI in src/components, design tokens in src/design and rules and repositories in src/features. Use strict TypeScript. Use the transaction executor within a transaction.
- Add versioned migrations for schema changes. Keep exercise IDs stable. Preserve snapshots and never fabricate review or source information.
- Only expose working modules. Include accessible labels and both themes. Keep setup and suggestions optional.
- Before milestone sign-off check types, lint, formatting, tests, actual mobile interactions, offline restart, accessibility and empty/error states. Record deferred checks explicitly.
