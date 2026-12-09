package com.ahg.voicecontrol.ui.components

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ahg.voicecontrol.ui.theme.ChampagneGold
import com.ahg.voicecontrol.ui.theme.DeepViolet
import com.ahg.voicecontrol.ui.theme.EmeraldLive
import com.ahg.voicecontrol.ui.theme.LiquidGlassBorder
import com.ahg.voicecontrol.ui.theme.NeonPurple
import com.ahg.voicecontrol.ui.theme.ObsidianElevated
import com.ahg.voicecontrol.ui.theme.ObsidianSurface
import com.ahg.voicecontrol.ui.theme.RoyalViolet
import com.ahg.voicecontrol.ui.theme.TextPrimary
import com.ahg.voicecontrol.ui.theme.TextSecondary
import kotlin.math.abs
import kotlin.math.sin

/**
 * Frosted Liquid Glass Card with specular rim and subtle Neon Purple ambient glow.
 */
@Composable
fun LiquidGlassCard(
    modifier: Modifier = Modifier,
    glowAccent: Color = RoyalViolet,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        color = ObsidianSurface.copy(alpha = 0.86f),
        border = BorderStroke(
            width = 1.dp,
            brush = Brush.linearGradient(
                listOf(
                    Color.White.copy(alpha = 0.16f),
                    glowAccent.copy(alpha = 0.22f),
                    LiquidGlassBorder
                )
            )
        ),
        shadowElevation = 12.dp
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            content = content
        )
    }
}

/**
 * Dynamic Island-inspired top capsule showing live microphone state,
 * kill-switch lock, wake word, and last intent tag with smooth spring expansion.
 */
@Composable
fun DynamicIslandStatusCapsule(
    isListening: Boolean,
    micKillSwitch: Boolean,
    awaitingConfirmation: Boolean,
    wakeWord: String,
    activeLabel: String
) {
    val expandedWidth by animateDpAsState(
        targetValue = if (isListening || awaitingConfirmation) 320.dp else 246.dp,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow),
        label = "islandWidth"
    )
    val dotColor = when {
        micKillSwitch -> Color(0xFFEF4444)
        isListening -> EmeraldLive
        awaitingConfirmation -> ChampagneGold
        else -> NeonPurple
    }

    Box(
        modifier = Modifier.fillMaxWidth(),
        contentAlignment = Alignment.Center
    ) {
        Row(
            modifier = Modifier
                .width(expandedWidth)
                .clip(RoundedCornerShape(999.dp))
                .background(Color(0xFF0A0A12))
                .border(
                    1.dp,
                    Brush.horizontalGradient(listOf(dotColor.copy(alpha = 0.65f), LiquidGlassBorder)),
                    RoundedCornerShape(999.dp)
                )
                .padding(horizontal = 14.dp, vertical = 9.dp)
                .animateContentSize(spring(stiffness = Spring.StiffnessMediumLow)),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(9.dp)
                        .clip(CircleShape)
                        .background(dotColor)
                )
                Text(
                    text = when {
                        micKillSwitch -> "الميكروفون مقفل"
                        isListening -> "استماع محلي مباشر"
                        awaitingConfirmation -> "تأكيد أمني مطلوب"
                        else -> "AHG · $wakeWord"
                    },
                    color = TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
            Text(
                text = activeLabel,
                color = ChampagneGold,
                fontSize = 11.sp,
                maxLines = 1
            )
        }
    }
}

/**
 * Interactive 3D glowing Voice Orb with rotating Neon Purple energy rings and haptic press.
 */
