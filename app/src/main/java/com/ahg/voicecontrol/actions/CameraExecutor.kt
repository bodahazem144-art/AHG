package com.ahg.voicecontrol.actions

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.MediaStore
import androidx.core.content.ContextCompat

class CameraExecutor(private val context: Context) {

    fun openInstalledCamera(fromBackgroundService: Boolean = false): ActionExecutionResult {
        if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
            return ActionExecutionResult(
                success = false,
                messageAr = "هذا الجهاز لا يحتوي على كاميرا مدعومة.",
                intentTrace = "hasSystemFeature(FEATURE_CAMERA_ANY) == false"
            )
        }

        val stillCameraIntent = Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
        val primary = SafeIntentLauncher.launch(
            context = context,
            intent = stillCameraIntent,
            successMessageAr = "تم فتح تطبيق الكاميرا.",
            missingTargetMessageAr = "لم يتم العثور على تطبيق كاميرا مثبت.",
            traceLabel = "Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)",
            fromBackgroundService = fromBackgroundService
        )
        if (primary.success || primary.fallbackUsed) return primary

        val fallbackIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
        return SafeIntentLauncher.launch(
            context = context,
            intent = fallbackIntent,
            successMessageAr = "تم فتح واجهة الكاميرا البديلة.",
            missingTargetMessageAr = "لا يوجد تطبيق كاميرا متاح على هذا الهاتف.",
            traceLabel = "Intent(MediaStore.ACTION_IMAGE_CAPTURE)",
            fromBackgroundService = fromBackgroundService
        )
    }

    fun capturePhoto(fromBackgroundService: Boolean = false): ActionExecutionResult {
        if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
            return ActionExecutionResult(
                success = false,
                messageAr = "الجهاز لا يدعم الكاميرا.",
                intentTrace = "FEATURE_CAMERA_ANY == false"
            )
        }

        val hasCameraPerm = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (hasCameraPerm) {
            val cameraXIntent = Intent(context, CameraCaptureActivity::class.java)
            return SafeIntentLauncher.launch(
                context = context,
                intent = cameraXIntent,
                successMessageAr = "جاري التقاط الصورة عبر CameraX.",
                missingTargetMessageAr = "تعذر تشغيل CameraCaptureActivity.",
                traceLabel = "CameraX(CameraCaptureActivity)",
                fromBackgroundService = fromBackgroundService
            )
        }

        // Safe fallback when CAMERA runtime permission isn't granted: delegates to system camera app
        val systemCapture = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
        return SafeIntentLauncher.launch(
            context = context,
            intent = systemCapture,
            successMessageAr = "صلاحية الكاميرا غير ممنوحة للتطبيق؛ تم فتح تطبيق الكاميرا الرسمي لالتقاط الصورة.",
            missingTargetMessageAr = "صلاحية الكاميرا مرفوضة ولا يوجد تطبيق كاميرا بديل.",
            traceLabel = "Fallback Intent(MediaStore.ACTION_IMAGE_CAPTURE)",
            fromBackgroundService = fromBackgroundService
        )
    }
}
