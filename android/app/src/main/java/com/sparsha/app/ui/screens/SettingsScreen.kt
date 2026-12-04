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
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PrivacyTip
import androidx.compose.material.icons.rounded.RecordVoiceOver
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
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
    onUpdateProfileName: (String) -> Unit,
    onSetLanguageMode: (String) -> Unit,
    onSelectVoice: (String) -> Unit,
    onPreviewVoice: (String, String) -> Unit,
    onStopSpeaking: () -> Unit,
    onSetSpeechRate: (Float) -> Unit,
    onSetResponseLength: (String) -> Unit,
    onToggleVoiceMuted: () -> Unit,
    onToggleHumor: () -> Unit,
    onToggleGamesEnabled: () -> Unit,
    onToggleTasksEnabled: () -> Unit,
    onDeleteSession: () -> Unit,
    onDeleteAllData: () -> Unit,
    onSignOut: () -> Unit,
    onBack: () -> Unit,
) {
    val isTe = state.language == "te"
    var editableName by remember(state.fullName) { mutableStateOf(state.fullName) }
    var voiceFilter by remember { mutableStateOf("all") }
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
                    text = if (isTe) "ప్రొఫైల్, సెట్టింగ్స్ & గోప్యత" else "Profile, Settings & Privacy",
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

        // Profile section
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Person, contentDescription = null, tint = DeepBurgundy)
                        Column {
                            Text(if (isTe) "మీ ప్రొఫైల్" else "Your Profile", fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                            Text(state.email, fontSize = 12.sp, color = EspressoCharcoal.copy(alpha = 0.7f))
                        }
                    }
                    OutlinedButton(onClick = onSignOut, shape = RoundedCornerShape(50)) {
                        Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null, tint = DeepBurgundy)
                        Text(if (isTe) " సైన్ అవుట్" else " Sign Out", color = DeepBurgundy, fontSize = 12.sp)
                    }
                }

                OutlinedTextField(
                    value = editableName,
                    onValueChange = { editableName = it },
                    label = { Text(if (isTe) "పూర్తి పేరు" else "Full name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Button(
                    onClick = { if (editableName.isNotBlank()) onUpdateProfileName(editableName) },
                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(if (isTe) "ప్రొఫైల్ సేవ్ చేయండి" else "Save profile")
                }
            }
        }

        // Voice & Speech Selection
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Rounded.RecordVoiceOver, contentDescription = null, tint = DeepBurgundy)
                    Text("Voice & Speech", fontWeight = FontWeight.Bold, color = EspressoCharcoal, fontSize = 15.sp)
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("all" to "All", "female" to "Female", "male" to "Male").forEach { (key, label) ->
                        FilterChip(
                            selected = voiceFilter == key,
                            onClick = { voiceFilter = key },
                            label = { Text(label, fontSize = 12.sp) },
                        )
                    }
                }

                val activeVoice = state.voices.find { it.id == state.preferredVoiceId }
                if (activeVoice != null && !activeVoice.supportsTelugu && (state.languageMode == "te" || state.languageMode == "auto")) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MochaCream,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = activeVoice.limitationNote ?: "English voice only; choose Shruti/Mohan for Telugu.",
                                fontSize = 11.sp,
                                color = EspressoCharcoal,
                            )
                            Button(
                                onClick = { onSelectVoice(activeVoice.pairedTeluguVoiceId) },
                                colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                            ) {
                                Text("Switch to ${if (activeVoice.gender == "male") "Mohan" else "Shruti"} (Telugu)", fontSize = 11.sp)
                            }
                        }
                    }
                }

                state.voices.filter { voiceFilter == "all" || it.gender == voiceFilter }.forEach { voice ->
                    val selected = voice.id == state.preferredVoiceId
                    val isPreview = state.previewingVoiceId == voice.id
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = if (selected) MochaCream.copy(alpha = 0.7f) else Color.White,
                        border = BorderStroke(1.dp, if (selected) DeepBurgundy else CosmicLatte),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(voice.name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = EspressoCharcoal)
                            Text("${voice.voiceType} • ${voice.language}", fontSize = 11.sp, color = DeepBurgundy)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(
                                    onClick = {
                                        if (isPreview) onStopSpeaking() else onPreviewVoice(voice.id, voice.languageCode)
                                    },
                                    shape = RoundedCornerShape(50),
                                ) {
                                    Icon(
                                        imageVector = if (isPreview) Icons.Rounded.Stop else Icons.Rounded.PlayArrow,
                                        contentDescription = null,
                                        tint = DeepBurgundy,
                                    )
                                    Text(if (isPreview) "Stop" else "Preview", fontSize = 12.sp, color = EspressoCharcoal)
                                }
                                Button(
                                    onClick = { onSelectVoice(voice.id) },
                                    enabled = !selected,
                                    colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                                    modifier = Modifier.weight(1f),
                                ) {
                                    Text(if (selected) "Selected" else "Select Voice", fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }

                Text("Speech Speed (${String.format("%.2fx", state.speechRate)})", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EspressoCharcoal)
                Slider(
                    value = state.speechRate,
                    onValueChange = { onSetSpeechRate(it) },
                    valueRange = 0.75f..1.30f,
                )
            }
        }

        // Language, Reply Length, Voice, Humor, Games & Tasks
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
                        text = if (isTe) "భాష" else "Language Mode",
                        fontWeight = FontWeight.SemiBold,
                        color = EspressoCharcoal,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("auto" to "Auto", "en" to "EN", "te" to "తె").forEach { (code, label) ->
                            val active = state.languageMode == code
                            Surface(
                                onClick = { onSetLanguageMode(code) },
                                shape = RoundedCornerShape(50),
                                color = if (active) DeepBurgundy else Color.White,
                                border = BorderStroke(1.dp, CosmicLatte),
                            ) {
                                Text(
                                    text = label,
                                    color = if (active) WarmIvory else EspressoCharcoal,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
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
                    Text("Reply Length", fontWeight = FontWeight.SemiBold, color = EspressoCharcoal)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("short" to "Short", "balanced" to "Balanced", "detailed" to "Detailed").forEach { (code, label) ->
                            val active = state.responseLength == code
                            Surface(
                                onClick = { onSetResponseLength(code) },
                                shape = RoundedCornerShape(50),
                                color = if (active) DeepBurgundy else Color.White,
                                border = BorderStroke(1.dp, CosmicLatte),
                            ) {
                                Text(
                                    text = label,
                                    color = if (active) WarmIvory else EspressoCharcoal,
                                    fontSize = 11.sp,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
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
                        text = if (isTe) "సరదా జోకులు & ఆటలు" else "Allow light humour",
                        color = EspressoCharcoal,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Switch(checked = state.humorEnabled, onCheckedChange = { onToggleHumor() })
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Interactive mini-games", color = EspressoCharcoal, fontWeight = FontWeight.SemiBold)
                    Switch(checked = state.gamesEnabled, onCheckedChange = { onToggleGamesEnabled() })
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Wellness activity suggestions", color = EspressoCharcoal, fontWeight = FontWeight.SemiBold)
                    Switch(checked = state.tasksEnabled, onCheckedChange = { onToggleTasksEnabled() })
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
                        "• మైక్రోఫోన్ ఆడియో ఎప్పుడూ సేవ్ చేయబడదు.\n• భావోద్వేగ అంచనాలు శాశ్వతంగా సేవ్ చేయబడవు.\n• మీ మెసేజ్‌లు Supabase Auth మరియు RLS తో రక్షించబడతాయి."
                    } else {
                        "• Raw microphone audio is never recorded or stored.\n• Inferred emotion cues are never persisted.\n• Messages are protected by Supabase Auth & Row Level Security."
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
                        text = if (isTe) "ప్రస్తుత సెషన్‌ను తొలగించు" else "Delete current session",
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
                        text = if (isTe) "సంభాషణలన్నీ తొలగించు" else "Delete all chat history",
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }

    if (confirmDeleteAll) {
        AlertDialog(
            onDismissRequest = { confirmDeleteAll = false },
            title = { Text(if (isTe) "డేటా తొలగించాలా?" else "Delete chat history?") },
            text = {
                Text(
                    if (isTe) {
                        "మీ సెషన్లు మరియు మెసేజ్‌లన్నీ శాశ్వతంగా తొలగించబడతాయి."
                    } else {
                        "This permanently deletes all your conversation sessions and messages."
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
