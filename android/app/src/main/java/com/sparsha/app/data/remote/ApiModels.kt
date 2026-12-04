package com.sparsha.app.data.remote

import com.google.gson.annotations.SerializedName

data class SupabaseSignUpRequest(
    val email: String,
    val password: String,
    val data: Map<String, String> = emptyMap(),
)

data class SupabasePasswordGrantRequest(
    val email: String,
    val password: String,
)

data class SupabaseRecoverRequest(
    val email: String,
)

data class SupabaseResendRequest(
    val type: String = "signup",
    val email: String,
)

data class SupabaseUserMetadataDto(
    @SerializedName("full_name") val fullName: String? = null,
)

data class SupabaseUserDto(
    val id: String? = null,
    val email: String? = null,
    @SerializedName("is_anonymous") val isAnonymous: Boolean? = null,
    @SerializedName("email_confirmed_at") val emailConfirmedAt: String? = null,
    @SerializedName("user_metadata") val userMetadata: SupabaseUserMetadataDto? = null,
    val identities: List<Map<String, Any>>? = null,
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

data class SessionSummaryDto(
    @SerializedName("session_id") val sessionId: String,
    @SerializedName("current_mode") val currentMode: String,
    val preview: String,
    @SerializedName("created_at") val createdAt: String,
)

data class SessionListResponse(
    val sessions: List<SessionSummaryDto> = emptyList(),
)

data class MessageItemDto(
    val id: String,
    val role: String,
    val content: String,
    val mode: String,
    @SerializedName("created_at") val createdAt: String,
)

data class SessionHistoryResponse(
    @SerializedName("session_id") val sessionId: String,
    @SerializedName("current_mode") val currentMode: String,
    val messages: List<MessageItemDto> = emptyList(),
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
    @SerializedName("response_length") val responseLength: String? = null,
)

data class QuizQuestionDto(
    val q: String,
    val options: List<String> = emptyList(),
    val answer: String,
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
    val title: String? = null,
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
    @SerializedName("seed_word") val seedWord: String? = null,
    @SerializedName("accepted_words") val acceptedWords: List<String>? = null,
    val items: List<String>? = null,
    @SerializedName("reveal_seconds") val revealSeconds: Int? = null,
    val questions: List<QuizQuestionDto>? = null,
)

data class GamePayloadDto(
    val id: String,
    @SerializedName("game_type") val gameType: String,
    val language: String,
    val content: GameContentDto,
)

data class WellnessTaskDto(
    val id: String,
    val category: String,
    @SerializedName("duration_seconds") val durationSeconds: Int,
    val title: String,
    @SerializedName("title_en") val titleEn: String,
    @SerializedName("title_te") val titleTe: String,
    val description: String,
    val steps: List<String> = emptyList(),
)

data class UserTaskLogDto(
    val id: String,
    @SerializedName("user_id") val userId: String,
    @SerializedName("task_id") val taskId: String,
    val status: String,
    val note: String? = null,
    @SerializedName("duration_spent_seconds") val durationSpentSeconds: Int? = null,
    @SerializedName("started_at") val startedAt: String,
    @SerializedName("completed_at") val completedAt: String? = null,
)

data class WellnessTasksListResponse(
    val tasks: List<WellnessTaskDto> = emptyList(),
    @SerializedName("recent_logs") val recentLogs: List<UserTaskLogDto> = emptyList(),
)

data class TaskActionRequest(
    val status: String,
    @SerializedName("log_id") val logId: String? = null,
    val note: String? = null,
    @SerializedName("duration_spent_seconds") val durationSpentSeconds: Int? = null,
)

data class TaskHistoryResponse(
    val logs: List<UserTaskLogDto> = emptyList(),
)

data class VoiceOptionDto(
    val id: String,
    val name: String,
    val gender: String,
    @SerializedName("voice_type") val voiceType: String,
    val language: String,
    @SerializedName("language_code") val languageCode: String,
    val locale: String,
    val provider: String,
    @SerializedName("supports_telugu") val supportsTelugu: Boolean,
    @SerializedName("paired_telugu_voice_id") val pairedTeluguVoiceId: String,
    @SerializedName("limitation_note") val limitationNote: String? = null,
    val description: String = "",
)

data class TTSVoiceCatalogResponse(
    val voices: List<VoiceOptionDto> = emptyList(),
)

data class TTSPreviewRequest(
    @SerializedName("voice_id") val voiceId: String,
    val language: String = "en",
    val speed: Float = 1.0f,
)

data class TTSSpeakRequest(
    val text: String,
    @SerializedName("voice_id") val voiceId: String? = null,
    val language: String? = null,
    val speed: Float = 1.0f,
)

data class ChatResponse(
    val reply: String,
    val mode: String,
    @SerializedName("language_used") val languageUsed: String? = null,
    @SerializedName("response_length") val responseLength: String? = null,
    val game: GamePayloadDto? = null,
    @SerializedName("suggested_task") val suggestedTask: WellnessTaskDto? = null,
    @SerializedName("safety_level") val safetyLevel: String,
    @SerializedName("show_help_card") val showHelpCard: Boolean,
    @SerializedName("crisis_resources") val crisisResources: List<CrisisResourceDto> = emptyList(),
    @SerializedName("stop_voice") val stopVoice: Boolean = false,
)

data class ProfileResponse(
    val id: String,
    @SerializedName("full_name") val fullName: String = "",
    val email: String? = null,
    @SerializedName("avatar_url") val avatarUrl: String? = null,
    @SerializedName("preferred_language") val preferredLanguage: String,
    @SerializedName("humor_enabled") val humorEnabled: Boolean,
    @SerializedName("voice_pref") val voicePref: String,
    @SerializedName("preferred_voice_id") val preferredVoiceId: String = "en-IN-NeerjaExpressiveNeural",
    @SerializedName("speech_rate") val speechRate: Float = 1.0f,
    @SerializedName("language_mode") val languageMode: String = "auto",
    @SerializedName("response_length") val responseLength: String = "short",
    @SerializedName("sound_enabled") val soundEnabled: Boolean = true,
    @SerializedName("games_enabled") val gamesEnabled: Boolean = true,
    @SerializedName("tasks_enabled") val tasksEnabled: Boolean = true,
)

data class UpdateProfileRequest(
    @SerializedName("full_name") val fullName: String? = null,
    @SerializedName("preferred_language") val preferredLanguage: String? = null,
    @SerializedName("humor_enabled") val humorEnabled: Boolean? = null,
    @SerializedName("voice_pref") val voicePref: String? = null,
    @SerializedName("preferred_voice_id") val preferredVoiceId: String? = null,
    @SerializedName("speech_rate") val speechRate: Float? = null,
    @SerializedName("language_mode") val languageMode: String? = null,
    @SerializedName("response_length") val responseLength: String? = null,
    @SerializedName("sound_enabled") val soundEnabled: Boolean? = null,
    @SerializedName("games_enabled") val gamesEnabled: Boolean? = null,
    @SerializedName("tasks_enabled") val tasksEnabled: Boolean? = null,
)

data class DeleteResponse(
    val deleted: Boolean,
    val detail: String,
)
