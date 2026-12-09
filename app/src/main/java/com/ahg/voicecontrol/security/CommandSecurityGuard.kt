package com.ahg.voicecontrol.security

import com.ahg.voicecontrol.commands.ParsedVoiceStep
import com.ahg.voicecontrol.commands.VoiceIntent

sealed class SecurityDecision {
    data object Allowed : SecurityDecision()
    data class RequiresConfirmation(val promptAr: String) : SecurityDecision()
    data class Rejected(val reasonAr: String) : SecurityDecision()
}

/**
 * Enforces input sanitization, allowlist validation, mic kill-switch checks,
 * covert-recording prevention, and blocks lock-screen bypass or root/shell commands.
 */
class CommandSecurityGuard {

    companion object {
        const val MAX_UTTERANCE_LENGTH = 240
    }

    private val allowedIntents: Set<VoiceIntent> = VoiceIntent.entries
        .filter { it != VoiceIntent.UNKNOWN }
        .toSet()

    private val blockedPatterns = listOf(
        "root", "su ", "chmod ", "chown ", "rm -rf", "adb shell", "Runtime.getRuntime",
        "bypass", "lockscreen", "lock screen", "password", "pin code", "shizuku",
        "كلمة المرور", "كلمة السر", "تجاوز القفل", "شاشة القفل", "روت", "اخترق",
        "تسجيل مخفي", "تسجيل سر", "تجسس", "covert record", "hidden record", "spyware"
    )

    fun sanitizeInput(raw: String): String {
        return raw
            .replace(Regex("[\\u0000-\\u001F\\u007F]"), " ")
            .trim()
            .take(MAX_UTTERANCE_LENGTH)
    }

    fun redactSensitiveHistory(text: String): String {
        return text.replace(Regex("\\+?\\d[\\d\\s\\-]{6,}\\d"), "[رقم محمي]")
    }

    fun evaluate(
        step: ParsedVoiceStep,
        isConfirmed: Boolean,
        micKillSwitchActive: Boolean = false,
        triggeredByMicrophone: Boolean = false
    ): SecurityDecision {
        if (micKillSwitchActive && triggeredByMicrophone) {
            return SecurityDecision.Rejected("مفتاح إيقاف الميكروفون مُفعّل؛ تم حظر الالتقاط الصوتي.")
        }

        if (step.rawSegment.length > MAX_UTTERANCE_LENGTH) {
            return SecurityDecision.Rejected("تم رفض الأمر لتجاوز الطول الأقصى المسموح به للأمان.")
        }

        val lower = step.rawSegment.lowercase()
        if (blockedPatterns.any { lower.contains(it) }) {
            return SecurityDecision.Rejected("تم حظر الأمر لاحتوائه على طلب غير آمن أو محاولة تسجيل مخفي/تجاوز حماية.")
        }

        if (step.intent == VoiceIntent.UNKNOWN || step.intent !in allowedIntents) {
            return SecurityDecision.Rejected("الأمر غير مدرج ضمن قائمة الأوامر المصرح بها.")
        }

        if (step.requiresConfirmation && !isConfirmed) {
            val prompt = when (step.intent) {
                VoiceIntent.CALL_CONTACT -> "هل تريد الاتصال بـ ${step.target ?: "جهة الاتصال"}؟"
                VoiceIntent.COMPOSE_MESSAGE -> "هل تريد تجهيز رسالة إلى ${step.target ?: "المستلم"} للمراجعة؟"
                VoiceIntent.DND_ON -> "هل تريد تفعيل وضع عدم الإزعاج؟"
                else -> "هل تؤكد تنفيذ هذا الإجراء؟"
            }
            return SecurityDecision.RequiresConfirmation(prompt)
        }

        return SecurityDecision.Allowed
    }
}
