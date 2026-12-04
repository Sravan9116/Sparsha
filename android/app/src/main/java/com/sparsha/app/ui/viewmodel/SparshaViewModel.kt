package com.sparsha.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.sparsha.app.data.local.TokenPrefs
import com.sparsha.app.data.remote.CrisisResourceDto
import com.sparsha.app.data.remote.GamePayloadDto
import com.sparsha.app.data.repository.SparshaRepository
import com.sparsha.app.speech.SparshaSpeechManager
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class AppScreen {
    HOME,
    CONVERSATION,
    PLAYFUL,
    SETTINGS,
}

data class UiMessage(
    val id: String,
    val role: String,
    val content: String,
    val mode: String,
    val game: GamePayloadDto? = null,
)

data class SparshaUiState(
    val screen: AppScreen = AppScreen.HOME,
    val language: String = "en",
    val humorEnabled: Boolean = true,
    val voiceMuted: Boolean = false,
    val isAnonymous: Boolean = true,
    val sessionId: String? = null,
    val currentMode: String = "LISTENING",
    val messages: List<UiMessage> = emptyList(),
    val draftText: String = "",
    val voiceDraftPending: Boolean = false,
    val isListening: Boolean = false,
    val sending: Boolean = false,
    val errorMessage: String? = null,
    val statusMessage: String? = null,
    val safetyLevel: String = "none",
    val showHelpCard: Boolean = false,
    val crisisResources: List<CrisisResourceDto> = emptyList(),
    val currentGame: GamePayloadDto? = null,
    val loadingGame: Boolean = false,
)

