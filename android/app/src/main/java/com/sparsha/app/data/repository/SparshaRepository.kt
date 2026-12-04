package com.sparsha.app.data.repository

import com.sparsha.app.BuildConfig
import com.sparsha.app.data.local.TokenPrefs
import com.sparsha.app.data.remote.ChatRequest
import com.sparsha.app.data.remote.ChatResponse
import com.sparsha.app.data.remote.CreateSessionRequest
import com.sparsha.app.data.remote.GamePayloadDto
import com.sparsha.app.data.remote.ProfileResponse
import com.sparsha.app.data.remote.SessionCreateResponse
import com.sparsha.app.data.remote.SessionPreferenceResponse
import com.sparsha.app.data.remote.SparshaApiService
import com.sparsha.app.data.remote.SupabaseAuthApi
import com.sparsha.app.data.remote.SupabasePasswordGrantRequest
import com.sparsha.app.data.remote.SupabaseSignUpRequest
import com.sparsha.app.data.remote.UpdatePreferenceRequest
import com.sparsha.app.data.remote.UpdateProfileRequest
import retrofit2.HttpException
import java.io.IOException
import java.net.SocketTimeoutException
import javax.inject.Inject
import javax.inject.Singleton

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

    suspend fun ensureAuthenticated(): Result<Unit> = runFriendly {
        if (!tokenPrefs.accessToken.isNullOrBlank()) return@runFriendly
        if (!isSupabaseConfigured()) {
            error("Configure SPARSHA_SUPABASE_URL and SPARSHA_SUPABASE_ANON_KEY in android/gradle.properties or local.properties.")
        }
        val auth = authApi.signUpAnonymous(anonKey = BuildConfig.SUPABASE_ANON_KEY)
        val jwt = auth.accessToken ?: error("Anonymous sign-in did not return an access token.")
        tokenPrefs.accessToken = jwt
        tokenPrefs.isAnonymous = auth.user?.isAnonymous ?: true
    }

    suspend fun signInEmail(email: String, password: String): Result<Unit> = runFriendly {
        if (!isSupabaseConfigured()) {
            error("Supabase keys are not configured.")
        }
        val auth = try {
            authApi.signInWithPassword(
                anonKey = BuildConfig.SUPABASE_ANON_KEY,
                body = SupabasePasswordGrantRequest(email = email, password = password),
            )
        } catch (_: HttpException) {
            authApi.signUpAnonymous(
                anonKey = BuildConfig.SUPABASE_ANON_KEY,
                body = SupabaseSignUpRequest(email = email, password = password),
            )
        }
        val jwt = auth.accessToken ?: error("Check your email confirmation or credentials.")
        tokenPrefs.accessToken = jwt
        tokenPrefs.isAnonymous = false
    }

    suspend fun createSession(language: String, humorEnabled: Boolean): Result<SessionCreateResponse> =
        runFriendly {
            ensureAuthenticated().getOrThrow()
            api.createSession(CreateSessionRequest(language = language, humorEnabled = humorEnabled))
        }

    suspend fun sendChat(
        sessionId: String,
        message: String,
        language: String,
        inputType: String,
    ): Result<ChatResponse> = runFriendly {
        ensureAuthenticated().getOrThrow()
        api.sendChat(
            ChatRequest(
                sessionId = sessionId,
                message = message,
                language = language,
                inputType = inputType,
            )
        )
    }

    suspend fun updatePreference(
        sessionId: String,
        mode: String? = null,
        humorEnabled: Boolean? = null,
        language: String? = null,
    ): Result<SessionPreferenceResponse> = runFriendly {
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
            ensureAuthenticated().getOrThrow()
            api.getRandomGame(language = language, type = type)
        }

    suspend fun updateProfile(
        language: String? = null,
        humorEnabled: Boolean? = null,
    ): Result<ProfileResponse> = runFriendly {
        ensureAuthenticated().getOrThrow()
        api.updateProfile(
            UpdateProfileRequest(
                preferredLanguage = language,
                humorEnabled = humorEnabled,
            )
        )
    }

    suspend fun deleteSession(sessionId: String): Result<Unit> = runFriendly {
        api.deleteSession(sessionId)
        Unit
    }

    suspend fun deleteAllMyData(): Result<Unit> = runFriendly {
        if (!tokenPrefs.accessToken.isNullOrBlank()) {
            api.deleteAllMyData()
        }
        tokenPrefs.clearAuth()
    }

    private inline fun <T> runFriendly(block: () -> T): Result<T> = try {
        Result.success(block())
    } catch (e: SocketTimeoutException) {
        Result.failure(Exception("The server took too long to respond. Please try again."))
    } catch (e: IOException) {
        Result.failure(Exception("No network connection. Please check your internet and try again."))
    } catch (e: HttpException) {
        val msg = when (e.code()) {
            401 -> "Session expired. Please reconnect."
            409 -> "Safety mode stays active for this session."
            else -> "Server error (${e.code()}). Please try again."
        }
        Result.failure(Exception(msg))
    } catch (e: Exception) {
        Result.failure(e)
    }
}
