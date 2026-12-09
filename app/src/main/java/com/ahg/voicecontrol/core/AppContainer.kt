package com.ahg.voicecontrol.core

import android.content.Context
import com.ahg.voicecontrol.actions.AudioController
import com.ahg.voicecontrol.actions.CallsMessagesMediaController
import com.ahg.voicecontrol.actions.CameraExecutor
import com.ahg.voicecontrol.actions.CommandDispatcher
import com.ahg.voicecontrol.actions.ConnectivityAppsController
import com.ahg.voicecontrol.actions.DisplayTorchController
import com.ahg.voicecontrol.commands.CommandParser
import com.ahg.voicecontrol.database.AppDatabase
import com.ahg.voicecontrol.permissions.PermissionManager
import com.ahg.voicecontrol.security.CommandSecurityGuard
import com.ahg.voicecontrol.security.KeystoreVault
import com.ahg.voicecontrol.settings.SecureSettingsStore
import com.ahg.voicecontrol.voice.speech.OfflineSpeechEngine
import com.ahg.voicecontrol.voice.speech.VoiceTtsEngine

class AppContainer(context: Context) {
    val database = AppDatabase.getInstance(context)
    val dao = database.voiceControlDao()
    val keystoreVault = KeystoreVault()
    val settingsStore = SecureSettingsStore(context, keystoreVault)
    val permissionManager = PermissionManager(context)
    val speechEngine = OfflineSpeechEngine(context)
    val ttsEngine = VoiceTtsEngine(context)
    val commandParser = CommandParser()
    val securityGuard = CommandSecurityGuard()
    val cameraExecutor = CameraExecutor(context)
    val commandDispatcher = CommandDispatcher(
        parser = commandParser,
        securityGuard = securityGuard,
        permissionManager = permissionManager,
        audio = AudioController(context),
        displayTorch = DisplayTorchController(context),
        cameraExecutor = cameraExecutor,
        connectivityApps = ConnectivityAppsController(context),
        callsMedia = CallsMessagesMediaController(context)
    )
}
