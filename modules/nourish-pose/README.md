# NourishBase pose estimator

Android API 27+ only. The Expo local module is optional. Expo Go and other platforms keep manual logging. No build or video validation has been performed.

During an active workout open a rep exercise menu with a blank set. Select **Estimate reps from video**. Choose a local single-person clip between 1 and 45 seconds. The picker may create a cached copy. The module only reads file URIs under the app cache, processes one scaled frame every 160 ms and returns landmarks to JavaScript. Frames and landmarks are never saved to the workout. Estimates can be wrong, especially with occlusion, alternating limbs, camera tilt, rapid movements or multiple people.

The unmodified [Pose Landmarker Lite float16 v1 task](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) is from Google MediaPipe. SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`. See [Apache 2.0](android/src/main/assets/pose-license.txt). Recheck model and transitive notices before distribution. The GitHub reference in the roadmap informed the workflow only.
