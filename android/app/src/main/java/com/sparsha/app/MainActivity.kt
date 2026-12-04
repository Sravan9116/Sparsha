package com.sparsha.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import com.sparsha.app.ui.screens.ConversationScreen
import com.sparsha.app.ui.screens.HomeScreen
import com.sparsha.app.ui.screens.PlayfulScreen
import com.sparsha.app.ui.screens.SettingsScreen
import com.sparsha.app.ui.theme.SparshaTheme
import com.sparsha.app.ui.viewmodel.AppScreen
import com.sparsha.app.ui.viewmodel.SparshaViewModel
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SparshaTheme {
                val viewModel: SparshaViewModel = hiltViewModel()
                val state by viewModel.uiState.collectAsState()
                val context = LocalContext.current

                val micPermissionLauncher = rememberLauncherForActivityResult(
                    contract = ActivityResultContracts.RequestPermission(),
                ) { granted ->
                    if (granted) {
                        viewModel.startVoiceListening()
                    } else {
                        viewModel.openConversationToType()
                        viewModel.setSpeechError(
                            if (state.language == "te") {
                                "మైక్రోఫోన్ అనుమతి లేదు—మీరు కింద టైప్ చేయవచ్చు."
                            } else {
                                "Microphone permission was declined—text input is ready below."
                            }
                        )
                    }
                }

                val requestVoiceOrToggle = {
                    if (state.isListening) {
                        viewModel.stopVoiceListening()
                    } else {
                        val hasPerm = ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.RECORD_AUDIO,
                        ) == PackageManager.PERMISSION_GRANTED
                        if (hasPerm) {
                            viewModel.startVoiceListening()
                        } else {
                            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        }
                    }
                }

                when (state.screen) {
                    AppScreen.HOME -> HomeScreen(
                        state = state,
                        recognitionAvailable = viewModel.isSpeechRecognitionAvailable,
                        onToggleLanguage = viewModel::setLanguage,
                        onOrbTap = requestVoiceOrToggle,
                        onTypeInstead = viewModel::openConversationToType,
                        onQuickChip = viewModel::sendQuickChip,
                        onOpenSettings = { viewModel.navigate(AppScreen.SETTINGS) },
                    )

                    AppScreen.CONVERSATION -> ConversationScreen(
                        state = state,
                        recognitionAvailable = viewModel.isSpeechRecognitionAvailable,
                        onDraftChange = viewModel::updateDraft,
                        onClearDraft = viewModel::clearDraft,
                        onSend = viewModel::sendCurrentDraft,
                        onToggleMic = requestVoiceOrToggle,
                        onToggleMute = viewModel::toggleVoiceMuted,
                        onSpeakMessage = viewModel::speakMessage,
                        onSwitchMode = viewModel::switchMode,
                        onOpenGames = viewModel::openPlayfulGames,
                        onOpenSettings = { viewModel.navigate(AppScreen.SETTINGS) },
                        onBackHome = { viewModel.navigate(AppScreen.HOME) },
                    )

                    AppScreen.PLAYFUL -> PlayfulScreen(
                        state = state,
                        onFetchGame = viewModel::fetchRandomGame,
                        onBackToChat = { viewModel.navigate(AppScreen.CONVERSATION) },
                    )

                    AppScreen.SETTINGS -> SettingsScreen(
                        state = state,
                        onSetLanguage = viewModel::setLanguage,
                        onToggleVoiceMuted = viewModel::toggleVoiceMuted,
                        onToggleHumor = viewModel::toggleHumor,
                        onDeleteSession = viewModel::deleteSession,
                        onDeleteAllData = viewModel::deleteAllMyData,
                        onEmailSignIn = viewModel::signInEmail,
                        onBack = {
                            viewModel.navigate(
                                if (state.sessionId != null) AppScreen.CONVERSATION else AppScreen.HOME
                            )
                        },
                    )
                }
            }
        }
    }
}
