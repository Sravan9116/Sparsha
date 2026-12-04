package com.sparsha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.PrivacyTip
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.FrostedWhite
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory
import com.sparsha.app.ui.viewmodel.SparshaUiState

@Composable
fun SettingsScreen(
    state: SparshaUiState,
    onSetLanguage: (String) -> Unit,
    onToggleVoiceMuted: () -> Unit,
    onToggleHumor: () -> Unit,
    onDeleteSession: () -> Unit,
    onDeleteAllData: () -> Unit,
    onEmailSignIn: (String, String) -> Unit,
    onBack: () -> Unit,
) {
    val isTe = state.language == "te"
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmDeleteAll by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(WarmIvory, MochaCream.copy(alpha = 0.35f))
                )
            )
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoCharcoal)
                }
                Text(
                    text = if (isTe) "సెట్టింగ్స్ & గోప్యత" else "Settings & Privacy",
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp,
                    color = EspressoCharcoal,
                )
            }
        }

        state.statusMessage?.let { msg ->
            Surface(shape = RoundedCornerShape(16.dp), color = SoftSage.copy(alpha = 0.35f)) {
                Text(msg, modifier = Modifier.padding(12.dp), color = EspressoCharcoal, fontSize = 13.sp)
            }
        }

        // Language, Voice, Humor
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (isTe) "భాష" else "Language",
                        fontWeight = FontWeight.SemiBold,
                        color = EspressoCharcoal,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("en" to "English", "te" to "తెలుగు").forEach { (code, label) ->
                            val active = state.language == code
                            Surface(
                                onClick = { onSetLanguage(code) },
                                shape = RoundedCornerShape(50),
                                color = if (active) DeepBurgundy else Color.White,
                                border = BorderStroke(1.dp, CosmicLatte),
                            ) {
                                Text(
                                    text = label,
                                    color = if (active) WarmIvory else EspressoCharcoal,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                                )
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (isTe) "AI సమాధానాలను చదివి వినిపించు" else "Speak replies aloud",
                        color = EspressoCharcoal,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Switch(checked = !state.voiceMuted, onCheckedChange = { onToggleVoiceMuted() })
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (isTe) "సరదా జోకులు & ఆటలు" else "Allow light humour & games",
                        color = EspressoCharcoal,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Switch(checked = state.humorEnabled, onCheckedChange = { onToggleHumor() })
                }
            }
        }

        // Privacy info & deletion
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = MochaCream.copy(alpha = 0.75f),
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Rounded.PrivacyTip, contentDescription = null, tint = DeepBurgundy)
                    Text(
                        text = if (isTe) "గోప్యతా వివరాలు" else "What we store & privacy",
                        fontWeight = FontWeight.Bold,
                        color = EspressoCharcoal,
                    )
                }
                Text(
                    text = if (isTe) {
                        "• మైక్రోఫోన్ ఆడియో ఎప్పుడూ సేవ్ చేయబడదు.\n• భావోద్వేగ అంచనాలు శాశ్వతంగా సేవ్ చేయబడవు.\n• మీ మెసేజ్‌లు Row Level Security తో రక్షించబడతాయి."
                    } else {
                        "• Raw microphone audio is never recorded or stored.\n• Inferred emotion cues are never persisted.\n• Messages are protected by Supabase RLS and never used for AI training."
                    },
                    fontSize = 12.sp,
                    color = EspressoCharcoal.copy(alpha = 0.85f),
                )

                Spacer(modifier = Modifier.height(4.dp))

                OutlinedButton(
                    onClick = onDeleteSession,
                    enabled = state.sessionId != null,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Text(
                        text = if (isTe) "ఈ సెషన్‌ను తొలగించు" else "Delete my session",
                        color = DeepBurgundy,
                        fontWeight = FontWeight.SemiBold,
                    )
                }

                Button(
                    onClick = { confirmDeleteAll = true },
                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                ) {
                    Icon(Icons.Rounded.DeleteForever, contentDescription = null, modifier = Modifier.padding(end = 6.dp))
                    Text(
                        text = if (isTe) "నా డేటా మొత్తాన్ని తొలగించు" else "Delete all my data",
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }

        // Optional email sign-in
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = if (state.isAnonymous) {
                        if (isTe) "అజ్ఞాత గెస్ట్ మోడ్ సక్రియంగా ఉంది" else "Signed in anonymously (guest mode)"
                    } else {
                        if (isTe) "ఈమెయిల్ ఖాతాతో సైన్ ఇన్ అయ్యారు" else "Signed in with email"
                    },
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = EspressoCharcoal,
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email (optional)") },
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                )
                Button(
                    onClick = {
                        if (email.isNotBlank() && password.isNotBlank()) {
                            onEmailSignIn(email.trim(), password)
                            password = ""
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(if (isTe) "ఈమెయిల్‌తో సైన్ ఇన్" else "Sign in with Email")
                }
            }
        }
    }

    if (confirmDeleteAll) {
        AlertDialog(
            onDismissRequest = { confirmDeleteAll = false },
            title = { Text(if (isTe) "డేటా తొలగించాలా?" else "Delete all data?") },
            text = {
                Text(
                    if (isTe) {
                        "మీ సెషన్లు, మెసేజ్‌లు మరియు సెట్టింగ్స్ అన్నీ శాశ్వతంగా తొలగించబడతాయి."
                    } else {
                        "This permanently deletes all your sessions, messages, and profile settings."
                    }
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        confirmDeleteAll = false
                        onDeleteAllData()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                ) {
                    Text(if (isTe) "తొలగించు" else "Delete")
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDeleteAll = false }) {
                    Text(if (isTe) "రద్దు" else "Cancel", color = EspressoCharcoal)
                }
            },
        )
    }
}
