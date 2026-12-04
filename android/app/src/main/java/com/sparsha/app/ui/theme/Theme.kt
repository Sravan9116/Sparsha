package com.sparsha.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val WarmIvory = Color(0xFFFAF7F2)
val MochaCream = Color(0xFFE8DCC6)
val DeepBurgundy = Color(0xFF722F37)
val WarmTaupe = Color(0xFF8B7765)
val DustyRose = Color(0xFFD9A5A5)
val SoftSage = Color(0xFFA8B5A0)
val EspressoCharcoal = Color(0xFF302A29)
val CosmicLatte = Color(0xFFB7A89A)
val PastelTealGlow = Color(0xFF9BD4D0)
val PastelLavenderGlow = Color(0xFFC7B8E8)
val FrostedWhite = Color(0xCCFFFFFF)

private val SparshaColorScheme = lightColorScheme(
    primary = DeepBurgundy,
    onPrimary = WarmIvory,
    secondary = DustyRose,
    onSecondary = EspressoCharcoal,
    tertiary = SoftSage,
    onTertiary = EspressoCharcoal,
    background = WarmIvory,
    onBackground = EspressoCharcoal,
    surface = MochaCream,
    onSurface = EspressoCharcoal,
    surfaceVariant = FrostedWhite,
    onSurfaceVariant = EspressoCharcoal,
    outline = CosmicLatte,
)

@Composable
fun SparshaTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SparshaColorScheme,
        typography = Typography(),
        content = content,
    )
}
