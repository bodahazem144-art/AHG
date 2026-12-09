package com.ahg.voicecontrol

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.ahg.voicecontrol.ui.screens.AhgRootScreen
import com.ahg.voicecontrol.ui.theme.AhgLuxuryTheme
import org.junit.Rule
import org.junit.Test

class VoiceAssistantUiTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun rendersAssistantAndEmergencyStopControls() {
        composeTestRule.setContent {
            AhgLuxuryTheme {
                AhgRootScreen(
                    isListening = false,
                    onDeviceAvailable = true,
                    recognizedText = "",
                    assistantReply = "جاهز",
                    awaitingConfirmation = false,
                    history = emptyList(),
                    permissions = emptyList(),
                    onToggleMic = {},
                    onSubmitTextCommand = {},
                    onEmergencyStop = {},
                    onOpenOfflineSettings = {}
                )
            }
        }
        composeTestRule.onNodeWithText("AHG VOICE CONTROL").assertIsDisplayed()
        composeTestRule.onNodeWithText("إيقاف طوارئ").assertIsDisplayed()
    }
}
