package com.sparsha.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.sparsha.app.data.local.TokenPrefs
import com.sparsha.app.data.remote.CrisisResourceDto
import com.sparsha.app.data.remote.GamePayloadDto
import com.sparsha.app.data.remote.SessionSummaryDto
import com.sparsha.app.data.remote.UserTaskLogDto
import com.sparsha.app.data.remote.VoiceOptionDto
import com.sparsha.app.data.remote.WellnessTaskDto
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
    SIGN_IN,
    SIGN_UP,
    VERIFY_EMAIL,
    FORGOT_PASSWORD,
    CONVERSATION,
    PLAYFUL,
    TASKS,
    SETTINGS,
}

data class UiMessage(
    val id: String,
    val role: String,
    val content: String,
    val mode: String,
    val game: GamePayloadDto? = null,
    val suggestedTask: WellnessTaskDto? = null,
)

data class SparshaUiState(
    val screen: AppScreen = AppScreen.HOME,
    val isAuthenticated: Boolean = false,
    val authLoading: Boolean = true,
    val authSubmitting: Boolean = false,
    val authNotice: String? = null,
    val pendingDestination: AppScreen? = null,
    val pendingPrompt: String? = null,
    val pendingVerifyEmail: String = "",
    val fullName: String = "",
    val email: String = "",
    val language: String = "en",
    val languageMode: String = "auto",
    val responseLength: String = "short",
    val preferredVoiceId: String = "en-IN-NeerjaExpressiveNeural",
    val speechRate: Float = 1.0f,
    val voices: List<VoiceOptionDto> = emptyList(),
    val previewingVoiceId: String? = null,
    val ttsNotice: String? = null,
    val humorEnabled: Boolean = true,
    val gamesEnabled: Boolean = true,
    val tasksEnabled: Boolean = true,
    val voiceMuted: Boolean = false,
    val isSpeaking: Boolean = false,
    val sessionId: String? = null,
    val recentSessions: List<SessionSummaryDto> = emptyList(),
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
    val tasks: List<WellnessTaskDto> = emptyList(),
    val taskLogs: List<UserTaskLogDto> = emptyList(),
    val loadingTasks: Boolean = false,
    val focusedTaskId: String? = null,
)

