package com.ahg.voicecontrol.actions

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager

class AudioController(private val context: Context) {

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun adjustVolume(streamType: Int, direction: Int): ActionExecutionResult {
        if (audioManager.isVolumeFixed) {
            return ActionExecutionResult(
                success = false,
                messageAr = "مستوى الصوت مقفل على هذا الجهاز ولا يمكن تغييره برمجياً.",
                intentTrace = "AudioManager.isVolumeFixed == true"
            )
        }
        return try {
            audioManager.adjustStreamVolume(streamType, direction, AudioManager.FLAG_SHOW_UI)
            val current = audioManager.getStreamVolume(streamType)
            val max = audioManager.getStreamMaxVolume(streamType)
            ActionExecutionResult(
                success = true,
                messageAr = "تم ضبط مستوى الصوت إلى $current من $max.",
                intentTrace = "AudioManager.adjustStreamVolume($streamType, $direction) -> $current/$max"
            )
        } catch (se: SecurityException) {
            ActionExecutionResult(
                success = false,
                messageAr = "تعذر تعديل الصوت بسبب قيود وضع عدم الإزعاج.",
                intentTrace = "AudioManager.adjustStreamVolume -> SecurityException"
            )
        }
    }

    fun setMuted(muted: Boolean): ActionExecutionResult {
        return try {
            if (muted && !notificationManager.isNotificationPolicyAccessGranted) {
                audioManager.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, AudioManager.FLAG_SHOW_UI)
                ActionExecutionResult(
                    success = true,
                    fallbackUsed = true,
                    messageAr = "تم كتم صوت الوسائط (كتم الرنين يتطلب صلاحية عدم الإزعاج).",
                    intentTrace = "AudioManager.adjustStreamVolume(STREAM_MUSIC, ADJUST_MUTE)"
                )
            } else {
                audioManager.ringerMode = if (muted) AudioManager.RINGER_MODE_SILENT else AudioManager.RINGER_MODE_NORMAL
                ActionExecutionResult(
                    success = true,
                    messageAr = if (muted) "تم جعل الصوت صامتاً." else "تم إلغاء وضع الصامت.",
                    intentTrace = "AudioManager.setRingerMode(${if (muted) "SILENT" else "NORMAL"})"
                )
            }
        } catch (_: SecurityException) {
            ActionExecutionResult(
                success = false,
                messageAr = "تعذر تغيير وضع الصامت لعدم منح صلاحية عدم الإزعاج.",
                intentTrace = "AudioManager.setRingerMode -> SecurityException"
            )
        }
    }

    fun setDoNotDisturb(enabled: Boolean): ActionExecutionResult {
        if (!notificationManager.isNotificationPolicyAccessGranted) {
            return ActionExecutionResult(
                success = false,
                messageAr = "تغيير وضع عدم الإزعاج يتطلب منح صلاحية الوصول لسياسة عدم الإزعاج.",
                intentTrace = "isNotificationPolicyAccessGranted == false"
            )
        }
        notificationManager.setInterruptionFilter(
            if (enabled) NotificationManager.INTERRUPTION_FILTER_NONE
            else NotificationManager.INTERRUPTION_FILTER_ALL
        )
        return ActionExecutionResult(
            success = true,
            messageAr = if (enabled) "تم تفعيل وضع عدم الإزعاج." else "تم إيقاف وضع عدم الإزعاج.",
            intentTrace = "NotificationManager.setInterruptionFilter"
        )
    }
}
