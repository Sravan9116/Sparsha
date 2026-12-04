package com.sparsha.app.ui.components

import android.animation.ValueAnimator
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.PastelLavenderGlow
import com.sparsha.app.ui.theme.PastelTealGlow
import com.sparsha.app.ui.theme.WarmIvory

@Composable
fun GlowingOrb(
    isListening: Boolean,
    size: Dp = 188.dp,
    onClick: (() -> Unit)? = null,
    contentDescriptionText: String = "Voice orb",
) {
    val animatorsEnabled = ValueAnimator.areAnimatorsEnabled()
    val transition = rememberInfiniteTransition(label = "orbPulse")
    val animatedScale by transition.animateFloat(
        initialValue = 1.0f,
        targetValue = if (isListening) 1.09f else 1.035f,
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = if (isListening) 900 else 2800,
                easing = FastOutSlowInEasing,
            ),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "scale",
    )
    val scale = if (animatorsEnabled) animatedScale else 1.0f

    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .semantics { contentDescription = contentDescriptionText }
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
    ) {
        Canvas(modifier = Modifier.size(size)) {
            val radius = (this.size.minDimension / 2f) * (0.80f * scale)
            val center = Offset(this.size.width / 2f, this.size.height / 2f)

            // Outer ambient pastel glow
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        DustyRose.copy(alpha = if (isListening) 0.55f else 0.35f),
                        PastelTealGlow.copy(alpha = 0.20f),
                        Color.Transparent,
                    ),
                    center = center,
                    radius = radius * 1.28f,
                ),
                radius = radius * 1.28f,
                center = center,
            )

            // Iridescent glass orb body
            drawCircle(
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFFF6DCE8),
                        DustyRose,
                        PastelLavenderGlow,
                        PastelTealGlow,
                    ),
                    start = Offset(center.x - radius, center.y - radius),
                    end = Offset(center.x + radius, center.y + radius),
                ),
                radius = radius,
                center = center,
            )

            // Glass specular highlight
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.85f),
                        Color.White.copy(alpha = 0.0f),
                    ),
                    center = Offset(center.x - radius * 0.32f, center.y - radius * 0.36f),
                    radius = radius * 0.58f,
                ),
                radius = radius,
                center = center,
            )
        }

        if (onClick != null) {
            Surface(
                shape = CircleShape,
                color = WarmIvory.copy(alpha = 0.72f),
                modifier = Modifier.size(56.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = if (isListening) Icons.Rounded.Stop else Icons.Rounded.Mic,
                        contentDescription = contentDescriptionText,
                        tint = DeepBurgundy,
                        modifier = Modifier.size(28.dp),
                    )
                }
            }
        }
    }
}
