package com.sparsha.app.data.remote

import com.google.gson.annotations.SerializedName

data class SupabaseSignUpRequest(
    val email: String? = null,
    val password: String? = null,
)

data class SupabasePasswordGrantRequest(
    val email: String,
    val password: String,
)

data class SupabaseUserDto(
    val id: String? = null,
    @SerializedName("is_anonymous") val isAnonymous: Boolean? = null,
)

data class SupabaseAuthResponse(
    @SerializedName("access_token") val accessToken: String? = null,
    @SerializedName("refresh_token") val refreshToken: String? = null,
    val user: SupabaseUserDto? = null,
)

data class CreateSessionRequest(
    val language: String? = null,
    @SerializedName("humor_enabled") val humorEnabled: Boolean? = null,
)

data class SessionCreateResponse(
    @SerializedName("session_id") val sessionId: String,
    @SerializedName("current_mode") val currentMode: String,
    @SerializedName("preferred_language") val preferredLanguage: String,
    @SerializedName("humor_enabled") val humorEnabled: Boolean,
    @SerializedName("welcome_message") val welcomeMessage: String,
    @SerializedName("created_at") val createdAt: String,
)

data class UpdatePreferenceRequest(
    val mode: String? = null,
    @SerializedName("humor_enabled") val humorEnabled: Boolean? = null,
    @SerializedName("preferred_language") val preferredLanguage: String? = null,
)

data class SessionPreferenceResponse(
    @SerializedName("session_id") val sessionId: String,
    @SerializedName("current_mode") val currentMode: String,
    @SerializedName("interaction_preference") val interactionPreference: String,
    @SerializedName("humor_rejected") val humorRejected: Boolean,
    @SerializedName("humor_enabled") val humorEnabled: Boolean,
    @SerializedName("preferred_language") val preferredLanguage: String,
)

data class ChatRequest(
    @SerializedName("session_id") val sessionId: String,
    val message: String,
    val language: String,
    @SerializedName("input_type") val inputType: String,
)

data class CrisisResourceDto(
    val id: String,
    val name: String,
    val number: String,
    @SerializedName("tel_uri") val telUri: String,
    val description: String,
    val hours: String,
)

data class GameContentDto(
    val prompt: String? = null,
    @SerializedName("option_a") val optionA: String? = null,
    @SerializedName("option_b") val optionB: String? = null,
    @SerializedName("follow_up") val followUp: String? = null,
    val emojis: String? = null,
    val hint: String? = null,
    val options: List<String>? = null,
    val answer: String? = null,
    val explanation: String? = null,
    val question: String? = null,
    val setup: String? = null,
    val punchline: String? = null,
)

data class GamePayloadDto(
    val id: String,
    @SerializedName("game_type") val gameType: String,
    val language: String,
    val content: GameContentDto,
)

data class ChatResponse(
    val reply: String,
    val mode: String,
    val game: GamePayloadDto? = null,
    @SerializedName("safety_level") val safetyLevel: String,
    @SerializedName("show_help_card") val showHelpCard: Boolean,
    @SerializedName("crisis_resources") val crisisResources: List<CrisisResourceDto> = emptyList(),
)

data class ProfileResponse(
    val id: String,
    @SerializedName("preferred_language") val preferredLanguage: String,
    @SerializedName("humor_enabled") val humorEnabled: Boolean,
    @SerializedName("voice_pref") val voicePref: String,
)

data class UpdateProfileRequest(
    @SerializedName("preferred_language") val preferredLanguage: String? = null,
    @SerializedName("humor_enabled") val humorEnabled: Boolean? = null,
    @SerializedName("voice_pref") val voicePref: String? = null,
)

data class DeleteResponse(
    val deleted: Boolean,
    val detail: String,
)
