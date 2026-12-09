package com.ahg.voicecontrol

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.ahg.voicecontrol.commands.AssistantSessionContext
import com.ahg.voicecontrol.database.CommandHistoryEntity
import com.ahg.voicecontrol.database.SecurityAuditEntity
import com.ahg.voicecontrol.services.ContinuousVoiceService
import com.ahg.voicecontrol.settings.UserPreferences
import com.ahg.voicecontrol.ui.screens.AhgRootScreen
import com.ahg.voicecontrol.ui.theme.AhgLuxuryTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private var pendingStartListening = false

    private val micPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted && pendingStartListening) {
            pendingStartListening = false
            startVoiceCapture("ar-EG")
        }
    }

    private var onRecognizedCallback: ((String, Boolean) -> Unit)? = null

    private fun startVoiceCapture(dialectTag: String) {
        val app = application as AhgVoiceApp
        app.container.speechEngine.startListening(dialectTag) { text ->
            onRecognizedCallback?.invoke(text, true)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val app = application as AhgVoiceApp
        val container = app.container

        setContent {
            AhgLuxuryTheme {
                val speechState by container.speechEngine.state.collectAsState()
                val history by container.dao.observeHistory().collectAsState(initial = emptyList())
                val prefs by container.settingsStore.preferencesFlow.collectAsState(
                    initial = UserPreferences()
                )

                LaunchedEffect(prefs.speechDialect, prefs.voicePersona, prefs.speechRate) {
                    container.ttsEngine.configureVoice(
                        dialectTag = prefs.speechDialect,
                        persona = prefs.voicePersona,
                        rate = prefs.speechRate
                    )
                }

                var sessionContext by remember { mutableStateOf(AssistantSessionContext()) }
                var recognizedText by remember { mutableStateOf("") }
                var assistantReply by remember { mutableStateOf("قل: \"يا AHG افتح الكاميرا\" للتنفيذ الفوري.") }
                var lastIntentTrace by remember { mutableStateOf("") }

                val executeUtterance: (String, Boolean) -> Unit = { rawText, fromMic ->
                    recognizedText = rawText
                    val result = container.commandDispatcher.dispatch(
                        rawUtterance = rawText,
                        context = sessionContext,
                        customWakeWord = prefs.wakeWord,
                        fromBackgroundService = false,
                        micKillSwitchActive = prefs.micKillSwitch,
                        triggeredByMicrophone = fromMic,
                        onSecurityLog = { severity, detail ->
                            lifecycleScope.launch {
                                container.dao.insertSecurityLog(
                                    SecurityAuditEntity(severity = severity, description = detail)
                                )
                            }
                        }
                    )
                    sessionContext = result.updatedContext
                    assistantReply = container.ttsEngine.formatResponseForPersona(result.spokenResponse)
                    lastIntentTrace = result.intentTrace.joinToString(" | ")
                    container.ttsEngine.speak(result.spokenResponse, prefs.ttsEnabled)
                    lifecycleScope.launch {
                        container.dao.insertHistory(
                            CommandHistoryEntity(
                                utterance = container.securityGuard.redactSensitiveHistory(rawText),
                                intentsSummary = result.executedIntents.joinToString(","),
                                status = if (result.awaitingConfirmation) "AWAITING_CONFIRM" else if (result.success) "EXECUTED" else "FAILED",
                                responseText = container.securityGuard.redactSensitiveHistory(assistantReply)
                            )
                        )
                    }
                }

                onRecognizedCallback = executeUtterance

                AhgRootScreen(
                    isListening = speechState.isListening,
                    rmsDb = speechState.rmsDb,
                    continuousServiceEnabled = prefs.continuousMode,
                    micKillSwitch = prefs.micKillSwitch,
                    voicePersona = prefs.voicePersona,
                    speechRate = prefs.speechRate,
                    speechDialect = prefs.speechDialect,
                    wakeWord = prefs.wakeWord,
                    onDeviceAvailable = speechState.onDeviceAvailable,
                    recognizedText = speechState.partialText.ifBlank { recognizedText },
                    assistantReply = speechState.lastErrorAr ?: assistantReply,
                    intentTrace = lastIntentTrace,
                    awaitingConfirmation = sessionContext.pendingStep != null,
                    history = history,
                    permissions = container.permissionManager.getAllDescriptors(),
                    onToggleMic = {
                        if (prefs.micKillSwitch) {
                            assistantReply = "مفتاح إيقاف الميكروفون مُفعّل؛ ألغِ القفل أولاً."
                        } else if (speechState.isListening) {
                            container.speechEngine.stopListening()
                        } else if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                            startVoiceCapture(prefs.speechDialect)
                        } else {
                            pendingStartListening = true
                            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        }
                    },
                    onToggleMicKillSwitch = {
                        val nextKill = !prefs.micKillSwitch
                        if (nextKill) {
                            container.speechEngine.stopListening()
                            startService(Intent(this, ContinuousVoiceService::class.java).apply {
                                action = ContinuousVoiceService.ACTION_STOP_IMMEDIATELY
                            })
                        }
                        lifecycleScope.launch {
                            container.settingsStore.updatePreferences {
                                it.copy(micKillSwitch = nextKill, continuousMode = if (nextKill) false else it.continuousMode)
                            }
                            container.dao.insertSecurityLog(
                                SecurityAuditEntity(
                                    severity = if (nextKill) "WARN" else "INFO",
                                    description = if (nextKill) "تم تفعيل مفتاح قفل الميكروفون الفوري" else "تم فتح قفل الميكروفون"
                                )
                            )
                        }
                    },
                    onToggleContinuousService = {
                        if (prefs.micKillSwitch) return@AhgRootScreen
                        val next = !prefs.continuousMode
                        lifecycleScope.launch {
                            container.settingsStore.updatePreferences { it.copy(continuousMode = next) }
                        }
                        if (next) {
                            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                val svc = Intent(this, ContinuousVoiceService::class.java).apply {
                                    putExtra(ContinuousVoiceService.EXTRA_WAKE_WORD, prefs.wakeWord)
                                }
                                ContextCompat.startForegroundService(this, svc)
                            } else {
                                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        } else {
                            startService(Intent(this, ContinuousVoiceService::class.java).apply {
                                action = ContinuousVoiceService.ACTION_STOP_IMMEDIATELY
                            })
                        }
                    },
                    onSelectPersona = { p ->
                        lifecycleScope.launch {
                            container.settingsStore.updatePreferences { it.copy(voicePersona = p) }
                        }
                    },
                    onChangeSpeechRate = { r ->
                        lifecycleScope.launch {
                            container.settingsStore.updatePreferences { it.copy(speechRate = r) }
                        }
                    },
                    onSelectDialect = { d ->
                        lifecycleScope.launch {
                            container.settingsStore.updatePreferences { it.copy(speechDialect = d) }
                        }
                    },
                    onSubmitTextCommand = { text -> executeUtterance(text, false) },
                    onEmergencyStop = {
                        container.speechEngine.stopListening()
                        container.ttsEngine.stop()
                        startService(Intent(this, ContinuousVoiceService::class.java).apply {
                            action = ContinuousVoiceService.ACTION_STOP_IMMEDIATELY
                        })
                        sessionContext = AssistantSessionContext()
                        assistantReply = "تم إيقاف الطوارئ وإلغاء العمليات المعلقة."
                    },
                    onOpenOfflineSettings = {
                        container.speechEngine.openOfflineSpeechSettings()
                    }
                )
            }
        }
    }

    override fun onDestroy() {
        val app = application as AhgVoiceApp
        app.container.speechEngine.stopListening()
        app.container.ttsEngine.shutdown()
        super.onDestroy()
    }
}
