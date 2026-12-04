package com.sparsha.app.data.local

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Stores ONLY auth token and non-sensitive UI preferences (language, humor, mute).
 * Conversation messages and microphone audio are NEVER stored in local preferences.
 */
@Singleton
class TokenPrefs @Inject constructor(
    @ApplicationContext context: Context,
) {
    private val prefs = context.getSharedPreferences("sparsha_prefs", Context.MODE_PRIVATE)

    var accessToken: String?
        get() = prefs.getString(KEY_ACCESS_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_ACCESS_TOKEN, value).apply()

    var isAnonymous: Boolean
        get() = prefs.getBoolean(KEY_IS_ANON, true)
        set(value) = prefs.edit().putBoolean(KEY_IS_ANON, value).apply()

    var preferredLanguage: String
        get() = prefs.getString(KEY_LANGUAGE, "en") ?: "en"
        set(value) = prefs.edit().putString(KEY_LANGUAGE, value).apply()

    var humorEnabled: Boolean
        get() = prefs.getBoolean(KEY_HUMOR, true)
        set(value) = prefs.edit().putBoolean(KEY_HUMOR, value).apply()

    var voiceMuted: Boolean
        get() = prefs.getBoolean(KEY_MUTED, false)
        set(value) = prefs.edit().putBoolean(KEY_MUTED, value).apply()

    fun clearAuth() {
        prefs.edit()
            .remove(KEY_ACCESS_TOKEN)
            .putBoolean(KEY_IS_ANON, true)
            .apply()
    }

    private companion object {
        const val KEY_ACCESS_TOKEN = "access_token"
        const val KEY_IS_ANON = "is_anonymous"
        const val KEY_LANGUAGE = "preferred_language"
        const val KEY_HUMOR = "humor_enabled"
        const val KEY_MUTED = "voice_muted"
    }
}