@HiltViewModel
class SparshaViewModel @Inject constructor(
    private val repository: SparshaRepository,
    private val tokenPrefs: TokenPrefs,
    private val speechManager: SparshaSpeechManager,
) : ViewModel() {

    private val _uiState = MutableStateFlow(
        SparshaUiState(
            language = tokenPrefs.preferredLanguage,
            humorEnabled = tokenPrefs.humorEnabled,
            voiceMuted = tokenPrefs.voiceMuted,
            isAnonymous = tokenPrefs.isAnonymous,
        )
    )
    val uiState: StateFlow<SparshaUiState> = _uiState.asStateFlow()

    val isSpeechRecognitionAvailable: Boolean
        get() = speechManager.isRecognitionAvailable

    init {
        viewModelScope.launch {
            val authRes = repository.ensureAuthenticated()
            if (authRes.isFailure) {
                _uiState.update {
                    it.copy(errorMessage = authRes.exceptionOrNull()?.message)
                }
            }
        }
    }

    fun navigate(screen: AppScreen) {
        _uiState.update { it.copy(screen = screen, errorMessage = null, statusMessage = null) }
    }

    fun setLanguage(lang: String) {
        tokenPrefs.preferredLanguage = lang
        _uiState.update { it.copy(language = lang) }
        viewModelScope.launch {
            repository.updateProfile(language = lang)
            _uiState.value.sessionId?.let { sid ->
                repository.updatePreference(sessionId = sid, language = lang)
            }
        }
    }

    fun toggleVoiceMuted() {
        val next = !_uiState.value.voiceMuted
        tokenPrefs.voiceMuted = next
        if (next) speechManager.stopSpeaking()
        _uiState.update { it.copy(voiceMuted = next) }
    }

    fun toggleHumor() {
        val next = !_uiState.value.humorEnabled
        tokenPrefs.humorEnabled = next
        _uiState.update { it.copy(humorEnabled = next) }
        viewModelScope.launch {
            repository.updateProfile(humorEnabled = next)
            _uiState.value.sessionId?.let { sid ->
                val prefRes = repository.updatePreference(sessionId = sid, humorEnabled = next)
                prefRes.getOrNull()?.let { updated ->
                    _uiState.update { it.copy(currentMode = updated.currentMode) }
                }
            }
        }
    }

    fun updateDraft(text: String) {
        _uiState.update { it.copy(draftText = text) }
    }

    fun clearDraft() {
        _uiState.update { it.copy(draftText = "", voiceDraftPending = false) }
    }

    fun clearError() {
        _uiState.update { it.copy(errorMessage = null) }
    }

    fun setSpeechError(msg: String) {
        _uiState.update { it.copy(errorMessage = msg, isListening = false) }
    }

    fun startVoiceListening() {
        speechManager.stopSpeaking()
        _uiState.update {
            it.copy(
                screen = AppScreen.CONVERSATION,
                errorMessage = null,
            )
        }
        ensureSessionAsync()
        speechManager.startListening(
            languageCode = _uiState.value.language,
            onPartialOrFinal = { transcript ->
                _uiState.update {
                    it.copy(draftText = transcript, voiceDraftPending = true)
                }
            },
            onListeningChanged = { listening ->
                _uiState.update { it.copy(isListening = listening) }
            },
            onError = { err ->
                _uiState.update { it.copy(errorMessage = err, isListening = false) }
            },
        )
    }

    fun stopVoiceListening() {
        speechManager.stopListening()
        _uiState.update { it.copy(isListening = false) }
    }

    fun openConversationToType() {
        _uiState.update { it.copy(screen = AppScreen.CONVERSATION, errorMessage = null) }
        ensureSessionAsync()
    }

    fun sendQuickChip(prompt: String) {
        _uiState.update {
            it.copy(
                screen = AppScreen.CONVERSATION,
                draftText = prompt,
                voiceDraftPending = false,
            )
        }
        sendCurrentDraft()
    }

    private fun ensureSessionAsync() {
        if (_uiState.value.sessionId != null) return
        viewModelScope.launch {
            ensureSessionSuspend()
        }
    }

    private suspend fun ensureSessionSuspend(): String? {
        _uiState.value.sessionId?.let { return it }
        val state = _uiState.value
        val res = repository.createSession(state.language, state.humorEnabled)
        return res.fold(
            onSuccess = { created ->
                _uiState.update {
                    it.copy(
                        sessionId = created.sessionId,
                        currentMode = created.currentMode,
                        messages = listOf(
                            UiMessage(
                                id = "welcome-${created.sessionId}",
                                role = "assistant",
                                content = created.welcomeMessage,
                                mode = created.currentMode,
                            )
                        ),
                    )
                }
                created.sessionId
            },
            onFailure = { err ->
                _uiState.update { it.copy(errorMessage = err.message) }
                null
            },
        )
    }

    fun sendCurrentDraft() {
        val text = _uiState.value.draftText.trim()
        if (text.isEmpty() || _uiState.value.sending) return

        val inputType = if (_uiState.value.voiceDraftPending) "voice" else "text"
        val userMsg = UiMessage(
            id = "u-${System.currentTimeMillis()}",
            role = "user",
            content = text,
            mode = _uiState.value.currentMode,
        )
        _uiState.update {
            it.copy(
                messages = it.messages + userMsg,
                draftText = "",
                voiceDraftPending = false,
                sending = true,
                errorMessage = null,
            )
        }

        viewModelScope.launch {
            val sid = ensureSessionSuspend()
            if (sid == null) {
                _uiState.update { it.copy(sending = false) }
                return@launch
            }
            val lang = _uiState.value.language
            val res = repository.sendChat(
                sessionId = sid,
                message = text,
                language = lang,
                inputType = inputType,
            )
            res.fold(
                onSuccess = { body ->
                    val botMsg = UiMessage(
                        id = "a-${System.currentTimeMillis()}",
                        role = "assistant",
                        content = body.reply,
                        mode = body.mode,
                        game = body.game,
                    )
                    _uiState.update {
                        it.copy(
                            sending = false,
                            currentMode = body.mode,
                            safetyLevel = body.safetyLevel,
                            showHelpCard = body.showHelpCard,
                            crisisResources = body.crisisResources,
                            currentGame = body.game ?: it.currentGame,
                            messages = it.messages + botMsg,
                        )
                    }
                    speechManager.speak(body.reply, lang, _uiState.value.voiceMuted)
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(sending = false, errorMessage = err.message)
                    }
                },
            )
        }
    }

    fun switchMode(nextMode: String) {
        val sid = _uiState.value.sessionId
        if (sid == null) {
            _uiState.update { it.copy(currentMode = nextMode) }
            return
        }
        viewModelScope.launch {
            val res = repository.updatePreference(sessionId = sid, mode = nextMode)
            res.fold(
                onSuccess = { updated ->
                    _uiState.update { it.copy(currentMode = updated.currentMode) }
                    if (updated.currentMode == "PLAYFUL") {
                        openPlayfulGames()
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    fun openPlayfulGames() {
        val st = _uiState.value
        if (st.safetyLevel == "high" || st.currentMode == "SAFETY" || !st.humorEnabled) return
        _uiState.update { it.copy(screen = AppScreen.PLAYFUL) }
        if (st.currentGame == null) {
            fetchRandomGame(null)
        }
    }

    fun fetchRandomGame(type: String?) {
        _uiState.update { it.copy(loadingGame = true, errorMessage = null) }
        viewModelScope.launch {
            val res = repository.getRandomGame(_uiState.value.language, type)
            res.fold(
                onSuccess = { g ->
                    _uiState.update { it.copy(loadingGame = false, currentGame = g) }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(loadingGame = false, errorMessage = err.message) }
                },
            )
        }
    }

    fun speakMessage(text: String) {
        speechManager.speak(text, _uiState.value.language, muted = false)
    }

    fun stopSpeaking() {
        speechManager.stopSpeaking()
    }

    fun deleteSession() {
        val sid = _uiState.value.sessionId ?: return
        viewModelScope.launch {
            val res = repository.deleteSession(sid)
            res.fold(
                onSuccess = {
                    speechManager.stopSpeaking()
                    _uiState.update {
                        it.copy(
                            sessionId = null,
                            messages = emptyList(),
                            currentMode = "LISTENING",
                            safetyLevel = "none",
                            showHelpCard = false,
                            crisisResources = emptyList(),
                            currentGame = null,
                            statusMessage = "Session deleted.",
                            screen = AppScreen.HOME,
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    fun deleteAllMyData() {
        viewModelScope.launch {
            val res = repository.deleteAllMyData()
            res.fold(
                onSuccess = {
                    speechManager.stopSpeaking()
                    repository.ensureAuthenticated()
                    _uiState.update {
                        it.copy(
                            sessionId = null,
                            messages = emptyList(),
                            currentMode = "LISTENING",
                            safetyLevel = "none",
                            showHelpCard = false,
                            crisisResources = emptyList(),
                            currentGame = null,
                            isAnonymous = true,
                            statusMessage = "All your data has been deleted.",
                            screen = AppScreen.HOME,
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    fun signInEmail(email: String, password: String) {
        viewModelScope.launch {
            val res = repository.signInEmail(email, password)
            res.fold(
                onSuccess = {
                    _uiState.update {
                        it.copy(
                            isAnonymous = false,
                            statusMessage = "Signed in with email.",
                            errorMessage = null,
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    override fun onCleared() {
        speechManager.release()
        super.onCleared()
    }
}
