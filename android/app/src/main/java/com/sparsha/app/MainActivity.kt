package com.sparsha.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import com.sparsha.app.ui.screens.ConversationScreen
import com.sparsha.app.ui.screens.ForgotPasswordScreen
import com.sparsha.app.ui.screens.HomeScreen
import com.sparsha.app.ui.screens.PlayfulScreen
import com.sparsha.app.ui.screens.SettingsScreen
import com.sparsha.app.ui.screens.SignInScreen
import com.sparsha.app.ui.screens.SignUpScreen
import com.sparsha.app.ui.screens.TasksScreen
import com.sparsha.app.ui.screens.VerifyEmailScreen
import com.sparsha.app.ui.theme.DeepBurgundy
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
                    if (!state.isAuthenticated) {
                        viewModel.navigate(AppScreen.CONVERSATION)
                    } else if (state.isListening) {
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

                if (state.authLoading) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = DeepBurgundy)
                    }
                } else {
                    when (state.screen) {
                        AppScreen.HOME -> HomeScreen(
                            state = state,
                            recognitionAvailable = viewModel.isSpeechRecognitionAvailable,
                            onToggleLanguage = viewModel::setLanguage,
                            onOrbTap = requestVoiceOrToggle,
                            onTypeInstead = viewModel::openConversationToType,
                            onQuickChip = viewModel::sendQuickChip,
                            onResumeSession = viewModel::resumeSession,
                            onOpenSettings = { viewModel.navigate(AppScreen.SETTINGS) },
                            onGoSignIn = { viewModel.navigate(AppScreen.SIGN_IN) },
                            onGoSignUp = { viewModel.navigate(AppScreen.SIGN_UP) },
                            onSignOut = viewModel::signOut,
                        )

                        AppScreen.SIGN_IN -> SignInScreen(
                            state = state,
                            onSignIn = viewModel::signIn,
                            onResendVerification = viewModel::resendVerification,
                            onGoSignUp = { viewModel.navigate(AppScreen.SIGN_UP) },
                            onGoForgot = { viewModel.navigate(AppScreen.FORGOT_PASSWORD) },
                            onBackHome = { viewModel.navigate(AppScreen.HOME) },
                        )

                        AppScreen.SIGN_UP -> SignUpScreen(
                            state = state,
                            onSignUp = viewModel::signUp,
                            onGoSignIn = { viewModel.navigate(AppScreen.SIGN_IN) },
                            onBackHome = { viewModel.navigate(AppScreen.HOME) },
                        )

                        AppScreen.VERIFY_EMAIL -> VerifyEmailScreen(
                            state = state,
                            onResend = viewModel::resendVerification,
                            onGoSignIn = { viewModel.navigate(AppScreen.SIGN_IN) },
                        )

                        AppScreen.FORGOT_PASSWORD -> ForgotPasswordScreen(
                            state = state,
                            onSendReset = viewModel::sendPasswordReset,
                            onGoSignIn = { viewModel.navigate(AppScreen.SIGN_IN) },
                        )

                        AppScreen.CONVERSATION -> ConversationScreen(
                            state = state,
                            recognitionAvailable = viewModel.isSpeechRecognitionAvailable,
                            onDraftChange = viewModel::updateDraft,
                            onClearDraft = viewModel::clearDraft,
                            onSend = viewModel::sendCurrentDraft,
                            onToggleMic = requestVoiceOrToggle,
                            onToggleMute = viewModel::toggleVoiceMuted,
                            onSpeakMessage = { txt -> viewModel.speakMessage(txt) },
                            onStopSpeaking = viewModel::stopSpeaking,
                            onSwitchMode = viewModel::switchMode,
                            onOpenGames = viewModel::openPlayfulGames,
                            onOpenTasks = viewModel::openTasks,
                            onOpenSettings = { viewModel.navigate(AppScreen.SETTINGS) },
                            onBackHome = { viewModel.navigate(AppScreen.HOME) },
                        )

                        AppScreen.PLAYFUL -> PlayfulScreen(
                            state = state,
                            onFetchGame = viewModel::fetchRandomGame,
                            onBackToChat = { viewModel.navigate(AppScreen.CONVERSATION) },
                        )

                        AppScreen.TASKS -> TasksScreen(
                            state = state,
                            onLogAction = viewModel::logTaskAction,
                            onBack = {
                                viewModel.navigate(
                                    if (state.sessionId != null) AppScreen.CONVERSATION else AppScreen.HOME
                                )
                            },
                        )

                        AppScreen.SETTINGS -> SettingsScreen(
                            state = state,
                            onUpdateProfileName = viewModel::updateProfileName,
                            onSetLanguageMode = viewModel::setLanguageMode,
                            onSelectVoice = viewModel::selectVoice,
                            onPreviewVoice = viewModel::previewVoice,
                            onStopSpeaking = viewModel::stopSpeaking,
                            onSetSpeechRate = viewModel::setSpeechRate,
                            onSetResponseLength = viewModel::setResponseLength,
                            onToggleVoiceMuted = viewModel::toggleVoiceMuted,
                            onToggleHumor = viewModel::toggleHumor,
                            onToggleGamesEnabled = viewModel::toggleGamesEnabled,
                            onToggleTasksEnabled = viewModel::toggleTasksEnabled,
                            onDeleteSession = viewModel::deleteSession,
                            onDeleteAllData = viewModel::deleteAllMyData,
                            onSignOut = viewModel::signOut,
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
}
