package com.ahg.voicecontrol.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.StopCircle
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ahg.voicecontrol.database.CommandHistoryEntity
import com.ahg.voicecontrol.permissions.PermissionDescriptor
import com.ahg.voicecontrol.settings.VoicePersona
import com.ahg.voicecontrol.ui.components.DigitalSoundSpectrum
import com.ahg.voicecontrol.ui.components.DynamicIslandStatusCapsule
import com.ahg.voicecontrol.ui.components.LiquidGlassCard
import com.ahg.voicecontrol.ui.components.VoiceOrb3D
import com.ahg.voicecontrol.ui.theme.ChampagneGold
import com.ahg.voicecontrol.ui.theme.NeonPurple
import com.ahg.voicecontrol.ui.theme.ObsidianBlack
import com.ahg.voicecontrol.ui.theme.ObsidianSurface
import com.ahg.voicecontrol.ui.theme.RoyalViolet
import com.ahg.voicecontrol.ui.theme.TextPrimary
import com.ahg.voicecontrol.ui.theme.TextSecondary

enum class AppScreenTab(val titleAr: String) {
    ASSISTANT("المساعد"),
    HISTORY("السجل"),
    PERMISSIONS("الصلاحيات"),
    SECURITY("الأمان")
}

@Composable
fun AhgRootScreen(
    isListening: Boolean,
    rmsDb: Float = 0f,
    continuousServiceEnabled: Boolean = false,
    micKillSwitch: Boolean = false,
    voicePersona: String = VoicePersona.EXECUTIVE.id,
    speechRate: Float = 1.0f,
    speechDialect: String = "ar-EG",
    wakeWord: String = "يا AHG",
    onDeviceAvailable: Boolean,
    recognizedText: String,
    assistantReply: String,
    intentTrace: String = "",
    awaitingConfirmation: Boolean,
    history: List<CommandHistoryEntity>,
    permissions: List<PermissionDescriptor>,
    onToggleMic: () -> Unit,
    onToggleMicKillSwitch: () -> Unit = {},
    onToggleContinuousService: () -> Unit = {},
    onSelectPersona: (String) -> Unit = {},
    onChangeSpeechRate: (Float) -> Unit = {},
    onSelectDialect: (String) -> Unit = {},
    onSubmitTextCommand: (String) -> Unit,
    onEmergencyStop: () -> Unit,
    onOpenOfflineSettings: () -> Unit
) {
    var activeTab by remember { mutableStateOf(AppScreenTab.ASSISTANT) }
    var textCommand by remember { mutableStateOf("") }
    val haptics = LocalHapticFeedback.current

    Scaffold(
        containerColor = ObsidianBlack,
        bottomBar = {
            NavigationBar(containerColor = ObsidianSurface.copy(alpha = 0.94f)) {
                AppScreenTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = activeTab == tab,
                        onClick = {
                            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            activeTab = tab
                        },
                        icon = {
                            Icon(
                                imageVector = when (tab) {
                                    AppScreenTab.ASSISTANT -> Icons.Default.Mic
                                    AppScreenTab.HISTORY -> Icons.Default.History
                                    AppScreenTab.PERMISSIONS -> Icons.Default.Tune
                                    AppScreenTab.SECURITY -> Icons.Default.Shield
                                },
                                contentDescription = tab.titleAr
                            )
                        },
                        label = { Text(tab.titleAr, fontSize = 11.sp) }
                    )
                }
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            DynamicIslandStatusCapsule(
                isListening = isListening,
                micKillSwitch = micKillSwitch,
                awaitingConfirmation = awaitingConfirmation,
                wakeWord = wakeWord,
                activeLabel = if (onDeviceAvailable) "محلي 100%" else "يتطلب حزمة Offline"
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("AHG VOICE CONTROL", color = TextPrimary, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text("Digital Glass · Android Native Engine", color = NeonPurple, fontSize = 11.sp)
                }
                OutlinedButton(
                    onClick = {
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                        onEmergencyStop()
                    },
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFFCA5A5))
                ) {
                    Icon(Icons.Default.StopCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.size(6.dp))
                    Text("إيقاف طوارئ", fontSize = 12.sp)
                }
            }

            AnimatedContent(
                targetState = activeTab,
                transitionSpec = { fadeIn() togetherWith fadeOut() },
                label = "screenTransition"
            ) { tab ->
                when (tab) {
                    AppScreenTab.ASSISTANT -> {
                        Column(
                            modifier = Modifier.verticalScroll(rememberScrollState()),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            LiquidGlassCard {
                                Column(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    VoiceOrb3D(
                                        isListening = isListening,
                                        micKillSwitch = micKillSwitch,
                                        rmsDb = rmsDb,
                                        onClick = onToggleMic
                                    )
                                    DigitalSoundSpectrum(rmsDb = rmsDb, isListening = isListening)
                                }
                            }

                            if (awaitingConfirmation) {
                                LiquidGlassCard(glowAccent = ChampagneGold) {
                                    Text(assistantReply, color = ChampagneGold, fontWeight = FontWeight.SemiBold)
                                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Button(onClick = { onSubmitTextCommand("نعم") }) { Text("نعم") }
                                        OutlinedButton(onClick = { onSubmitTextCommand("لا") }) { Text("لا") }
                                    }
                                }
                            }

                            LiquidGlassCard {
                                Text("النص المتعرف عليه", color = TextSecondary, fontSize = 12.sp)
                                Text(recognizedText.ifBlank { "قل: \"يا AHG افتح الكاميرا\"" }, color = TextPrimary)
                                Spacer(Modifier.height(2.dp))
                                Text("نتيجة التنفيذ الفوري", color = TextSecondary, fontSize = 12.sp)
                                Text(assistantReply, color = ChampagneGold)
                                if (intentTrace.isNotBlank()) {
                                    Text(intentTrace, color = TextSecondary, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedTextField(
                                    value = textCommand,
                                    onValueChange = { textCommand = it },
                                    modifier = Modifier.weight(1f),
                                    placeholder = { Text("مثال: يا AHG افتح الكاميرا") },
                                    singleLine = true,
                                    shape = RoundedCornerShape(16.dp)
                                )
                                Button(
                                    onClick = {
                                        if (textCommand.isNotBlank()) {
                                            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                            onSubmitTextCommand(textCommand)
                                            textCommand = ""
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = RoyalViolet),
                                    shape = RoundedCornerShape(16.dp)
                                ) {
                                    Text("تنفيذ")
                                }
                            }

                            // Assistant Persona, Speech Rate & Mic Controls
                            LiquidGlassCard {
                                Text("الشخصية الصوتية وسرعة الكلام", color = ChampagneGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    VoicePersona.entries.forEach { persona ->
                                        FilterChip(
                                            selected = voicePersona == persona.id,
                                            onClick = { onSelectPersona(persona.id) },
                                            label = { Text(persona.labelAr, fontSize = 11.sp) }
                                        )
                                    }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    listOf("ar-EG" to "مصري", "ar-SA" to "فصحى", "en-US" to "English").forEach { (code, label) ->
                                        FilterChip(
                                            selected = speechDialect == code,
                                            onClick = { onSelectDialect(code) },
                                            label = { Text(label, fontSize = 11.sp) }
                                        )
                                    }
                                }
                                Text("سرعة النطق: ${"%.2f".format(speechRate)}x", color = TextSecondary, fontSize = 12.sp)
                                Slider(
                                    value = speechRate,
                                    onValueChange = onChangeSpeechRate,
                                    valueRange = 0.75f..1.5f
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(Modifier.weight(1f)) {
                                        Text("خدمة كلمة التنبيه (يا AHG)", color = TextPrimary, fontSize = 13.sp)
                                        Text("تعمل بإشعار دائم واضح في الخلفية", color = TextSecondary, fontSize = 11.sp)
                                    }
                                    Switch(
                                        checked = continuousServiceEnabled && !micKillSwitch,
                                        enabled = !micKillSwitch,
                                        onCheckedChange = { onToggleContinuousService() }
                                    )
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(Modifier.weight(1f)) {
                                        Text("مفتاح إيقاف الميكروفون (Kill Switch)", color = Color(0xFFFCA5A5), fontSize = 13.sp)
                                        Text("يقفل الاستماع الفوري والخلفي تماماً", color = TextSecondary, fontSize = 11.sp)
                                    }
                                    Switch(checked = micKillSwitch, onCheckedChange = { onToggleMicKillSwitch() })
                                }
                            }

                            if (!onDeviceAvailable) {
                                OutlinedButton(onClick = onOpenOfflineSettings, modifier = Modifier.fillMaxWidth()) {
                                    Icon(Icons.Default.GraphicEq, contentDescription = null)
                                    Spacer(Modifier.size(6.dp))
                                    Text("تثبيت حزمة التعرف الصوتي العربية بدون إنترنت")
                                }
                            }
                        }
                    }

                    AppScreenTab.HISTORY -> {
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(history) { row ->
                                LiquidGlassCard {
                                    Text(row.utterance, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                                    Text("${row.status} · ${row.responseText}", color = TextSecondary, fontSize = 12.sp)
                                }
                            }
                        }
                    }

                    AppScreenTab.PERMISSIONS -> {
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(permissions) { perm ->
                                LiquidGlassCard {
                                    Text("${perm.titleAr} — ${if (perm.isGranted) "مفعلة" else "غير مفعلة"}", color = ChampagneGold, fontWeight = FontWeight.Bold)
                                    Text(perm.rationaleAr, color = TextSecondary, fontSize = 12.sp)
                                }
                            }
                        }
                    }

                    AppScreenTab.SECURITY -> {
                        LiquidGlassCard {
                            Text("نظام الحماية الرقمي — AHG VOICE CONTROL", color = ChampagneGold, fontWeight = FontWeight.Bold)
                            Text("• تشفير التفضيلات الحساسة والنسخ الاحتياطي عبر Android Keystore AES-256-GCM.", color = TextPrimary, fontSize = 13.sp)
                            Text("• منع تخزين أي تسجيلات صوتية سراً أو دون موافقة صريحة.", color = TextPrimary, fontSize = 13.sp)
                            Text("• تنقية المدخلات الصوتية وحجب أوامر تجاوز القفل أو Root أو التجسس.", color = TextPrimary, fontSize = 13.sp)
                            Text("• بدون صلاحية INTERNET وبملف network_security_config يمنع الاتصال غير المشفر.", color = TextPrimary, fontSize = 13.sp)
                            Text("• تحذير بشفافية: لا توجد حماية 100% عند ترك الهاتف مفتوحاً أمام الغير أثناء تفعيل الميكروفون.", color = TextSecondary, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}
