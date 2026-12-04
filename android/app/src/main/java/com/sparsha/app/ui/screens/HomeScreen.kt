package com.sparsha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.components.GlowingOrb
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.FrostedWhite
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory
import com.sparsha.app.ui.viewmodel.SparshaUiState

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
    state: SparshaUiState,
    recognitionAvailable: Boolean,
    onToggleLanguage: (String) -> Unit,
    onOrbTap: () -> Unit,
    onTypeInstead: () -> Unit,
    onQuickChip: (String) -> Unit,
    onOpenSettings: () -> Unit,
) {
    val isTe = state.language == "te"

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        WarmIvory,
                        DustyRose.copy(alpha = 0.14f),
                        SoftSage.copy(alpha = 0.12f),
                        MochaCream.copy(alpha = 0.35f),
                    )
                )
            )
            .statusBarsPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            // Top bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text = if (isTe) "స్పర్శ" else "Sparsha",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        color = EspressoCharcoal,
                    )
                    Text(
                        text = if (isTe) "AI సహాయకుడు • ఆడియో సేవ్ కాదు" else "AI companion • No audio stored",
                        fontSize = 11.sp,
                        color = EspressoCharcoal.copy(alpha = 0.65f),
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = FrostedWhite,
                        border = BorderStroke(1.dp, CosmicLatte),
                    ) {
                        Row(modifier = Modifier.padding(4.dp)) {
                            listOf("en" to "English", "te" to "తెలుగు").forEach { (code, label) ->
                                val active = state.language == code
                                Surface(
                                    onClick = { onToggleLanguage(code) },
                                    shape = RoundedCornerShape(50),
                                    color = if (active) DeepBurgundy else Color.Transparent,
                                ) {
                                    Text(
                                        text = label,
                                        color = if (active) WarmIvory else EspressoCharcoal,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                                    )
                                }
                            }
                        }
                    }

                    Surface(
                        shape = CircleShape,
                        color = FrostedWhite,
                        border = BorderStroke(1.dp, CosmicLatte),
                    ) {
                        IconButton(onClick = onOpenSettings) {
                            Icon(
                                imageVector = Icons.Rounded.Settings,
                                contentDescription = "Settings",
                                tint = EspressoCharcoal,
                            )
                        }
                    }
                }
            }

            // Center hero orb
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(vertical = 12.dp),
            ) {
                Text(
                    text = if (isTe) "హాయ్, నేను వినడానికి సిద్ధంగా ఉన్నాను." else "Hey, I'm here to listen.",
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Bold,
                    color = EspressoCharcoal,
                    textAlign = TextAlign.Center,
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = if (isTe) {
                        "ఈ రోజు మీకు ఎలా అనిపిస్తుందో చెప్పండి—అడగకుండా సలహాలు ఇవ్వను."
                    } else {
                        "Share how your day feels—no unsolicited advice, no pressure."
                    },
                    fontSize = 14.sp,
                    color = EspressoCharcoal.copy(alpha = 0.78f),
                    textAlign = TextAlign.Center,
                )

                Spacer(modifier = Modifier.height(28.dp))

                GlowingOrb(
                    isListening = state.isListening,
                    size = 190.dp,
                    onClick = onOrbTap,
                    contentDescriptionText = if (isTe) "మాట్లాడటానికి నొక్కండి" else "Tap orb to speak",
                )

                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = if (isTe) "మాట్లాడటానికి గోళాన్ని నొక్కండి" else "Tap the orb to speak",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = DeepBurgundy,
                )

                if (!recognitionAvailable) {
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = if (isTe) {
                            "ఈ ఫోన్‌లో వాయిస్ అందుబాటులో లేదు—టైప్ చేయండి."
                        } else {
                            "Voice recognition unavailable—text input is ready."
                        },
                        fontSize = 12.sp,
                        color = EspressoCharcoal.copy(alpha = 0.75f),
                        textAlign = TextAlign.Center,
                    )
                }

                Spacer(modifier = Modifier.height(20.dp))

                OutlinedButton(
                    onClick = onTypeInstead,
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, CosmicLatte),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Keyboard,
                        contentDescription = null,
                        tint = DeepBurgundy,
                        modifier = Modifier.padding(end = 6.dp),
                    )
                    Text(
                        text = if (isTe) "టైప్ చేయండి" else "Type instead",
                        color = EspressoCharcoal,
                        fontWeight = FontWeight.SemiBold,
                    )
                }

                Spacer(modifier = Modifier.height(20.dp))

                val chips = if (isTe) {
                    listOf(
                        "వినండి చాలు" to "నా బాధ చెప్పుకోవాలి, సలహా వద్దు",
                        "నవ్వించు" to "ఒక సరదా జోక్ చెప్పు",
                        "సలహా కావాలి" to "నాకు సలహా కావాలి",
                    )
                } else {
                    listOf(
                        "Just listen" to "I just want to vent",
                        "Make me laugh" to "Tell me something funny",
                        "I need advice" to "I need advice",
                    )
                }

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    chips.filter { (label, _) ->
                        state.humorEnabled || (!label.contains("laugh") && !label.contains("నవ్వించు"))
                    }.forEach { (label, prompt) ->
                        AssistChip(
                            onClick = { onQuickChip(prompt) },
                            label = { Text(label, color = EspressoCharcoal, fontWeight = FontWeight.SemiBold) },
                            shape = RoundedCornerShape(50),
                            colors = AssistChipDefaults.assistChipColors(containerColor = FrostedWhite),
                            border = BorderStroke(1.dp, CosmicLatte),
                        )
                    }
                }
            }

            Text(
                text = if (isTe) "తెలుగు & ఇంగ్లీష్ • మీ ఆలోచనలకు సురక్షిత చోటు" else "English & Telugu • Thoughtful AI Companion",
                fontSize = 11.sp,
                color = EspressoCharcoal.copy(alpha = 0.6f),
            )
        }
    }
}
