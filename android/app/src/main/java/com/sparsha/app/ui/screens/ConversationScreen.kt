package com.sparsha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Checklist
import androidx.compose.material.icons.rounded.Games
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.components.GlowingOrb
import com.sparsha.app.ui.components.MiniGameCard
import com.sparsha.app.ui.components.ModePill
import com.sparsha.app.ui.components.SafetyCard
import com.sparsha.app.ui.components.modeLabel
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.FrostedWhite
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory
import com.sparsha.app.ui.viewmodel.SparshaUiState

@Composable
fun ConversationScreen(
    state: SparshaUiState,
    recognitionAvailable: Boolean,
    onDraftChange: (String) -> Unit,
    onClearDraft: () -> Unit,
    onSend: () -> Unit,
    onToggleMic: () -> Unit,
    onToggleMute: () -> Unit,
    onSpeakMessage: (String) -> Unit,
    onStopSpeaking: () -> Unit,
    onSwitchMode: (String) -> Unit,
    onOpenGames: () -> Unit,
    onOpenTasks: (String?) -> Unit,
    onOpenSettings: () -> Unit,
    onBackHome: () -> Unit,
) {
    val isTe = state.language == "te"
    val isHighSafety = state.safetyLevel == "high" || state.currentMode == "SAFETY"
    val listState = rememberLazyListState()

    LaunchedEffect(state.messages.size) {
        if (state.messages.isNotEmpty()) {
            listState.animateScrollToItem(state.messages.lastIndex)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        WarmIvory,
                        DustyRose.copy(alpha = 0.12f),
                        MochaCream.copy(alpha = 0.30f),
                    )
                )
            )
            .statusBarsPadding()
            .imePadding()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        // Header
        Surface(
            shape = RoundedCornerShape(28.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    IconButton(onClick = onBackHome) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Home", tint = EspressoCharcoal)
                    }
                    ModePill(
                        currentMode = state.currentMode,
                        language = state.language,
                        humorEnabled = state.humorEnabled,
                        onSelectMode = onSwitchMode,
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (state.isSpeaking) {
                        IconButton(onClick = onStopSpeaking) {
                            Icon(Icons.Rounded.Stop, contentDescription = "Stop voice", tint = DeepBurgundy)
                        }
                    }
                    if (!isHighSafety && state.tasksEnabled) {
                        IconButton(onClick = { onOpenTasks(null) }) {
                            Icon(Icons.Rounded.Checklist, contentDescription = "Wellness tasks", tint = DeepBurgundy)
                        }
                    }
                    if (!isHighSafety && state.humorEnabled && state.gamesEnabled) {
                        IconButton(onClick = onOpenGames) {
                            Icon(Icons.Rounded.Games, contentDescription = "Mini games", tint = DeepBurgundy)
                        }
                    }
                    IconButton(onClick = onToggleMute) {
                        Icon(
                            imageVector = if (state.voiceMuted) {
                                Icons.AutoMirrored.Rounded.VolumeOff
                            } else {
                                Icons.AutoMirrored.Rounded.VolumeUp
                            },
                            contentDescription = "Toggle voice",
                            tint = if (state.voiceMuted) EspressoCharcoal.copy(alpha = 0.5f) else DeepBurgundy,
                        )
                    }
                    IconButton(onClick = onOpenSettings) {
                        Icon(Icons.Rounded.Settings, contentDescription = "Settings", tint = EspressoCharcoal)
                    }
                }
            }
        }

        if (state.errorMessage != null) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = DustyRose.copy(alpha = 0.32f),
                border = BorderStroke(1.dp, DeepBurgundy.copy(alpha = 0.35f)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = state.errorMessage,
                    fontSize = 12.sp,
                    color = DeepBurgundy,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                )
            }
        }

        if (state.showHelpCard) {
            SafetyCard(
                language = state.language,
                resources = state.crisisResources,
                highRisk = isHighSafety,
            )
        }

        // Messages list
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(state.messages, key = { it.id }) { msg ->
                val isUser = msg.role == "user"
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = if (isUser) Arrangement.End else Arrangement.Start,
                ) {
                    Column(
                        horizontalAlignment = if (isUser) Alignment.End else Alignment.Start,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.widthIn(max = 310.dp),
                    ) {
                        Surface(
                            shape = RoundedCornerShape(
                                topStart = 22.dp,
                                topEnd = 22.dp,
                                bottomStart = if (isUser) 22.dp else 6.dp,
                                bottomEnd = if (isUser) 6.dp else 22.dp,
                            ),
                            color = if (isUser) DustyRose else FrostedWhite,
                            border = BorderStroke(1.dp, CosmicLatte.copy(alpha = 0.6f)),
                        ) {
                            Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
                                Text(
                                    text = msg.content,
                                    color = EspressoCharcoal,
                                    fontSize = 14.sp,
                                    lineHeight = 20.sp,
                                )
                                if (!isUser) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(top = 6.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = modeLabel(msg.mode, state.language),
                                            fontSize = 11.sp,
                                            color = EspressoCharcoal.copy(alpha = 0.6f),
                                        )
                                        TextButton(
                                            onClick = { onSpeakMessage(msg.content) },
                                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                                        ) {
                                            Text(
                                                text = if (isTe) "వినండి" else "Listen",
                                                fontSize = 11.sp,
                                                color = DeepBurgundy,
                                                fontWeight = FontWeight.SemiBold,
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        if (!isUser && msg.game != null && !isHighSafety) {
                            MiniGameCard(
                                game = msg.game,
                                language = state.language,
                                onAnother = onOpenGames,
                            )
                        }

                        if (!isUser && msg.suggestedTask != null && !isHighSafety) {
                            Surface(
                                shape = RoundedCornerShape(18.dp),
                                color = MochaCream.copy(alpha = 0.85f),
                                border = BorderStroke(1.dp, CosmicLatte),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Text(msg.suggestedTask.title, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = DeepBurgundy)
                                    Text(msg.suggestedTask.description, fontSize = 11.sp, color = EspressoCharcoal.copy(alpha = 0.8f))
                                    Button(
                                        onClick = { onOpenTasks(msg.suggestedTask.id) },
                                        colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                                    ) {
                                        Text(if (isTe) "ప్రారంభించు" else "Open Activity", fontSize = 11.sp)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (state.sending) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            color = DeepBurgundy,
                            strokeWidth = 2.dp,
                        )
                        Spacer(modifier = Modifier.size(8.dp))
                        Text(
                            text = if (isTe) "ఆలోచిస్తున్నాను..." else "Listening closely...",
                            fontSize = 12.sp,
                            color = EspressoCharcoal.copy(alpha = 0.7f),
                        )
                    }
                }
            }
        }

        // Listening orb banner
        if (state.isListening) {
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = MochaCream.copy(alpha = 0.9f),
                border = BorderStroke(1.dp, CosmicLatte),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        GlowingOrb(isListening = true, size = 56.dp, onClick = onToggleMic)
                        Text(
                            text = if (isTe) "వింటున్నాను (te-IN)..." else "Listening (en-IN)...",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = DeepBurgundy,
                        )
                    }
                    IconButton(onClick = onToggleMic) {
                        Icon(Icons.Rounded.Stop, contentDescription = "Stop", tint = DeepBurgundy)
                    }
                }
            }
        }

        // Editable transcript preview hint
        if (state.voiceDraftPending && state.draftText.isNotBlank() && !state.isListening) {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = SoftSage.copy(alpha = 0.30f),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (isTe) "పంపే ముందు సరిచూసుకోండి" else "Edit transcript before sending",
                        fontSize = 12.sp,
                        color = EspressoCharcoal,
                    )
                    TextButton(onClick = onClearDraft) {
                        Text(if (isTe) "క్లియర్" else "Clear", color = DeepBurgundy, fontSize = 12.sp)
                    }
                }
            }
        }

        // Text / Voice composer
        Surface(
            shape = RoundedCornerShape(28.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = state.draftText,
                    onValueChange = onDraftChange,
                    placeholder = {
                        Text(
                            text = if (isTe) "మీ మనసులో ఉన్నది టైప్ చేయండి..." else "Type what's on your mind...",
                            fontSize = 13.sp,
                            color = EspressoCharcoal.copy(alpha = 0.5f),
                        )
                    },
                    maxLines = 3,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Color.Transparent,
                        unfocusedBorderColor = Color.Transparent,
                        focusedContainerColor = Color.Transparent,
                        unfocusedContainerColor = Color.Transparent,
                    ),
                    modifier = Modifier.weight(1f),
                )

                if (recognitionAvailable) {
                    IconButton(onClick = onToggleMic) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(40.dp)
                                .background(
                                    color = if (state.isListening) DeepBurgundy else MochaCream,
                                    shape = CircleShape,
                                ),
                        ) {
                            Icon(
                                imageVector = if (state.isListening) Icons.Rounded.Stop else Icons.Rounded.Mic,
                                contentDescription = "Voice input",
                                tint = if (state.isListening) WarmIvory else DeepBurgundy,
                            )
                        }
                    }
                }

                IconButton(
                    onClick = onSend,
                    enabled = state.draftText.isNotBlank() && !state.sending,
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(40.dp)
                            .background(
                                color = if (state.draftText.isNotBlank() && !state.sending) {
                                    DeepBurgundy
                                } else {
                                    CosmicLatte.copy(alpha = 0.5f)
                                },
                                shape = CircleShape,
                            ),
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.Send,
                            contentDescription = "Send",
                            tint = WarmIvory,
                        )
                    }
                }
            }
        }
    }
}
