package com.acqron.pose

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class NourishPoseModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NourishPose")
    AsyncFunction("sample") { source: String ->
      require(Build.VERSION.SDK_INT >= 27)
      val context = requireNotNull(appContext.reactContext)
      val uri = Uri.parse(source)
      require(uri.scheme == "file")
      val file = File(requireNotNull(uri.path)).canonicalFile
      require(file.path.startsWith(context.cacheDir.canonicalPath + File.separator))
      val video = MediaMetadataRetriever()
      val samples = mutableListOf<List<List<Double>>>()
      try {
        video.setDataSource(file.path)
        fun value(key: Int) = video.extractMetadata(key)?.toIntOrNull() ?: 0
        val duration = value(MediaMetadataRetriever.METADATA_KEY_DURATION)
        require(duration in 1000..45000)
        val width = value(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
        val height = value(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
        require(width > 0 && height > 0)
        val scale = 480.0 / maxOf(width, height)
        val options = PoseLandmarker.PoseLandmarkerOptions.builder()
          .setBaseOptions(BaseOptions.builder().setModelAssetPath("pose_landmarker_lite.task").build())
          .setRunningMode(RunningMode.VIDEO)
          .setNumPoses(1)
          .build()
        val detector = PoseLandmarker.createFromOptions(context, options)
        try {
          for (ms in 0 until duration step 160) {
            val raw = video.getScaledFrameAtTime(ms * 1000L, MediaMetadataRetriever.OPTION_CLOSEST,
              (width * scale).toInt(), (height * scale).toInt())
            if (raw == null) {
              samples.add(emptyList())
              continue
            }
            val bitmap = if (raw.config == Bitmap.Config.ARGB_8888) raw
              else requireNotNull(raw.copy(Bitmap.Config.ARGB_8888, false))
            val frame = BitmapImageBuilder(bitmap).build()
            try {
              val pose = detector.detectForVideo(frame, ms.toLong()).landmarks().firstOrNull()
              samples.add(pose?.map {
                listOf(it.x().toDouble() * bitmap.width, it.y().toDouble() * bitmap.height,
                  it.visibility().orElse(0f).toDouble())
              } ?: emptyList())
            } finally {
              frame.close()
              if (raw !== bitmap) raw.recycle()
            }
          }
        } finally {
          detector.close()
        }
      } finally {
        video.release()
      }
      samples
    }
  }
}
