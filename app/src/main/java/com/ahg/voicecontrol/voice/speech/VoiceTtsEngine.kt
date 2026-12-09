package com.ahg.voicecontrol.voice.speech

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

class VoiceTtsEngine(context: Context) : TextToSpeech.OnInitListener {

    private val tts = TextToSpeech(context.applicationContext, this)
    private var ready = false
    private var currentLocale: Locale = Locale("ar", "EG")
    private var speechRate: Float = 1.0f
    private var personaId: String = "executive"

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            ready = true
            tts.language = currentLocale
            tts.setSpeechRate(speechRate)
            applyPersonaTone()
        }
    }

    fun configureVoice(dialectTag: String, persona: String, rate: Float) {
        currentLocale = when (dialectTag) {
            "en-US", "en" -> Locale.US
            "ar-SA" -> Locale("ar", "SA")
            else -> Locale("ar", "EG")
        }
        personaId = persona
        speechRate = rate.coerceIn(0.75f, 1.5f)
        if (ready) {
            tts.language = currentLocale
            tts.setSpeechRate(speechRate)
            applyPersonaTone()
        }
    }

    private fun applyPersonaTone() {
        val pitch = when (personaId) {
            "friendly" -> 1.08f
            "concise" -> 1.02f
            else -> 0.94f
        }
        tts.setPitch(pitch)
    }

    fun formatResponseForPersona(baseText: String): String {
        return when (personaId) {
            "friendly" -> "تمام، $baseText"
            "concise" -> baseText.removePrefix("تم ").trim()
            else -> baseText
        }
    }

    fun speak(text: String, enabled: Boolean) {
        if (!ready || !enabled || text.isBlank()) return
        val formatted = formatResponseForPersona(text)
        tts.speak(formatted, TextToSpeech.QUEUE_FLUSH, null, "ahg_tts_${System.currentTimeMillis()}")
    }

    fun stop() {
        if (ready) tts.stop()
    }

    fun shutdown() {
        tts.stop()
        tts.shutdown()
    }
}
