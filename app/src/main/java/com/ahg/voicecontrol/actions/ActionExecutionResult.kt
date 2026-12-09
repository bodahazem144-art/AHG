package com.ahg.voicecontrol.actions

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import com.ahg.voicecontrol.R

data class ActionExecutionResult(
    val success: Boolean,
    val messageAr: String,
    val intentTrace: String,
    val fallbackUsed: Boolean = false
)

/**
 * Safely launches official Android Intents from foreground or background voice service.
 * Never reports success unless PackageManager resolves a real target and startActivity succeeds.
 */
object SafeIntentLauncher {

    private const val BAL_FALLBACK_CHANNEL = "ahg_bal_fallback_channel"

    fun launch(
        context: Context,
        intent: Intent,
        successMessageAr: String,
        missingTargetMessageAr: String,
        traceLabel: String,
        fromBackgroundService: Boolean = false
    ): ActionExecutionResult {
        val pm = context.packageManager
        if (intent.resolveActivity(pm) == null) {
            return ActionExecutionResult(
                success = false,
                messageAr = missingTargetMessageAr,
                intentTrace = "$traceLabel -> resolveActivity == null"
            )
        }

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        if (fromBackgroundService && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !Settings.canDrawOverlays(context)) {
            postActionPendingIntentNotification(context, intent, successMessageAr)
            return ActionExecutionResult(
                success = false,
                fallbackUsed = true,
                messageAr = "يمنع Android إطلاق التطبيق من الخلفية بدون صلاحية الظهور فوق التطبيقات؛ تم إرسال إشعار تنفيذ فوري بدلاً من ذلك.",
                intentTrace = "$traceLabel -> BAL blocked; posted PendingIntent notification"
            )
        }

        return try {
            context.startActivity(intent)
            ActionExecutionResult(
                success = true,
                messageAr = successMessageAr,
                intentTrace = "$traceLabel -> startActivity OK"
            )
        } catch (se: SecurityException) {
            ActionExecutionResult(
                success = false,
                messageAr = "رفض النظام تشغيل النشاط لعدم توفر الصلاحية المطلوبة (${se.localizedMessage ?: "SecurityException"}).",
                intentTrace = "$traceLabel -> SecurityException"
            )
        } catch (ex: Exception) {
            ActionExecutionResult(
                success = false,
                messageAr = "تعذر تنفيذ الأمر على هذا الجهاز (${ex.localizedMessage ?: "خطأ غير متوقع"}).",
                intentTrace = "$traceLabel -> Exception: ${ex.javaClass.simpleName}"
            )
        }
    }

    private fun postActionPendingIntentNotification(context: Context, targetIntent: Intent, titleAr: String) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            BAL_FALLBACK_CHANNEL,
            "تنفيذ الأوامر من الخلفية",
            NotificationManager.IMPORTANCE_HIGH
        )
        nm.createNotificationChannel(channel)

        val pending = PendingIntent.getActivity(
            context,
            (System.currentTimeMillis() % 10000).toInt(),
            targetIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, BAL_FALLBACK_CHANNEL)
            .setSmallIcon(R.drawable.ic_mic_notification)
            .setContentTitle("اضغط لإكمال الأمر الصوتي")
            .setContentText(titleAr)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()

        nm.notify((System.currentTimeMillis() % 10000).toInt(), notification)
    }
}
