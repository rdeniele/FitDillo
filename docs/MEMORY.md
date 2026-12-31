# Session handoff
Active workouts offer Target on reps-only and weight-and-reps exercises. See PROGRESSION.md. It is an optional local calculation and does not implement the future AI guidance phase.
Reload Expo Go for migration 005 before using the workout calendar. Open /calendar from Today or Workout. Calendar planning is optional within workout tracking. General scheduling, reminders and overnight day settings remain deferred.
The Train tab is now labeled Workout. Its route remains /train. Weight overrides apply per exercise block while the active screen is mounted. The session total uses the profile unit. See DESIGN_SYSTEM.md for the minimal workout layout and references.
AI guidance is notes only. See the final phase of ROADMAP.md for the user's reference. Leave implementation until everything else is complete.
Today opens Muscle activity at /muscles. Reload Expo Go for migration 004 before logging. The seven-day view describes set history only. Device and offline restart checks remain pending.
Exercise media lives in assets/exercises. Regenerate with python scripts/exercise_art.py using OpenCV, NumPy and FFmpeg. The generator writes motionAssets.ts. Muscle regions and focus boxes are in src/features/exercises/anatomy.ts. Reload Expo Go after migration 003.
NourishBase by ACQRON. Focus on the personal workout MVP. The user has Expo Go on their phone. Use a one-worker LAN preview. Keep native builds deferred. Run source checks sequentially.

Expo 58, strict TypeScript, Router, Zustand, TanStack Query, local SQLite. Start at app/_layout.tsx and src/boot/bootstrap.ts. Starter catalog version 2 includes 81 entries. Reload Expo Go to refresh installed starter data. Use python scripts/exercise_art.py --missing for new entries and --preview for the contact sheet. The demo setup and routine drafts are opt-in development features. See DESIGN_SYSTEM.md for the multimedia notes applied to the identity.

Current source spans phases 0–2. No device sign-off yet. The earlier browser test covered 15 steps through themes and units. Follow TASKS.md and KNOWN_ISSUES.md before advancing. Local environment has Node 24, Java 17 and Android SDK 36 at D:/android-sdk. No phone was attached during inspection.
Brand art source is src/components/brand/artwork.json. Regenerate with python scripts/generate_brand_assets.py using PyMuPDF. Verify cold launch on phone.
