# Roadmap
0. Expo, local migrations, tokens, navigation and quality checks. Recheck current Android build later.
1. Optional onboarding, gyms, starter exercise library and routine builder. Review starter guides.
2. Workout logging, recovery, records and progress. Validate on Android before expanding.
3. Offline food diary with 93 USDA staples, six recipe estimates, portion conversions, custom foods and recipes, optional goals and seven-day history. Local Philippine composition data would improve regional coverage.
4. Calendar with weekly plans and rescheduling, daily reminders, optional fasting windows, nutrition cutoff, challenges and progress check-ins. Verify notifications on devices.
5. Opt-in exercise targets, four weeks of training analytics, physique preferences and equipment-aware suggestions. Ranking favors less recently trained muscles and makes no medical recovery prediction.
6. Barcode lookup, first-use Food-101 suggestions and optional personal color examples are in source. Filipino-specific model coverage, accuracy validation and image-derived weight estimation remain open.
7. Native launch authentication, encrypted file transfer and local deletion implemented. Personal records remain local. Hosted authentication, cloud sync, independent privacy review and release validation remain open.
8. Experimental Android video analysis follows the [Fitness AI Trainer](https://github.com/RiccardoRiccio/Fitness-AI-Trainer-With-Automatic-Exercise-Recognition-and-Counting) idea of counting joint-angle cycles. No repository code or weights are used. A local [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) extracts landmarks. The app suggests squats, curls or push-ups only when one pattern is detected. It requires review before filling a blank set. No live coaching or accuracy claims. See modules/nourish-pose/README.md.
