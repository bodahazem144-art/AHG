package com.ahg.voicecontrol.actions

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.media.AudioManager
import android.provider.Settings
import android.view.KeyEvent
import com.ahg.voicecontrol.accessibility.AhgAccessibilityService
import com.ahg.voicecontrol.commands.AssistantSessionContext
import com.ahg.voicecontrol.commands.CommandExecutionResult
import com.ahg.voicecontrol.commands.CommandParser
import com.ahg.voicecontrol.commands.ParsedVoiceStep
import com.ahg.voicecontrol.commands.VoiceIntent
import com.ahg.voicecontrol.permissions.PermissionManager
import com.ahg.voicecontrol.security.CommandSecurityGuard
import com.ahg.voicecontrol.security.SecurityDecision

class CommandDispatcher(
    private val parser: CommandParser,
    private val securityGuard: CommandSecurityGuard,
    private val permissionManager: PermissionManager,
    private val audio: AudioController,
    private val displayTorch: DisplayTorchController,
    private val cameraExecutor: CameraExecutor,
    private val connectivityApps: ConnectivityAppsController,
    private val callsMedia: CallsMessagesMediaController
) {

    fun dispatch(
        rawUtterance: String,
        context: AssistantSessionContext,
        customMacroPhrases: Map<String, Long> = emptyMap(),
        customWakeWord: String = "يا AHG",
        fromBackgroundService: Boolean = false,
        micKillSwitchActive: Boolean = false,
        triggeredByMicrophone: Boolean = false,
        onSecurityLog: (String, String) -> Unit = { _, _ -> }
    ): CommandExecutionResult {
        val sanitized = securityGuard.sanitizeInput(rawUtterance)
        val steps = parser.parseUtterance(sanitized, context, customMacroPhrases, customWakeWord)
        if (steps.isEmpty()) {
            return CommandExecutionResult(
                success = false,
                spokenResponse = "تم سماع كلمة التنبيه؛ قل أمرك مثل: افتح الكاميرا.",
                updatedContext = context
            )
        }

        context.pendingStep?.let { pending ->
            when (steps.first().intent) {
                VoiceIntent.CONFIRM_NO -> {
                    onSecurityLog("INFO", "تم إلغاء الإجراء الحساس بناءً على رفض المستخدم.")
                    return CommandExecutionResult(
                        success = true,
                        spokenResponse = "تم إلغاء العملية.",
                        updatedContext = context.copy(pendingStep = null, remainingQueue = emptyList())
                    )
                }
                VoiceIntent.CONFIRM_YES -> {
                    val res = executeVerifiedStep(pending, fromBackgroundService)
                    val cleared = context.copy(pendingStep = null, remainingQueue = emptyList())
                    return CommandExecutionResult(
                        success = res.success,
                        spokenResponse = res.messageAr,
                        executedIntents = if (res.success) listOf(pending.intent) else emptyList(),
                        intentTrace = listOf(res.intentTrace),
                        updatedContext = cleared
                    )
                }
                else -> Unit
            }
        }

        if (steps.any { it.intent == VoiceIntent.EMERGENCY_STOP }) {
            onSecurityLog("WARN", "تم تفعيل إيقاف الطوارئ الصوتي.")
            return CommandExecutionResult(
                success = true,
                emergencyStopped = true,
                spokenResponse = "تم إيقاف الطوارئ وإغلاق العمليات المعلقة.",
                executedIntents = listOf(VoiceIntent.EMERGENCY_STOP),
                updatedContext = AssistantSessionContext()
            )
        }

        var workingCtx = context.copy(pendingStep = null, remainingQueue = emptyList())
        val replies = mutableListOf<String>()
        val executed = mutableListOf<VoiceIntent>()
        val traces = mutableListOf<String>()
        var anySucceeded = false

        for ((idx, step) in steps.withIndex()) {
            if (step.requiredPermission != null && !permissionManager.isGranted(step.requiredPermission)) {
                onSecurityLog("BLOCKED", "رفض تنفيذ ${step.intent} لغياب الصلاحية ${step.requiredPermission}")
                replies.add("لا يمكن تنفيذ \"${step.rawSegment}\" لأن الصلاحية المطلوبة غير ممنوحة.")
                traces.add("PermissionCheck(${step.requiredPermission}) -> DENIED")
                continue
            }

            when (val decision = securityGuard.evaluate(step, isConfirmed = false, micKillSwitchActive = micKillSwitchActive, triggeredByMicrophone = triggeredByMicrophone)) {
                is SecurityDecision.Rejected -> {
                    onSecurityLog("BLOCKED", decision.reasonAr)
                    replies.add(decision.reasonAr)
                    traces.add("SecurityGuard -> REJECTED")
                }
                is SecurityDecision.RequiresConfirmation -> {
                    val remaining = steps.drop(idx + 1)
                    val prefix = if (replies.isNotEmpty()) replies.joinToString(" ") + " " else ""
                    return CommandExecutionResult(
                        success = true,
                        awaitingConfirmation = true,
                        spokenResponse = prefix + decision.promptAr,
                        executedIntents = executed,
                        intentTrace = traces,
                        updatedContext = workingCtx.copy(pendingStep = step, remainingQueue = remaining)
                    )
                }
                SecurityDecision.Allowed -> {
                    val res = executeVerifiedStep(step, fromBackgroundService)
                    traces.add(res.intentTrace)
                    replies.add(res.messageAr)
                    if (res.success) {
                        anySucceeded = true
                        executed.add(step.intent)
                        if (step.intent == VoiceIntent.OPEN_APP || step.intent == VoiceIntent.OPEN_WHATSAPP) {
                            workingCtx = workingCtx.copy(lastOpenedAppName = step.target)
                        }
                    }
                }
            }
        }

        return CommandExecutionResult(
            success = anySucceeded,
            spokenResponse = replies.joinToString(" "),
            executedIntents = executed,
            intentTrace = traces,
            updatedContext = workingCtx
        )
    }

    private fun executeVerifiedStep(step: ParsedVoiceStep, fromBackground: Boolean): ActionExecutionResult {
        return when (step.intent) {
            VoiceIntent.OPEN_CAMERA -> cameraExecutor.openInstalledCamera(fromBackground)
            VoiceIntent.CAPTURE_PHOTO -> cameraExecutor.capturePhoto(fromBackground)
            VoiceIntent.OPEN_GALLERY -> connectivityApps.openGallery(fromBackground)
            VoiceIntent.OPEN_CALCULATOR -> connectivityApps.openCalculator(fromBackground)
            VoiceIntent.OPEN_CONTACTS -> connectivityApps.openContacts(fromBackground)
            VoiceIntent.OPEN_DIALER -> connectivityApps.openDialer(fromBackground)
            VoiceIntent.OPEN_WHATSAPP -> connectivityApps.openWhatsApp(fromBackground)
            VoiceIntent.OPEN_YOUTUBE -> connectivityApps.openYouTube(fromBackground)
            VoiceIntent.FLASHLIGHT_ON -> displayTorch.setTorch(true)
            VoiceIntent.FLASHLIGHT_OFF -> displayTorch.setTorch(false)
            VoiceIntent.VOLUME_UP -> audio.adjustVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE)
            VoiceIntent.VOLUME_DOWN -> audio.adjustVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER)
            VoiceIntent.MEDIA_VOLUME_UP -> audio.adjustVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE)
            VoiceIntent.MEDIA_VOLUME_DOWN -> audio.adjustVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER)
            VoiceIntent.VOLUME_MUTE -> audio.setMuted(true)
            VoiceIntent.VOLUME_UNMUTE -> audio.setMuted(false)
            VoiceIntent.BRIGHTNESS_UP -> displayTorch.adjustBrightness(deltaPercent = 20)
            VoiceIntent.BRIGHTNESS_DOWN -> displayTorch.adjustBrightness(deltaPercent = -20)
            VoiceIntent.BRIGHTNESS_LOW -> displayTorch.adjustBrightness(fixedPercent = 20)
            VoiceIntent.DND_ON -> audio.setDoNotDisturb(true)
            VoiceIntent.DND_OFF -> audio.setDoNotDisturb(false)
            VoiceIntent.OPEN_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_SETTINGS, "الإعدادات", fromBackground)
            VoiceIntent.OPEN_WIFI_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_WIFI_SETTINGS, "إعدادات Wi-Fi", fromBackground)
            VoiceIntent.OPEN_BLUETOOTH_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_BLUETOOTH_SETTINGS, "إعدادات البلوتوث", fromBackground)
            VoiceIntent.OPEN_MOBILE_DATA_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_DATA_ROAMING_SETTINGS, "إعدادات بيانات الهاتف", fromBackground)
            VoiceIntent.OPEN_HOTSPOT_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_WIRELESS_SETTINGS, "إعدادات الشبكة ونقطة الاتصال", fromBackground)
            VoiceIntent.OPEN_AIRPLANE_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_AIRPLANE_MODE_SETTINGS, "إعدادات وضع الطيران", fromBackground)
            VoiceIntent.OPEN_BATTERY_SETTINGS -> connectivityApps.openSettingsIntent(Intent.ACTION_POWER_USAGE_SUMMARY, "إعدادات البطارية", fromBackground)
            VoiceIntent.OPEN_DISPLAY_SETTINGS -> displayTorch.openDisplaySettings(fromBackground)
            VoiceIntent.OPEN_SECURITY_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_SECURITY_SETTINGS, "إعدادات الأمان", fromBackground)
            VoiceIntent.OPEN_APP_SETTINGS -> connectivityApps.openSettingsIntent(Settings.ACTION_APPLICATION_SETTINGS, "إعدادات التطبيقات", fromBackground)
            VoiceIntent.OPEN_APP -> connectivityApps.openAppByName(step.target.orEmpty(), fromBackground)
            VoiceIntent.CALL_CONTACT -> ActionExecutionResult(true, callsMedia.initiateConfirmedCall(step.target), "Intent(ACTION_DIAL / ACTION_CALL)")
            VoiceIntent.COMPOSE_MESSAGE -> ActionExecutionResult(true, callsMedia.openSmsComposer(step.target, step.messageBody), "Intent(ACTION_SENDTO)")
            VoiceIntent.MEDIA_PLAY -> ActionExecutionResult(true, callsMedia.dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PLAY, "تم تشغيل الموسيقى."), "AudioManager(KEYCODE_MEDIA_PLAY)")
            VoiceIntent.MEDIA_PAUSE -> ActionExecutionResult(true, callsMedia.dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PAUSE, "تم إيقاف الموسيقى."), "AudioManager(KEYCODE_MEDIA_PAUSE)")
            VoiceIntent.MEDIA_NEXT -> ActionExecutionResult(true, callsMedia.dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_NEXT, "تم الانتقال للمقطع التالي."), "AudioManager(KEYCODE_MEDIA_NEXT)")
            VoiceIntent.MEDIA_PREVIOUS -> ActionExecutionResult(true, callsMedia.dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PREVIOUS, "تم الرجوع للمقطع السابق."), "AudioManager(KEYCODE_MEDIA_PREVIOUS)")
            VoiceIntent.GO_HOME -> {
                val svc = AhgAccessibilityService.instance
                if (svc != null && svc.performGlobalNavigation(AccessibilityService.GLOBAL_ACTION_HOME)) {
                    ActionExecutionResult(true, "تم الرجوع إلى الشاشة الرئيسية.", "AccessibilityService.GLOBAL_ACTION_HOME")
                } else {
                    connectivityApps.openHomeScreen(fromBackground)
                }
            }
            VoiceIntent.OPEN_RECENT_APPS -> {
                val svc = AhgAccessibilityService.instance
                if (svc != null && svc.performGlobalNavigation(AccessibilityService.GLOBAL_ACTION_RECENTS)) {
                    ActionExecutionResult(true, "تم فتح التطبيقات الأخيرة.", "AccessibilityService.GLOBAL_ACTION_RECENTS")
                } else {
                    ActionExecutionResult(false, "يتطلب عرض التطبيقات الأخيرة تفعيل خدمة Accessibility الاختيارية.", "AccessibilityService == null")
                }
            }
            VoiceIntent.OPEN_NOTIFICATIONS -> {
                val svc = AhgAccessibilityService.instance
                if (svc != null && svc.performGlobalNavigation(AccessibilityService.GLOBAL_ACTION_NOTIFICATIONS)) {
                    ActionExecutionResult(true, "تم فتح لوحة الإشعارات.", "AccessibilityService.GLOBAL_ACTION_NOTIFICATIONS")
                } else {
                    ActionExecutionResult(false, "يتطلب فتح لوحة الإشعارات تفعيل خدمة Accessibility الاختيارية.", "AccessibilityService == null")
                }
            }
            VoiceIntent.QUERY_TIME -> ActionExecutionResult(true, callsMedia.queryTime(dateOnly = false), "SimpleDateFormat(time)")
            VoiceIntent.QUERY_DATE -> ActionExecutionResult(true, callsMedia.queryTime(dateOnly = true), "SimpleDateFormat(date)")
            VoiceIntent.QUERY_BATTERY -> ActionExecutionResult(true, callsMedia.queryBatteryStatus(), "BatteryManager(ACTION_BATTERY_CHANGED)")
            VoiceIntent.QUERY_STORAGE -> ActionExecutionResult(true, callsMedia.queryStorageInfo(), "StatFs(dataDirectory)")
            VoiceIntent.QUERY_DEVICE_INFO -> ActionExecutionResult(true, "${callsMedia.queryBatteryStatus()} ${callsMedia.queryStorageInfo()}", "Build + BatteryManager + StatFs")
            else -> ActionExecutionResult(false, "لم يتم التعرف على هذا الأمر.", "UNKNOWN")
        }
    }
}
