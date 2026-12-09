package com.ahg.voicecontrol.commands

enum class VoiceIntent {
    OPEN_CAMERA,
    CAPTURE_PHOTO,
    OPEN_GALLERY,
    OPEN_CALCULATOR,
    OPEN_CONTACTS,
    OPEN_DIALER,
    OPEN_WHATSAPP,
    OPEN_YOUTUBE,
    OPEN_SETTINGS,
    OPEN_WIFI_SETTINGS,
    OPEN_BLUETOOTH_SETTINGS,
    OPEN_MOBILE_DATA_SETTINGS,
    OPEN_HOTSPOT_SETTINGS,
    OPEN_AIRPLANE_SETTINGS,
    OPEN_BATTERY_SETTINGS,
    OPEN_DISPLAY_SETTINGS,
    OPEN_SECURITY_SETTINGS,
    OPEN_APP_SETTINGS,
    VOLUME_UP,
    VOLUME_DOWN,
    VOLUME_MUTE,
    VOLUME_UNMUTE,
    MEDIA_VOLUME_UP,
    MEDIA_VOLUME_DOWN,
    FLASHLIGHT_ON,
    FLASHLIGHT_OFF,
    BRIGHTNESS_UP,
    BRIGHTNESS_DOWN,
    BRIGHTNESS_LOW,
    DND_ON,
    DND_OFF,
    OPEN_APP,
    OPEN_RECENT_APPS,
    GO_HOME,
    OPEN_NOTIFICATIONS,
    MEDIA_PLAY,
    MEDIA_PAUSE,
    MEDIA_NEXT,
    MEDIA_PREVIOUS,
    CALL_CONTACT,
    COMPOSE_MESSAGE,
    OPEN_CHAT,
    QUERY_TIME,
    QUERY_DATE,
    QUERY_BATTERY,
    QUERY_STORAGE,
    QUERY_DEVICE_INFO,
    CUSTOM_MACRO,
    CONFIRM_YES,
    CONFIRM_NO,
    EMERGENCY_STOP,
    UNKNOWN
}

data class ParsedVoiceStep(
    val rawSegment: String,
    val intent: VoiceIntent,
    val target: String? = null,
    val messageBody: String? = null,
    val requiresConfirmation: Boolean = false,
    val requiredPermission: String? = null,
    val customMacroId: Long? = null
)

data class AssistantSessionContext(
    val lastOpenedAppName: String? = null,
    val lastOpenedPackage: String? = null,
    val pendingStep: ParsedVoiceStep? = null,
    val remainingQueue: List<ParsedVoiceStep> = emptyList()
)

data class CommandExecutionResult(
    val success: Boolean,
    val awaitingConfirmation: Boolean = false,
    val emergencyStopped: Boolean = false,
    val spokenResponse: String,
    val executedIntents: List<VoiceIntent> = emptyList(),
    val intentTrace: List<String> = emptyList(),
    val updatedContext: AssistantSessionContext
)
