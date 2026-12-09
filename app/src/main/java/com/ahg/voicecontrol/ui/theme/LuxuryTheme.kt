package com.ahg.voicecontrol.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily

val ObsidianBlack = Color(0xFF050508)
val ObsidianSurface = Color(0xFF100F1C)
val ObsidianElevated = Color(0xFF17162A)
val LiquidGlassBorder = Color(0x24FFFFFF)
val RoyalViolet = Color(0xFF7C3AED)
val NeonPurple = Color(0xFFA855F7)
val DeepViolet = Color(0xFF4C1D95)
val ChampagneGold = Color(0xFFD4AF37)
val EmeraldLive = Color(0xFF34D399)
val TextPrimary = Color(0xFFF6F5FA)
val TextSecondary = Color(0xFFA9A5BD)

private val DigitalGlassScheme = darkColorScheme(
    primary = RoyalViolet,
    secondary = ChampagneGold,
    tertiary = NeonPurple,
    background = ObsidianBlack,
    surface = ObsidianSurface,
    surfaceVariant = ObsidianElevated,
    onPrimary = Color.White,
    onSecondary = Color.Black,
    onBackground = TextPrimary,
    onSurface = TextPrimary,
    onSurfaceVariant = TextSecondary
)

// Native OS system font only — zero external fonts
private val SystemTypography = Typography().let { base ->
    base.copy(
        displayLarge = base.displayLarge.copy(fontFamily = FontFamily.Default),
        headlineMedium = base.headlineMedium.copy(fontFamily = FontFamily.Default),
        titleLarge = base.titleLarge.copy(fontFamily = FontFamily.Default),
        bodyLarge = base.bodyLarge.copy(fontFamily = FontFamily.Default),
        bodyMedium = base.bodyMedium.copy(fontFamily = FontFamily.Default),
        labelLarge = base.labelLarge.copy(fontFamily = FontFamily.Default)
    )
}

@Composable
fun AhgLuxuryTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DigitalGlassScheme,
        typography = SystemTypography,
        content = content
    )
}
