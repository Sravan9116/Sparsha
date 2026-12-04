package com.sparsha.app.data.repository

import com.sparsha.app.BuildConfig
import com.sparsha.app.data.local.TokenPrefs
import com.sparsha.app.data.remote.ChatRequest
import com.sparsha.app.data.remote.ChatResponse
import com.sparsha.app.data.remote.CreateSessionRequest
import com.sparsha.app.data.remote.GamePayloadDto
import com.sparsha.app.data.remote.ProfileResponse
import com.sparsha.app.data.remote.SessionCreateResponse
import com.sparsha.app.data.remote.SessionHistoryResponse
import com.sparsha.app.data.remote.SessionListResponse
import com.sparsha.app.data.remote.SessionPreferenceResponse
import com.sparsha.app.data.remote.SparshaApiService
import com.sparsha.app.data.remote.SupabaseAuthApi
import com.sparsha.app.data.remote.SupabasePasswordGrantRequest
import com.sparsha.app.data.remote.SupabaseRecoverRequest
import com.sparsha.app.data.remote.SupabaseResendRequest
import com.sparsha.app.data.remote.SupabaseSignUpRequest
import com.sparsha.app.data.remote.TTSPreviewRequest
import com.sparsha.app.data.remote.TTSSpeakRequest
import com.sparsha.app.data.remote.TTSVoiceCatalogResponse
import com.sparsha.app.data.remote.TaskActionRequest
import com.sparsha.app.data.remote.UpdatePreferenceRequest
import com.sparsha.app.data.remote.UpdateProfileRequest
import com.sparsha.app.data.remote.UserTaskLogDto
import com.sparsha.app.data.remote.WellnessTasksListResponse
import org.json.JSONObject
import retrofit2.HttpException
import java.io.IOException
import java.net.SocketTimeoutException
import javax.inject.Inject
import javax.inject.Singleton

data class SignUpResult(
    val requiresEmailVerification: Boolean,
    val email: String,
)