@Composable
fun VoiceOrb3D(
    isListening: Boolean,
    micKillSwitch: Boolean,
    rmsDb: Float,
    onClick: () -> Unit
) {
    val haptics = LocalHapticFeedback.current
    val normalizedRms = ((rmsDb + 2f).coerceIn(0f, 12f)) / 12f
    val targetScale = when {
        micKillSwitch -> 0.94f
        isListening -> 1.06f + (normalizedRms * 0.14f)
        else -> 1f
    }
    val orbScale by animateFloatAsState(
        targetValue = targetScale,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium),
        label = "orbScale"
    )

    val infinite = rememberInfiniteTransition(label = "orbOrbit")
    val angle by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(4500, easing = LinearEasing)),
        label = "orbRotation"
    )

    Box(
        modifier = Modifier
            .size((156 * orbScale).dp)
            .clip(CircleShape)
            .clickable {
                haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                onClick()
            },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val radius = size.minDimension / 2f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        if (isListening) NeonPurple.copy(alpha = 0.55f) else RoyalViolet.copy(alpha = 0.25f),
                        Color.Transparent
                    )
                ),
                radius = radius
            )
            rotate(if (isListening) angle else angle * 0.2f) {
                drawCircle(
                    brush = Brush.sweepGradient(
                        listOf(
                            NeonPurple,
                            ChampagneGold,
                            DeepViolet,
                            Color.Transparent,
                            NeonPurple
                        )
                    ),
                    radius = radius * 0.82f,
                    style = Stroke(width = 4.dp.toPx(), cap = StrokeCap.Round)
                )
            }
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFF3B1D7A),
                        ObsidianElevated,
                        Color(0xFF07070D)
                    ),
                    center = Offset(size.width * 0.38f, size.height * 0.34f),
                    radius = radius * 0.78f
                ),
                radius = radius * 0.72f
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(
                imageVector = when {
                    micKillSwitch -> Icons.Default.Lock
                    isListening -> Icons.Default.Mic
                    else -> Icons.Default.MicOff
                },
                contentDescription = "المساعد الصوتي",
                tint = if (micKillSwitch) Color(0xFFFCA5A5) else if (isListening) Color.White else ChampagneGold,
                modifier = Modifier.size(38.dp)
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = when {
                    micKillSwitch -> "مقفل"
                    isListening -> "يستمع"
                    else -> "تحدث"
                },
                color = TextPrimary,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium
            )
        }
    }
}

/**
 * Dual Real-Time Audio Waveform + 20-Band Digital Sound Spectrum.
 */
@Composable
fun DigitalSoundSpectrum(rmsDb: Float, isListening: Boolean) {
    val level = ((rmsDb + 2f).coerceIn(0f, 12f)) / 12f
    val infinite = rememberInfiniteTransition(label = "spectrumPhase")
    val phase by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 6.28318f,
        animationSpec = infiniteRepeatable(tween(1400, easing = LinearEasing), RepeatMode.Restart),
        label = "phase"
    )

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(34.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xFF07070D))
        ) {
            val path = Path()
            val midY = size.height / 2f
            val amplitude = if (isListening) (6f + level * 12f) else 2.5f
            for (x in 0..size.width.toInt() step 4) {
                val normX = x / size.width
                val y = midY + sin(normX * 14f + phase) * amplitude * sin(normX * 3.14159f)
                if (x == 0) path.moveTo(0f, y) else path.lineTo(x.toFloat(), y)
            }
            drawPath(
                path = path,
                brush = Brush.horizontalGradient(listOf(RoyalViolet, NeonPurple, ChampagneGold)),
                style = Stroke(width = 2.4.dp.toPx(), cap = StrokeCap.Round)
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(34.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.Bottom
        ) {
            for (i in 0 until 20) {
                val factor = if (isListening) {
                    (0.28f + 0.72f * (0.4f + level * 0.6f) * abs(sin((i + 1) * 0.55f + phase))).coerceIn(0.18f, 1f)
                } else {
                    0.18f
                }
                Box(
                    modifier = Modifier
                        .width(5.dp)
                        .height((32 * factor).dp)
                        .background(
                            Brush.verticalGradient(listOf(ChampagneGold, NeonPurple, RoyalViolet)),
                            RoundedCornerShape(4.dp)
                        )
                )
            }
        }
    }
}
