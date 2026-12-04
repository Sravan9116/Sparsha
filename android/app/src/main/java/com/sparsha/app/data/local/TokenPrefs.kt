package com.sparsha.app.data.local

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Stores ONLY auth session tokens and non-sensitive UI preferences (language, humor, mute).
 * Passwords, conversation messages, and microphone audio are NEVER stored in SharedPreferences.
 */
@Singleton
class TokenPrefs @Inject constructor(
    @ApplicationContext context: Context,
) {
    private val prefs = context.getSharedPreferences("sparsha_prefs", Context.MODE_PRIVATE)

    var accessToken: String?
        get() = prefs.getString(KEY_ACCESS_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_ACCESS_TOKEN, value).apply()

    var userEmail: String?
        get() = prefs.getString(KEY_USER_EMAIL, null)
        set(value) = prefs.edit().putString(KEY_USER_EMAIL, value).apply()

    var userFullName: String
        get() = prefs.getString(KEY_USER_NAME, "") ?: ""
        set(value) = prefs.edit().putString(KEY_USER_NAME, value).apply()

    var preferredLanguage: String
        get() = prefs.getString(KEY_LANGUAGE, "en") ?: "en"
        set(value) = prefs.edit().putString(KEY_LANGUAGE, value).apply()

    var humorEnabled: Boolean
        get() = prefs.getBoolean(KEY_HUMOR, true)
        set(value) = prefs.edit().putBoolean(KEY_HUMOR, value).apply()

    var voiceMuted: Boolean
        get() = prefs.getBoolean(KEY_MUTED, false)
        set(value) = prefs.edit().putBoolean(KEY_MUTED, value).apply()

    var preferredVoiceId: String
        get() = prefs.getString(KEY_VOICE_ID, "en-IN-NeerjaExpressiveNeural") ?: "en-IN-NeerjaExpressiveNeural"
        set(value) = prefs.edit().putString(KEY_VOICE_ID, value).apply()

    var speechRate: Float
        get() = prefs.getFloat(KEY_SPEECH_RATE, 1.0f)
        set(value) = prefs.edit().putFloat(KEY_SPEECH_RATE, value).apply()

    var languageMode: String
        get() = prefs.getString(KEY_LANGUAGE_MODE, "auto") ?: "auto"
        set(value) = prefs.edit().putString(KEY_LANGUAGE_MODE, value).apply()

    var responseLength: String
        get() = prefs.getString(KEY_RESPONSE_LENGTH, "short") ?: "short"
        set(value) = prefs.edit().putString(KEY_RESPONSE_LENGTH, value).apply()

    fun clearAuth() {
        prefs.edit()
            .remove(KEY_ACCESS_TOKEN)
            .remove(KEY_USER_EMAIL)
            .remove(KEY_USER_NAME)
            .apply()
    }

    private companion object {
        const val KEY_ACCESS_TOKEN = "access_token"
        const val KEY_USER_EMAIL = "user_email"
        const val KEY_USER_NAME = "user_full_name"
        const val KEY_LANGUAGE = "preferred_language"
        const val KEY_HUMOR = "humor_enabled"
        const val KEY_MUTED = "voice_muted"
        const val KEY_VOICE_ID = "preferred_voice_id"
        const val KEY_SPEECH_RATE = "speech_rate"
        const val KEY_LANGUAGE_MODE = "language_mode"
        const val KEY_RESPONSE_LENGTH = "response_length"
    }
}