@Singleton
class SparshaRepository @Inject constructor(
    private val api: SparshaApiService,
    private val authApi: SupabaseAuthApi,
    private val tokenPrefs: TokenPrefs,
) {
    fun isSupabaseConfigured(): Boolean =
        BuildConfig.SUPABASE_URL.isNotBlank() &&
            !BuildConfig.SUPABASE_URL.contains("your-project-ref") &&
            BuildConfig.SUPABASE_ANON_KEY.isNotBlank() &&
            !BuildConfig.SUPABASE_ANON_KEY.contains("your-supabase-anon-key")

    fun hasSavedToken(): Boolean = !tokenPrefs.accessToken.isNullOrBlank()

    suspend fun restoreAuthenticatedSession(): Result<Boolean> = runFriendly {
        val token = tokenPrefs.accessToken
        if (token.isNullOrBlank() || !isSupabaseConfigured()) {
            return@runFriendly false
        }
        try {
            val user = authApi.getUser(
                anonKey = BuildConfig.SUPABASE_ANON_KEY,
                bearer = "Bearer $token",
            )
            if (user.isAnonymous == true || user.id.isNullOrBlank()) {
                tokenPrefs.clearAuth()
                return@runFriendly false
            }
            tokenPrefs.userEmail = user.email
            user.userMetadata?.fullName?.let { tokenPrefs.userFullName = it }
            true
        } catch (_: HttpException) {
            tokenPrefs.clearAuth()
            false
        }
    }

    suspend fun signInWithEmail(email: String, password: String): Result<Unit> = runFriendly {
        if (!isSupabaseConfigured()) error("Supabase keys are not configured.")
        val auth = authApi.signInWithPassword(
            anonKey = BuildConfig.SUPABASE_ANON_KEY,
            body = SupabasePasswordGrantRequest(email = email.trim(), password = password),
        )
        val jwt = auth.accessToken ?: error("Authentication did not return a session token.")
        if (auth.user?.isAnonymous == true) {
            error("Anonymous access is disabled.")
        }
        tokenPrefs.accessToken = jwt
        tokenPrefs.userEmail = auth.user?.email ?: email.trim()
        tokenPrefs.userFullName = auth.user?.userMetadata?.fullName.orEmpty()
    }

    suspend fun signUpWithEmail(
        fullName: String,
        email: String,
        password: String,
    ): Result<SignUpResult> = runFriendly {
        if (!isSupabaseConfigured()) error("Supabase keys are not configured.")
        val trimmedEmail = email.trim()
        val auth = authApi.signUpWithEmail(
            anonKey = BuildConfig.SUPABASE_ANON_KEY,
            body = SupabaseSignUpRequest(
                email = trimmedEmail,
                password = password,
                data = mapOf("full_name" to fullName.trim()),
            ),
        )
        if (auth.user != null && auth.user.identities != null && auth.user.identities.isEmpty()) {
            error("An account with this email already exists. Please sign in or reset your password.")
        }
        if (!auth.accessToken.isNullOrBlank()) {
            tokenPrefs.accessToken = auth.accessToken
            tokenPrefs.userEmail = trimmedEmail
            tokenPrefs.userFullName = fullName.trim()
            SignUpResult(requiresEmailVerification = false, email = trimmedEmail)
        } else {
            SignUpResult(requiresEmailVerification = true, email = trimmedEmail)
        }
    }

    suspend fun resendVerification(email: String): Result<Unit> = runFriendly {
        if (!isSupabaseConfigured()) error("Supabase keys are not configured.")
        authApi.resendVerification(
            anonKey = BuildConfig.SUPABASE_ANON_KEY,
            body = SupabaseResendRequest(type = "signup", email = email.trim()),
        )
    }

    suspend fun sendPasswordReset(email: String): Result<Unit> = runFriendly {
        if (!isSupabaseConfigured()) error("Supabase keys are not configured.")
        authApi.recoverPassword(
            anonKey = BuildConfig.SUPABASE_ANON_KEY,
            body = SupabaseRecoverRequest(email = email.trim()),
        )
    }

    suspend fun signOut() {
        val token = tokenPrefs.accessToken
        if (!token.isNullOrBlank() && isSupabaseConfigured()) {
            try {
                authApi.logout(
                    anonKey = BuildConfig.SUPABASE_ANON_KEY,
                    bearer = "Bearer $token",
                )
            } catch (_: Exception) {
            }
        }
        tokenPrefs.clearAuth()
    }

    suspend fun getProfile(): Result<ProfileResponse> = runFriendly {
        requireToken()
        api.getProfile()
    }

    suspend fun updateProfile(
        fullName: String? = null,
        language: String? = null,
        humorEnabled: Boolean? = null,
        preferredVoiceId: String? = null,
        speechRate: Float? = null,
        languageMode: String? = null,
        responseLength: String? = null,
        soundEnabled: Boolean? = null,
        gamesEnabled: Boolean? = null,
        tasksEnabled: Boolean? = null,
    ): Result<ProfileResponse> = runFriendly {
        requireToken()
        api.updateProfile(
            UpdateProfileRequest(
                fullName = fullName,
                preferredLanguage = language,
                humorEnabled = humorEnabled,
                preferredVoiceId = preferredVoiceId,
                speechRate = speechRate,
                languageMode = languageMode,
                responseLength = responseLength,
                soundEnabled = soundEnabled,
                gamesEnabled = gamesEnabled,
                tasksEnabled = tasksEnabled,
            )
        )
    }

    suspend fun listSessions(): Result<SessionListResponse> = runFriendly {
        requireToken()
        api.listSessions()
    }

    suspend fun getSessionMessages(sessionId: String): Result<SessionHistoryResponse> = runFriendly {
        requireToken()
        api.getSessionMessages(sessionId)
    }

    suspend fun createSession(language: String, humorEnabled: Boolean): Result<SessionCreateResponse> =
        runFriendly {
            requireToken()
            api.createSession(CreateSessionRequest(language = language, humorEnabled = humorEnabled))
        }

    suspend fun sendChat(
        sessionId: String,
        message: String,
        language: String,
        inputType: String,
        responseLength: String? = null,
    ): Result<ChatResponse> = runFriendly {
        requireToken()
        api.sendChat(
            ChatRequest(
                sessionId = sessionId,
                message = message,
                language = language,
                inputType = inputType,
                responseLength = responseLength,
            )
        )
    }

    suspend fun updatePreference(
        sessionId: String,
        mode: String? = null,
        humorEnabled: Boolean? = null,
        language: String? = null,
    ): Result<SessionPreferenceResponse> = runFriendly {
        requireToken()
        api.updatePreference(
            sessionId = sessionId,
            body = UpdatePreferenceRequest(
                mode = mode,
                humorEnabled = humorEnabled,
                preferredLanguage = language,
            ),
        )
    }

    suspend fun getRandomGame(language: String, type: String? = null): Result<GamePayloadDto> =
        runFriendly {
            requireToken()
            api.getRandomGame(language = language, type = type)
        }

    suspend fun deleteSession(sessionId: String): Result<Unit> = runFriendly {
        requireToken()
        api.deleteSession(sessionId)
        Unit
    }

    suspend fun deleteAllMyData(): Result<Unit> = runFriendly {
        requireToken()
        api.deleteAllMyData()
        Unit
    }

    suspend fun listTtsVoices(): Result<TTSVoiceCatalogResponse> = runFriendly {
        api.listTtsVoices()
    }

    suspend fun previewTtsVoice(
        voiceId: String,
        language: String,
        speed: Float,
    ): Result<ByteArray> = runFriendly {
        val resp = api.previewTtsVoice(TTSPreviewRequest(voiceId = voiceId, language = language, speed = speed))
        if (!resp.isSuccessful) error("Voice preview failed (${resp.code()})")
        resp.body()?.bytes() ?: ByteArray(0)
    }

    suspend fun speakTts(
        text: String,
        voiceId: String,
        language: String,
        speed: Float,
    ): Result<Pair<ByteArray, String?>> = runFriendly {
        requireToken()
        val resp = api.speakTts(
            TTSSpeakRequest(text = text, voiceId = voiceId, language = language, speed = speed)
        )
        if (!resp.isSuccessful) error("Speech synthesis failed (${resp.code()})")
        val bytes = resp.body()?.bytes() ?: ByteArray(0)
        val fallbackReason = resp.headers()["X-Sparsha-TTS-Fallback-Reason"]
        bytes to fallbackReason
    }

    suspend fun getWellnessTasks(language: String): Result<WellnessTasksListResponse> = runFriendly {
        requireToken()
        api.getWellnessTasks(language)
    }

    suspend fun logTaskAction(
        taskId: String,
        status: String,
        logId: String? = null,
        note: String? = null,
        durationSpentSeconds: Int? = null,
    ): Result<UserTaskLogDto> = runFriendly {
        requireToken()
        api.logTaskAction(
            taskId = taskId,
            body = TaskActionRequest(
                status = status,
                logId = logId,
                note = note,
                durationSpentSeconds = durationSpentSeconds,
            ),
        )
    }

    private fun requireToken() {
        if (tokenPrefs.accessToken.isNullOrBlank()) {
            error("Please sign in or create an account to continue.")
        }
    }

    private inline fun <T> runFriendly(block: () -> T): Result<T> = try {
        Result.success(block())
    } catch (e: SocketTimeoutException) {
        Result.failure(Exception("The server took too long to respond. Please try again."))
    } catch (e: IOException) {
        Result.failure(Exception("No network connection. Please check your internet and try again."))
    } catch (e: HttpException) {
        val rawBody = try {
            e.response()?.errorBody()?.string().orEmpty()
        } catch (_: Exception) {
            ""
        }
        val parsedMsg = extractErrorMessage(rawBody)
        val msg = when {
            parsedMsg.contains("email not confirmed", ignoreCase = true) ->
                "Please verify your email address before signing in."
            parsedMsg.contains("invalid login credentials", ignoreCase = true) ->
                "Incorrect email or password."
            e.code() == 401 -> {
                tokenPrefs.clearAuth()
                "Your session expired. Please sign in again."
            }
            e.code() == 409 -> "Safety mode stays active for this session."
            parsedMsg.isNotBlank() -> parsedMsg
            else -> "Request error (${e.code()}). Please try again."
        }
        Result.failure(Exception(msg))
    } catch (e: Exception) {
        Result.failure(e)
    }

    private fun extractErrorMessage(body: String): String {
        if (body.isBlank()) return ""
        return try {
            val obj = JSONObject(body)
            obj.optString("msg")
                .ifBlank { obj.optString("error_description") }
                .ifBlank { obj.optString("message") }
                .ifBlank { obj.optString("detail") }
        } catch (_: Exception) {
            ""
        }
    }
}
