package com.ahg.voicecontrol.actions

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.provider.Settings
import kotlin.math.roundToInt

class DisplayTorchController(private val context: Context) {

    private val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager

    fun setTorch(enabled: Boolean): ActionExecutionResult {
        if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_FLASH)) {
            return ActionExecutionResult(
                success = false,
                messageAr = "هذا الهاتف لا يحتوي على فلاش مصباح.",
                intentTrace = "FEATURE_CAMERA_FLASH == false"
            )
        }
        return try {
            val cameraId = cameraManager.cameraIdList.firstOrNull { id ->
                cameraManager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            } ?: return ActionExecutionResult(
                success = false,
                messageAr = "لم يتم العثور على وحدة فلاش متاحة.",
                intentTrace = "FLASH_INFO_AVAILABLE == false"
            )

            cameraManager.setTorchMode(cameraId, enabled)
            ActionExecutionResult(
                success = true,
                messageAr = if (enabled) "تم تشغيل المصباح." else "تم إطفاء المصباح.",
                intentTrace = "CameraManager.setTorchMode($cameraId, $enabled)"
            )
        } catch (ex: Exception) {
            ActionExecutionResult(
                success = false,
                messageAr = "تعذر التحكم في المصباح حالياً (قد يكون قيد الاستخدام من الكاميرا).",
                intentTrace = "CameraManager.setTorchMode -> ${ex.javaClass.simpleName}"
            )
        }
    }

    fun adjustBrightness(deltaPercent: Int? = null, fixedPercent: Int? = null): ActionExecutionResult {
        if (!Settings.System.canWrite(context)) {
            val fallback = openDisplaySettings()
            return fallback.copy(
                fallbackUsed = true,
                messageAr = "صلاحية تعديل إعدادات النظام غير ممنوحة؛ تم فتح إعدادات الشاشة الرسمية كبديل."
            )
        }

        val current = Settings.System.getInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS, 128)
        val target = when {
            fixedPercent != null -> (fixedPercent.coerceIn(5, 100) * 2.55f).roundToInt()
            deltaPercent != null -> (current + (deltaPercent * 2.55f).roundToInt()).coerceIn(15, 255)
            else -> current
        }

        Settings.System.putInt(
            context.contentResolver,
            Settings.System.SCREEN_BRIGHTNESS_MODE,
            Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL
        )
        Settings.System.putInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS, target)
        val pct = ((target / 255f) * 100f).roundToInt()
        return ActionExecutionResult(
            success = true,
            messageAr = "تم ضبط سطوع الشاشة على $pct%.",
            intentTrace = "Settings.System.putInt(SCREEN_BRIGHTNESS, $target)"
        )
    }

    fun openDisplaySettings(fromBackground: Boolean = false): ActionExecutionResult {
        return SafeIntentLauncher.launch(
            context = context,
            intent = Intent(Settings.ACTION_DISPLAY_SETTINGS),
            successMessageAr = "تم فتح إعدادات الشاشة والسطوع.",
            missingTargetMessageAr = "تعذر فتح إعدادات الشاشة.",
            traceLabel = "Intent(Settings.ACTION_DISPLAY_SETTINGS)",
            fromBackgroundService = fromBackground
        )
    }
}