@HiltViewModel
class SparshaViewModel @Inject constructor(
    private val repository: SparshaRepository,
    private val tokenPrefs: TokenPrefs,
    private val speechManager: SparshaSpeechManager,
) : ViewModel() {

    private val _uiState = MutableStateFlow(
        SparshaUiState(
            isAuthenticated = repository.hasSavedToken(),
            fullName = tokenPrefs.userFullName,
            email = tokenPrefs.userEmail.orEmpty(),
            language = tokenPrefs.preferredLanguage,
            languageMode = tokenPrefs.languageMode,
            responseLength = tokenPrefs.responseLength,
            preferredVoiceId = tokenPrefs.preferredVoiceId,
            speechRate = tokenPrefs.speechRate,
            humorEnabled = tokenPrefs.humorEnabled,
            voiceMuted = tokenPrefs.voiceMuted,
        )
    )
    val uiState: StateFlow<SparshaUiState> = _uiState.asStateFlow()

    val isSpeechRecognitionAvailable: Boolean
        get() = speechManager.isRecognitionAvailable

    init {
        viewModelScope.launch {
            repository.listTtsVoices().getOrNull()?.let { catalog ->
                _uiState.update { it.copy(voices = catalog.voices) }
            }
            val restored = repository.restoreAuthenticatedSession().getOrDefault(false)
            _uiState.update {
                it.copy(
                    isAuthenticated = restored,
                    authLoading = false,
                    fullName = tokenPrefs.userFullName,
                    email = tokenPrefs.userEmail.orEmpty(),
                )
            }
            if (restored) {
                loadAuthenticatedContext()
            }
        }
    }

    private fun loadAuthenticatedContext() {
        viewModelScope.launch {
            repository.getProfile().getOrNull()?.let { prof ->
                tokenPrefs.preferredLanguage = prof.preferredLanguage
                tokenPrefs.humorEnabled = prof.humorEnabled
                tokenPrefs.preferredVoiceId = prof.preferredVoiceId
                tokenPrefs.speechRate = prof.speechRate
                tokenPrefs.languageMode = prof.languageMode
                tokenPrefs.responseLength = prof.responseLength
                tokenPrefs.voiceMuted = !prof.soundEnabled
                tokenPrefs.userFullName = prof.fullName
                if (!prof.email.isNullOrBlank()) tokenPrefs.userEmail = prof.email
                _uiState.update {
                    it.copy(
                        fullName = prof.fullName,
                        email = prof.email ?: it.email,
                        language = prof.preferredLanguage,
                        languageMode = prof.languageMode,
                        responseLength = prof.responseLength,
                        preferredVoiceId = prof.preferredVoiceId,
                        speechRate = prof.speechRate,
                        humorEnabled = prof.humorEnabled,
                        gamesEnabled = prof.gamesEnabled,
                        tasksEnabled = prof.tasksEnabled,
                        voiceMuted = !prof.soundEnabled,
                    )
                }
            }
            repository.listSessions().getOrNull()?.let { list ->
                _uiState.update { it.copy(recentSessions = list.sessions) }
            }
        }
    }

    fun navigate(screen: AppScreen) {
        val protectedScreens = setOf(
            AppScreen.CONVERSATION,
            AppScreen.PLAYFUL,
            AppScreen.TASKS,
            AppScreen.SETTINGS,
        )
        if (screen in protectedScreens && !_uiState.value.isAuthenticated) {
            redirectToSignIn(destination = screen)
            return
        }
        _uiState.update {
            it.copy(
                screen = screen,
                errorMessage = null,
                statusMessage = null,
                authNotice = null,
            )
        }
    }

    private fun redirectToSignIn(destination: AppScreen, prompt: String? = null) {
        _uiState.update {
            it.copy(
                screen = AppScreen.SIGN_IN,
                pendingDestination = destination,
                pendingPrompt = prompt,
                authNotice = "Please sign in or create an account to continue.",
                errorMessage = null,
                statusMessage = null,
            )
        }
    }

    fun signIn(email: String, password: String) {
        _uiState.update { it.copy(authSubmitting = true, errorMessage = null, statusMessage = null) }
        viewModelScope.launch {
            val res = repository.signInWithEmail(email, password)
            res.fold(
                onSuccess = {
                    val dest = _uiState.value.pendingDestination ?: AppScreen.CONVERSATION
                    val prompt = _uiState.value.pendingPrompt
                    _uiState.update {
                        it.copy(
                            authSubmitting = false,
                            isAuthenticated = true,
                            fullName = tokenPrefs.userFullName,
                            email = tokenPrefs.userEmail.orEmpty(),
                            authNotice = null,
                            pendingDestination = null,
                            pendingPrompt = null,
                            screen = dest,
                        )
                    }
                    loadAuthenticatedContext()
                    if (!prompt.isNullOrBlank()) {
                        sendQuickChip(prompt)
                    } else if (dest == AppScreen.CONVERSATION) {
                        ensureSessionAsync()
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(authSubmitting = false, errorMessage = err.message)
                    }
                },
            )
        }
    }

    fun signUp(fullName: String, email: String, password: String) {
        _uiState.update { it.copy(authSubmitting = true, errorMessage = null, statusMessage = null) }
        viewModelScope.launch {
            val res = repository.signUpWithEmail(fullName, email, password)
            res.fold(
                onSuccess = { outcome ->
                    if (outcome.requiresEmailVerification) {
                        _uiState.update {
                            it.copy(
                                authSubmitting = false,
                                pendingVerifyEmail = outcome.email,
                                screen = AppScreen.VERIFY_EMAIL,
                            )
                        }
                    } else {
                        val dest = _uiState.value.pendingDestination ?: AppScreen.CONVERSATION
                        _uiState.update {
                            it.copy(
                                authSubmitting = false,
                                isAuthenticated = true,
                                fullName = fullName.trim(),
                                email = outcome.email,
                                screen = dest,
                            )
                        }
                        loadAuthenticatedContext()
                        if (dest == AppScreen.CONVERSATION) ensureSessionAsync()
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(authSubmitting = false, errorMessage = err.message)
                    }
                },
            )
        }
    }

    fun resendVerification(email: String) {
        _uiState.update { it.copy(errorMessage = null, statusMessage = null) }
        viewModelScope.launch {
            val res = repository.resendVerification(email)
            res.fold(
                onSuccess = {
                    _uiState.update {
                        it.copy(statusMessage = "Verification link sent to ${email.trim()}.")
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    fun sendPasswordReset(email: String) {
        _uiState.update { it.copy(authSubmitting = true, errorMessage = null, statusMessage = null) }
        viewModelScope.launch {
            val res = repository.sendPasswordReset(email)
            res.fold(
                onSuccess = {
                    _uiState.update {
                        it.copy(
                            authSubmitting = false,
                            statusMessage = "If an account exists for ${email.trim()}, a password reset link was sent.",
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(authSubmitting = false, errorMessage = err.message)
                    }
                },
            )
        }
    }

    fun signOut() {
        speechManager.stopListening()
        speechManager.stopSpeaking()
        viewModelScope.launch {
            repository.signOut()
            _uiState.update {
                it.copy(
                    isAuthenticated = false,
                    fullName = "",
                    email = "",
                    sessionId = null,
                    recentSessions = emptyList(),
                    messages = emptyList(),
                    currentMode = "LISTENING",
                    safetyLevel = "none",
                    showHelpCard = false,
                    crisisResources = emptyList(),
                    currentGame = null,
                    screen = AppScreen.HOME,
                )
            }
        }
    }

    fun updateProfileName(fullName: String) {
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            val res = repository.updateProfile(fullName = fullName.trim())
            res.fold(
                onSuccess = { prof ->
                    tokenPrefs.userFullName = prof.fullName
                    _uiState.update {
                        it.copy(fullName = prof.fullName, statusMessage = "Profile updated.")
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    fun setLanguage(lang: String) {
        tokenPrefs.preferredLanguage = lang
        tokenPrefs.languageMode = lang
        _uiState.update { it.copy(language = lang, languageMode = lang) }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(language = lang, languageMode = lang)
            _uiState.value.sessionId?.let { sid ->
                repository.updatePreference(sessionId = sid, language = lang)
            }
        }
    }

    fun setLanguageMode(mode: String) {
        val nextDisplayLang = when (mode) {
            "te" -> "te"
            "en" -> "en"
            else -> _uiState.value.language
        }
        tokenPrefs.languageMode = mode
        tokenPrefs.preferredLanguage = nextDisplayLang
        _uiState.update { it.copy(languageMode = mode, language = nextDisplayLang) }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(
                languageMode = mode,
                language = if (mode == "en" || mode == "te") mode else null,
            )
        }
    }

    fun selectVoice(voiceId: String) {
        tokenPrefs.preferredVoiceId = voiceId
        _uiState.update { it.copy(preferredVoiceId = voiceId, statusMessage = "Voice saved.") }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(preferredVoiceId = voiceId)
        }
    }

    fun setSpeechRate(rate: Float) {
        val clamped = rate.coerceIn(0.70f, 1.40f)
        tokenPrefs.speechRate = clamped
        _uiState.update { it.copy(speechRate = clamped) }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(speechRate = clamped)
        }
    }

    fun setResponseLength(length: String) {
        tokenPrefs.responseLength = length
        _uiState.update { it.copy(responseLength = length, statusMessage = "Reply length set to $length.") }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(responseLength = length)
        }
    }

    fun toggleVoiceMuted() {
        val next = !_uiState.value.voiceMuted
        tokenPrefs.voiceMuted = next
        if (next) stopSpeaking()
        _uiState.update { it.copy(voiceMuted = next) }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(soundEnabled = !next)
        }
    }

    fun toggleGamesEnabled() {
        val next = !_uiState.value.gamesEnabled
        _uiState.update { it.copy(gamesEnabled = next) }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(gamesEnabled = next)
        }
    }

    fun toggleTasksEnabled() {
        val next = !_uiState.value.tasksEnabled
        _uiState.update { it.copy(tasksEnabled = next) }
        if (!_uiState.value.isAuthenticated) return
        viewModelScope.launch {
            repository.updateProfile(tasksEnabled = next)
        }
    }

    fun previewVoice(voiceId: String, previewLang: String) {
        stopSpeaking()
        _uiState.update { it.copy(previewingVoiceId = voiceId, isSpeaking = true) }
        viewModelScope.launch {
            val res = repository.previewTtsVoice(voiceId, previewLang, _uiState.value.speechRate)
            res.fold(
                onSuccess = { bytes ->
                    speechManager.playAudioBytes(bytes) {
                        _uiState.update { it.copy(previewingVoiceId = null, isSpeaking = false) }
                    }
                },
                onFailure = {
                    val sample = if (previewLang == "te") "నమస్కారం! నేను స్పర్శ." else "Hey! Nice to hear from you."
                    speechManager.speak(sample, previewLang, muted = false, speechRate = _uiState.value.speechRate)
                    _uiState.update { it.copy(previewingVoiceId = null, isSpeaking = false) }
                },
            )
        }
    }

    fun stopSpeaking() {
        speechManager.stopSpeaking()
        _uiState.update { it.copy(isSpeaking = false, previewingVoiceId = null) }
    }

    fun toggleHumor() {
        val next = !_uiState.value.humorEnabled
        tokenPrefs.humorEnabled = next
        _uiState.update { it.copy(humorEnabled = next) }
        if (!_uiState.value.isAuthenticated) return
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

    fun setSpeechError(msg: String) {
        _uiState.update { it.copy(errorMessage = msg, isListening = false) }
    }

    fun startVoiceListening() {
        if (!_uiState.value.isAuthenticated) {
            redirectToSignIn(AppScreen.CONVERSATION)
            return
        }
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
        if (!_uiState.value.isAuthenticated) {
            redirectToSignIn(AppScreen.CONVERSATION)
            return
        }
        _uiState.update { it.copy(screen = AppScreen.CONVERSATION, errorMessage = null) }
        ensureSessionAsync()
    }

    fun sendQuickChip(prompt: String) {
        if (!_uiState.value.isAuthenticated) {
            redirectToSignIn(AppScreen.CONVERSATION, prompt = prompt)
            return
        }
        _uiState.update {
            it.copy(
                screen = AppScreen.CONVERSATION,
                draftText = prompt,
                voiceDraftPending = false,
            )
        }
        sendCurrentDraft()
    }

    fun resumeSession(sessionId: String) {
        if (!_uiState.value.isAuthenticated) {
            redirectToSignIn(AppScreen.CONVERSATION)
            return
        }
        viewModelScope.launch {
            val res = repository.getSessionMessages(sessionId)
            res.fold(
                onSuccess = { hist ->
                    _uiState.update { st ->
                        st.copy(
                            sessionId = hist.sessionId,
                            currentMode = hist.currentMode,
                            safetyLevel = if (hist.currentMode == "SAFETY") "high" else "none",
                            showHelpCard = hist.currentMode == "SAFETY",
                            messages = hist.messages.map {
                                UiMessage(id = it.id, role = it.role, content = it.content, mode = it.mode)
                            },
                            screen = AppScreen.CONVERSATION,
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
    }

    private fun ensureSessionAsync() {
        if (_uiState.value.sessionId != null) return
        viewModelScope.launch { ensureSessionSuspend() }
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
        if (!_uiState.value.isAuthenticated) {
            redirectToSignIn(AppScreen.CONVERSATION)
            return
        }
        val text = _uiState.value.draftText.trim()
        if (text.isEmpty() || _uiState.value.sending) return

        val inputType = if (_uiState.value.voiceDraftPending) "voice" else "text"
        val userMsgId = "u-${System.currentTimeMillis()}"
        val userMsg = UiMessage(
            id = userMsgId,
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

        // Barge-in cancellation: immediately stop any playing voice audio
        stopSpeaking()

        viewModelScope.launch {
            val sid = ensureSessionSuspend()
            if (sid == null) {
                _uiState.update {
                    it.copy(
                        sending = false,
                        messages = it.messages.filterNot { m -> m.id == userMsgId },
                        draftText = text,
                    )
                }
                return@launch
            }
            val langMode = _uiState.value.languageMode
            val res = repository.sendChat(
                sessionId = sid,
                message = text,
                language = langMode,
                inputType = inputType,
                responseLength = _uiState.value.responseLength,
            )
            res.fold(
                onSuccess = { body ->
                    val resolvedLang = body.languageUsed ?: _uiState.value.language
                    val botMsg = UiMessage(
                        id = "a-${System.currentTimeMillis()}",
                        role = "assistant",
                        content = body.reply,
                        mode = body.mode,
                        game = body.game,
                        suggestedTask = body.suggestedTask,
                    )
                    _uiState.update {
                        it.copy(
                            sending = false,
                            currentMode = body.mode,
                            language = if (langMode == "auto") resolvedLang else it.language,
                            safetyLevel = body.safetyLevel,
                            showHelpCard = body.showHelpCard,
                            crisisResources = body.crisisResources,
                            currentGame = body.game ?: it.currentGame,
                            messages = it.messages + botMsg,
                        )
                    }
                    if (body.stopVoice || body.mode == "QUIET") {
                        stopSpeaking()
                    } else if (!_uiState.value.voiceMuted) {
                        speakMessage(body.reply, resolvedLang)
                    }
                    repository.listSessions().getOrNull()?.let { list ->
                        _uiState.update { it.copy(recentSessions = list.sessions) }
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            sending = false,
                            messages = it.messages.filterNot { m -> m.id == userMsgId },
                            draftText = text,
                            errorMessage = err.message,
                        )
                    }
                },
            )
        }
    }

    fun switchMode(nextMode: String) {
        val sid = _uiState.value.sessionId ?: return
        viewModelScope.launch {
            val res = repository.updatePreference(sessionId = sid, mode = nextMode)
            res.fold(
                onSuccess = { updated ->
                    _uiState.update { it.copy(currentMode = updated.currentMode) }
                    if (updated.currentMode == "PLAYFUL" || updated.currentMode == "ENGAGEMENT") {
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
        if (!st.isAuthenticated) {
            redirectToSignIn(AppScreen.PLAYFUL)
            return
        }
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

    fun speakMessage(text: String, langOverride: String? = null) {
        stopSpeaking()
        val lang = langOverride ?: _uiState.value.language
        val voiceId = _uiState.value.preferredVoiceId
        val speed = _uiState.value.speechRate
        _uiState.update { it.copy(isSpeaking = true) }
        viewModelScope.launch {
            val res = repository.speakTts(text, voiceId, lang, speed)
            res.fold(
                onSuccess = { (bytes, fallbackReason) ->
                    _uiState.update { it.copy(ttsNotice = fallbackReason) }
                    speechManager.playAudioBytes(bytes) {
                        _uiState.update { it.copy(isSpeaking = false) }
                    }
                },
                onFailure = {
                    speechManager.speak(text, lang, muted = false, speechRate = speed)
                    _uiState.update {
                        it.copy(
                            isSpeaking = false,
                            ttsNotice = "Neural TTS offline — using device speech fallback.",
                        )
                    }
                },
            )
        }
    }

    fun openTasks(taskId: String? = null) {
        val st = _uiState.value
        if (!st.isAuthenticated) {
            redirectToSignIn(AppScreen.TASKS)
            return
        }
        _uiState.update { it.copy(screen = AppScreen.TASKS, focusedTaskId = taskId) }
        loadWellnessTasks()
    }

    fun loadWellnessTasks() {
        _uiState.update { it.copy(loadingTasks = true) }
        viewModelScope.launch {
            val res = repository.getWellnessTasks(_uiState.value.language)
            res.fold(
                onSuccess = { payload ->
                    _uiState.update {
                        it.copy(
                            loadingTasks = false,
                            tasks = payload.tasks,
                            taskLogs = payload.recentLogs,
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(loadingTasks = false, errorMessage = err.message) }
                },
            )
        }
    }

    fun logTaskAction(
        taskId: String,
        status: String,
        logId: String? = null,
        note: String? = null,
        spentSeconds: Int? = null,
    ) {
        viewModelScope.launch {
            val res = repository.logTaskAction(taskId, status, logId, note, spentSeconds)
            res.fold(
                onSuccess = { entry ->
                    _uiState.update { st ->
                        st.copy(
                            taskLogs = listOf(entry) + st.taskLogs.filterNot { it.id == entry.id },
                            statusMessage = if (status == "completed") "Activity completed!" else null,
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update { it.copy(errorMessage = err.message) }
                },
            )
        }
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
                    repository.listSessions().getOrNull()?.let { list ->
                        _uiState.update { it.copy(recentSessions = list.sessions) }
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
                    _uiState.update {
                        it.copy(
                            sessionId = null,
                            recentSessions = emptyList(),
                            messages = emptyList(),
                            currentMode = "LISTENING",
                            safetyLevel = "none",
                            showHelpCard = false,
                            crisisResources = emptyList(),
                            currentGame = null,
                            statusMessage = "All conversation sessions and messages deleted.",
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
