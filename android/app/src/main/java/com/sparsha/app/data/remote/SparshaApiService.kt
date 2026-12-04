package com.sparsha.app.data.remote

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface SparshaApiService {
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
}

interface SupabaseAuthApi {
    @POST("/auth/v1/signup")
    suspend fun signUpAnonymous(
        @Header("apikey") anonKey: String,
        @Body body: SupabaseSignUpRequest = SupabaseSignUpRequest(),
    ): SupabaseAuthResponse

    @POST("/auth/v1/token?grant_type=password")
    suspend fun signInWithPassword(
        @Header("apikey") anonKey: String,
        @Body body: SupabasePasswordGrantRequest,
    ): SupabaseAuthResponse
}
