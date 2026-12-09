package com.ahg.voicecontrol.services

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import com.ahg.voicecontrol.AhgVoiceApp
import com.ahg.voicecontrol.MainActivity
import com.ahg.voicecontrol.R
import com.ahg.voicecontrol.commands.AssistantSessionContext
import com.ahg.voicecontrol.database.CommandHistoryEntity
import com.ahg.voicecontrol.voice.speech.OfflineSpeechEngine
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Optional Foreground Voice Service with local wake-word detection ("يا AHG").
 * Executes recognized commands immediately using real Android Intents without requiring button taps.
 * Respects Android background activity launch restrictions via SYSTEM_ALERT_WINDOW or PendingIntent fallback.
 */
class ContinuousVoiceService : Service() {

    companion object {
        const val CHANNEL_ID = "ahg_continuous_voice_channel"
        const val NOTIFICATION_ID = 4102
        const val ACTION_STOP_IMMEDIATELY = "com.ahg.voicecontrol.ACTION_STOP_IMMEDIATELY"
        const val EXTRA_WAKE_WORD = "extra_wake_word"
    }

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val mainHandler = Handler(Looper.getMainLooper())
    private var speechEngine: OfflineSpeechEngine? = null
    private var sessionContext = AssistantSessionContext()
    private var wakeWord: String = "يا AHG"
    private var isActive = false

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP_IMMEDIATELY) {
            stopEverything()
            return START_NOT_STICKY
        }

        wakeWord = intent?.getStringExtra(EXTRA_WAKE_WORD) ?: "يا AHG"
        createNotificationChannel()
        val notification = buildNotification("في انتظار كلمة التنبيه \"$wakeWord\" محلياً...")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (!isActive) {
            isActive = true
            speechEngine = OfflineSpeechEngine(applicationContext)
            scheduleNextListenLoop()
        }
        return START_NOT_STICKY
    }

    private fun scheduleNextListenLoop() {
        if (!isActive) return
        mainHandler.postDelayed({
            if (!isActive) return@postDelayed
            speechEngine?.startListening("ar-EG") { recognized ->
                handleRecognizedSpeech(recognized)
                scheduleNextListenLoop()
            }
        }, 350L)
    }

    private fun handleRecognizedSpeech(utterance: String) {
        val app = application as AhgVoiceApp
        val parser = app.container.commandParser
        val (matchedWake, body) = parser.extractWakeWord(utterance, wakeWord)

        // Require wake word in background continuous mode to prevent unintended activations
        if (matchedWake == null && sessionContext.pendingStep == null) {
            return
        }
        if (body.isEmpty() && sessionContext.pendingStep == null) {
            app.container.ttsEngine.speak("تفضل، أسمعك.", enabled = true)
            return
        }

        val result = app.container.commandDispatcher.dispatch(
            rawUtterance = utterance,
            context = sessionContext,
            customWakeWord = wakeWord,
            fromBackgroundService = true,
            triggeredByMicrophone = true
        )
        sessionContext = result.updatedContext
        app.container.ttsEngine.speak(result.spokenResponse, enabled = true)

        updateNotification(result.spokenResponse)
        serviceScope.launch(Dispatchers.IO) {
            app.container.dao.insertHistory(
                CommandHistoryEntity(
                    utterance = app.container.securityGuard.redactSensitiveHistory(utterance),
                    intentsSummary = result.executedIntents.joinToString(","),
                    status = if (result.success) "EXECUTED" else "FAILED",
                    responseText = app.container.securityGuard.redactSensitiveHistory(result.spokenResponse)
                )
            )
        }

        if (result.emergencyStopped) {
            stopEverything()
        }
    }

    private fun stopEverything() {
        isActive = false
        mainHandler.removeCallbacksAndMessages(null)
        speechEngine?.stopListening()
        speechEngine = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun updateNotification(statusText: String) {
        val nm = getSystemService(NotificationManager::class.java)
        nm.notify(NOTIFICATION_ID, buildNotification(statusText))
    }

    private fun createNotificationChannel() {
        val nm = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.mic_service_channel_name),
            NotificationManager.IMPORTANCE_LOW
        )
        nm.createNotificationChannel(channel)
    }

    private fun buildNotification(bodyText: String): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE
        )
        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, ContinuousVoiceService::class.java).apply {
                action = ACTION_STOP_IMMEDIATELY
            },
            PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_mic_notification)
            .setContentTitle(getString(R.string.mic_service_notification_title))
            .setContentText(bodyText)
            .setOngoing(true)
            .setContentIntent(openIntent)
            .addAction(0, getString(R.string.action_emergency_stop), stopIntent)
            .build()
    }

    override fun onDestroy() {
        isActive = false
        mainHandler.removeCallbacksAndMessages(null)
        speechEngine?.stopListening()
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
