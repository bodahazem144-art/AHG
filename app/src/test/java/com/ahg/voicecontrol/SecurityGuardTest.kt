package com.ahg.voicecontrol

import com.ahg.voicecontrol.commands.ParsedVoiceStep
import com.ahg.voicecontrol.commands.VoiceIntent
import com.ahg.voicecontrol.security.CommandSecurityGuard
import com.ahg.voicecontrol.security.SecurityDecision
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SecurityGuardTest {

    private val guard = CommandSecurityGuard()

    @Test
    fun rejectsUnknownAndUnsafeKeywords() {
        val unknown = ParsedVoiceStep("اخترق الهاتف", VoiceIntent.UNKNOWN)
        assertTrue(guard.evaluate(unknown, isConfirmed = false) is SecurityDecision.Rejected)

        val unsafe = ParsedVoiceStep("تجاوز القفل root", VoiceIntent.OPEN_SETTINGS)
        assertTrue(guard.evaluate(unsafe, isConfirmed = false) is SecurityDecision.Rejected)

        val covert = ParsedVoiceStep("تسجيل مخفي للصوت", VoiceIntent.OPEN_SETTINGS)
        assertTrue(guard.evaluate(covert, isConfirmed = false) is SecurityDecision.Rejected)
    }

    @Test
    fun enforcesMicKillSwitchAndInputSanitization() {
        val cam = ParsedVoiceStep("افتح الكاميرا", VoiceIntent.OPEN_CAMERA)
        assertTrue(
            guard.evaluate(
                cam,
                isConfirmed = false,
                micKillSwitchActive = true,
                triggeredByMicrophone = true
            ) is SecurityDecision.Rejected
        )

        val cleaned = guard.sanitizeInput("  افتح الكاميرا\u0000\u0007  ")
        assertEquals("افتح الكاميرا", cleaned)

        val redacted = guard.redactSensitiveHistory("اتصال بـ +20 100 482 1930")
        assertTrue(redacted.contains("[رقم محمي]"))
    }

    @Test
    fun blocksSensitiveActionsWithoutConfirmation() {
        val call = ParsedVoiceStep("اتصل بأحمد", VoiceIntent.CALL_CONTACT, target = "أحمد", requiresConfirmation = true)
        assertTrue(guard.evaluate(call, isConfirmed = false) is SecurityDecision.RequiresConfirmation)
        assertTrue(guard.evaluate(call, isConfirmed = true) is SecurityDecision.Allowed)
    }
}
