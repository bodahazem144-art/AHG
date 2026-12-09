package com.ahg.voicecontrol.settings

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.ahg.voicecontrol.security.KeystoreVault
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import org.json.JSONObject

private val Context.dataStore by preferencesDataStore(name = "ahg_voice_preferences")

enum class VoicePersona(val id: String, val labelAr: String) {
    EXECUTIVE("executive", "شخصية رسمية واضحة"),
    FRIENDLY("friendly", "شخصية مصرية ودودة"),
    CONCISE("concise", "شخصية تقنية مختصرة")
}

data class UserPreferences(
    val languageCode: String = "ar",
    val speechDialect: String = "ar-EG",
    val voicePersona: String = VoicePersona.EXECUTIVE.id,
    val speechRate: Float = 1.0f,
    val ttsEnabled: Boolean = true,
    val continuousMode: Boolean = false,
    val micKillSwitch: Boolean = false,
    val wakeWord: String = "يا AHG",
    val requireConfirmCalls: Boolean = true,
    val requireConfirmSms: Boolean = true,
    val allowAudioRecordingStorage: Boolean = false
)

/**
 * Local offline preferences store encrypted via AndroidKeyStore AES-256-GCM for sensitive strings.
 */
class SecureSettingsStore(
    private val context: Context,
    private val keystoreVault: KeystoreVault = KeystoreVault()
) {

    private object Keys {
        val LANG = stringPreferencesKey("language_code")
        val DIALECT = stringPreferencesKey("speech_dialect")
        val PERSONA = stringPreferencesKey("voice_persona")
        val SPEECH_RATE = floatPreferencesKey("speech_rate")
        val TTS = booleanPreferencesKey("tts_enabled")
        val CONTINUOUS = booleanPreferencesKey("continuous_mode")
        val MIC_KILL = booleanPreferencesKey("mic_kill_switch")
        val WAKE_WORD_ENC = stringPreferencesKey("wake_word_enc")
        val CONFIRM_CALLS = booleanPreferencesKey("confirm_calls")
        val CONFIRM_SMS = booleanPreferencesKey("confirm_sms")
        val STORE_AUDIO = booleanPreferencesKey("allow_audio_storage")
    }

    private fun encryptSensitive(raw: String): String {
        return runCatching { "KS1:" + keystoreVault.encrypt(raw) }.getOrDefault(raw)
    }

    private fun decryptSensitive(stored: String?, fallback: String): String {
        if (stored.isNullOrBlank()) return fallback
        return if (stored.startsWith("KS1:")) {
            runCatching { keystoreVault.decrypt(stored.removePrefix("KS1:")) }.getOrDefault(fallback)
        } else {
            stored
        }
    }

    val preferencesFlow: Flow<UserPreferences> = context.dataStore.data.map { prefs ->
        UserPreferences(
            languageCode = prefs[Keys.LANG] ?: "ar",
            speechDialect = prefs[Keys.DIALECT] ?: "ar-EG",
            voicePersona = prefs[Keys.PERSONA] ?: VoicePersona.EXECUTIVE.id,
            speechRate = (prefs[Keys.SPEECH_RATE] ?: 1.0f).coerceIn(0.75f, 1.5f),
            ttsEnabled = prefs[Keys.TTS] ?: true,
            continuousMode = prefs[Keys.CONTINUOUS] ?: false,
            micKillSwitch = prefs[Keys.MIC_KILL] ?: false,
            wakeWord = decryptSensitive(prefs[Keys.WAKE_WORD_ENC], "يا AHG"),
            requireConfirmCalls = prefs[Keys.CONFIRM_CALLS] ?: true,
            requireConfirmSms = prefs[Keys.CONFIRM_SMS] ?: true,
            allowAudioRecordingStorage = prefs[Keys.STORE_AUDIO] ?: false
        )
    }

    suspend fun updatePreferences(transform: (UserPreferences) -> UserPreferences) {
        context.dataStore.edit { prefs ->
            val current = UserPreferences(
                languageCode = prefs[Keys.LANG] ?: "ar",
                speechDialect = prefs[Keys.DIALECT] ?: "ar-EG",
                voicePersona = prefs[Keys.PERSONA] ?: VoicePersona.EXECUTIVE.id,
                speechRate = (prefs[Keys.SPEECH_RATE] ?: 1.0f).coerceIn(0.75f, 1.5f),
                ttsEnabled = prefs[Keys.TTS] ?: true,
                continuousMode = prefs[Keys.CONTINUOUS] ?: false,
                micKillSwitch = prefs[Keys.MIC_KILL] ?: false,
                wakeWord = decryptSensitive(prefs[Keys.WAKE_WORD_ENC], "يا AHG"),
                requireConfirmCalls = prefs[Keys.CONFIRM_CALLS] ?: true,
                requireConfirmSms = prefs[Keys.CONFIRM_SMS] ?: true,
                allowAudioRecordingStorage = prefs[Keys.STORE_AUDIO] ?: false
            )
            val next = transform(current)
            prefs[Keys.LANG] = next.languageCode
            prefs[Keys.DIALECT] = next.speechDialect
            prefs[Keys.PERSONA] = next.voicePersona
            prefs[Keys.SPEECH_RATE] = next.speechRate.coerceIn(0.75f, 1.5f)
            prefs[Keys.TTS] = next.ttsEnabled
            prefs[Keys.CONTINUOUS] = if (next.micKillSwitch) false else next.continuousMode
            prefs[Keys.MIC_KILL] = next.micKillSwitch
            prefs[Keys.WAKE_WORD_ENC] = encryptSensitive(next.wakeWord.take(40))
            prefs[Keys.CONFIRM_CALLS] = next.requireConfirmCalls
            prefs[Keys.CONFIRM_SMS] = next.requireConfirmSms
            prefs[Keys.STORE_AUDIO] = false // Covert/raw voice audio persistence remains disabled
        }
    }

    fun exportEncryptedBackup(prefs: UserPreferences): String {
        val plain = JSONObject().apply {
            put("schema", "ahg.voicecontrol.android.v2")
            put("languageCode", prefs.languageCode)
            put("speechDialect", prefs.speechDialect)
            put("voicePersona", prefs.voicePersona)
            put("speechRate", prefs.speechRate)
            put("ttsEnabled", prefs.ttsEnabled)
            put("wakeWord", prefs.wakeWord)
            put("requireConfirmCalls", prefs.requireConfirmCalls)
            put("requireConfirmSms", prefs.requireConfirmSms)
        }.toString()
        return JSONObject().apply {
            put("format", "AHG_KEYSTORE_AES256_GCM")
            put("payload", encryptSensitive(plain))
        }.toString(2)
    }

    suspend fun clearAllPreferences() {
        context.dataStore.edit { it.clear() }
    }
}
