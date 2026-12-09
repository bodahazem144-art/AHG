package com.ahg.voicecontrol

import com.ahg.voicecontrol.commands.AssistantSessionContext
import com.ahg.voicecontrol.commands.CommandParser
import com.ahg.voicecontrol.commands.VoiceIntent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CommandParserTest {

    private val parser = CommandParser()
    private val emptyCtx = AssistantSessionContext()

    @Test
    fun parsesMandatoryAhgWakeWordAndOpensCamera() {
        val (wake, stripped) = parser.extractWakeWord("يا AHG افتح الكاميرا", "يا AHG")
        assertEquals("يا ahg", wake)
        assertEquals("افتح الكاميرا", stripped)

        val steps = parser.parseUtterance("يا AHG افتح الكاميرا", emptyCtx)
        assertEquals(1, steps.size)
        assertEquals(VoiceIntent.OPEN_CAMERA, steps.first().intent)
    }

    @Test
    fun parsesAllRequiredRealAndroidCommands() {
        val expected = mapOf(
            "افتح الكاميرا" to VoiceIntent.OPEN_CAMERA,
            "افتح الإعدادات" to VoiceIntent.OPEN_SETTINGS,
            "افتح المعرض" to VoiceIntent.OPEN_GALLERY,
            "افتح الحاسبة" to VoiceIntent.OPEN_CALCULATOR,
            "افتح جهات الاتصال" to VoiceIntent.OPEN_CONTACTS,
            "افتح تطبيق الهاتف" to VoiceIntent.OPEN_DIALER,
            "افتح واتساب" to VoiceIntent.OPEN_WHATSAPP,
            "افتح يوتيوب" to VoiceIntent.OPEN_YOUTUBE,
            "افتح الشاشة الرئيسية" to VoiceIntent.GO_HOME,
            "افتح إعدادات البلوتوث" to VoiceIntent.OPEN_BLUETOOTH_SETTINGS,
            "افتح إعدادات Wi-Fi" to VoiceIntent.OPEN_WIFI_SETTINGS,
            "اعرض نسبة البطارية" to VoiceIntent.QUERY_BATTERY,
            "التقط صورة" to VoiceIntent.CAPTURE_PHOTO,
            "شغل المصباح" to VoiceIntent.FLASHLIGHT_ON,
            "أطفئ المصباح" to VoiceIntent.FLASHLIGHT_OFF,
            "ارفع الصوت" to VoiceIntent.VOLUME_UP,
            "اخفض الصوت" to VoiceIntent.VOLUME_DOWN
        )

        expected.forEach { (phrase, intent) ->
            val parsed = parser.parseUtterance(phrase, emptyCtx)
            assertEquals("Failed for $phrase", intent, parsed.first().intent)
        }
    }

    @Test
    fun parsesArbitraryAppNameAndMultiCommand() {
        val customApp = parser.parseUtterance("افتح تطبيق الخرائط", emptyCtx).first()
        assertEquals(VoiceIntent.OPEN_APP, customApp.intent)
        assertEquals("الخرائط", customApp.target)

        val steps = parser.parseUtterance("افتح الكاميرا وشغل المصباح وارفع الصوت", emptyCtx)
        assertEquals(3, steps.size)
        assertEquals(VoiceIntent.OPEN_CAMERA, steps[0].intent)
        assertEquals(VoiceIntent.FLASHLIGHT_ON, steps[1].intent)
        assertEquals(VoiceIntent.VOLUME_UP, steps[2].intent)
    }

    @Test
    fun enforcesConfirmationOnCallsAndHandlesCancellation() {
        val callStep = parser.parseUtterance("اتصل بأحمد", emptyCtx).first()
        assertEquals(VoiceIntent.CALL_CONTACT, callStep.intent)
        assertTrue(callStep.requiresConfirmation)

        val pendingCtx = emptyCtx.copy(pendingStep = callStep)
        val cancelStep = parser.parseUtterance("لا", pendingCtx).first()
        assertEquals(VoiceIntent.CONFIRM_NO, cancelStep.intent)
    }
}
