# Decisions
- Use Expo 58 to match the personal Expo Go client. Recheck the native toolchain before the next APK. Keep the generated native directories out of source control and maintain configuration in app.json.
- Use SQLite locally and no account during personal validation. Never require a network to save a set.
- Use native styles plus shared tokens. Support light, dark and system themes. Browser builds are a QA aid.
- Keep the first personal record as a baseline. Exclude warm-ups from records and charts. Chart the best working set per recent workout, using reps for assisted movements to avoid treating more assistance as an improvement.
- Keep demo presets editable and development-only. Use the home gym categories for adjustable dumbbells and bench until detailed weight inventories are supported.
