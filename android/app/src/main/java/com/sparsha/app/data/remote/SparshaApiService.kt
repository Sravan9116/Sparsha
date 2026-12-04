package com.sparsha.app.data.remote

import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.Streaming

interface SparshaApiService {
    @GET("/api/sessions")
    suspend fun listSessions(): SessionListResponse

    @GET("/api/session/{sessionId}/messages")
    suspend fun getSessionMessages(@Path("sessionId") sessionId: String): SessionHistoryResponse

    @POST("/api/session")
    suspend fun createSession(@Body body: CreateSessionRequest): SessionCreateResponse

    @DELETE("/api/session/{sessionId}")
    suspend fun deleteSession(@Path("sessionId") sessionId: String): DeleteResponse

    @PATCH("/api/session/{sessionId}/preference")
    suspend fun updatePreference(
        @Path("sessionId") sessionId: String,
        @Body body: UpdatePreferenceRequest,
    ): SessionPreferenceResponse

    @POST("/api/chat")
    suspend fun sendChat(@Body body: ChatRequest): ChatResponse

    @GET("/api/games/random")
    suspend fun getRandomGame(
        @Query("language") language: String,
        @Query("type") type: String? = null,
    ): GamePayloadDto

    @GET("/api/me/profile")
    suspend fun getProfile(): ProfileResponse

    @PATCH("/api/me/profile")
    suspend fun updateProfile(@Body body: UpdateProfileRequest): ProfileResponse

    @DELETE("/api/me/data")
    suspend fun deleteAllMyData(): DeleteResponse

    @GET("/api/tts/voices")
    suspend fun listTtsVoices(): TTSVoiceCatalogResponse

    @Streaming
    @POST("/api/tts/preview")
    suspend fun previewTtsVoice(@Body body: TTSPreviewRequest): Response<ResponseBody>

    @Streaming
    @POST("/api/tts/speak")
    suspend fun speakTts(@Body body: TTSSpeakRequest): Response<ResponseBody>

    @GET("/api/tasks")
    suspend fun getWellnessTasks(@Query("language") language: String): WellnessTasksListResponse

    @POST("/api/tasks/{taskId}/log")
    suspend fun logTaskAction(
        @Path("taskId") taskId: String,
        @Body body: TaskActionRequest,
    ): UserTaskLogDto
}

interface SupabaseAuthApi {
    @POST("/auth/v1/signup")
    suspend fun signUpWithEmail(
        @Header("apikey") anonKey: String,
        @Body body: SupabaseSignUpRequest,
    ): SupabaseAuthResponse

    @POST("/auth/v1/token?grant_type=password")
    suspend fun signInWithPassword(
        @Header("apikey") anonKey: String,
        @Body body: SupabasePasswordGrantRequest,
    ): SupabaseAuthResponse

    @POST("/auth/v1/recover")
    suspend fun recoverPassword(
        @Header("apikey") anonKey: String,
        @Body body: SupabaseRecoverRequest,
    )

    @POST("/auth/v1/resend")
    suspend fun resendVerification(
        @Header("apikey") anonKey: String,
        @Body body: SupabaseResendRequest,
    )

    @GET("/auth/v1/user")
    suspend fun getUser(
        @Header("apikey") anonKey: String,
        @Header("Authorization") bearer: String,
    ): SupabaseUserDto

    @POST("/auth/v1/logout")
    suspend fun logout(
        @Header("apikey") anonKey: String,
        @Header("Authorization") bearer: String,
    )
}
