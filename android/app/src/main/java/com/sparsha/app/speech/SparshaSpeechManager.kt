package com.sparsha.app.speech

import android.content.Context
import android.content.Intent
import android.media.MediaPlayer
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import java.util.Locale
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Wraps Android SpeechRecognizer (en-IN / te-IN) and TextToSpeech.
 * Raw audio is never captured or persisted by the app; only transient transcripts are surfaced.
 */
@Singleton
class SparshaSpeechManager @Inject constructor(
    @ApplicationContext private val context: Context,
) : TextToSpeech.OnInitListener {

    private var speechRecognizer: SpeechRecognizer? = null
    private var tts: TextToSpeech? = TextToSpeech(context, this)
    private var ttsReady = false
    private var mediaPlayer: MediaPlayer? = null
    private var activeTempAudio: File? = null

    val isRecognitionAvailable: Boolean
        get() = SpeechRecognizer.isRecognitionAvailable(context)

    override fun onInit(status: Int) {
        ttsReady = (status == TextToSpeech.SUCCESS)
    }

    fun startListening(
        languageCode: String,
        onPartialOrFinal: (String) -> Unit,
        onListeningChanged: (Boolean) -> Unit,
        onError: (String) -> Unit,
    ) {
        if (!isRecognitionAvailable) {
            onError(
                if (languageCode == "te") {
                    "ఈ డివైజ్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు—దయచేసి టైప్ చేయండి."
                } else {
                    "Speech recognition is unavailable on this device—text input is ready below."
                }
            )
            return
        }

        stopListening()
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        speechRecognizer = recognizer

        val localeTag = if (languageCode == "te") "te-IN" else "en-IN"
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, localeTag)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, localeTag)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        }

        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                onListeningChanged(true)
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}

            override fun onEndOfSpeech() {
                onListeningChanged(false)
            }

            override fun onError(error: Int) {
                onListeningChanged(false)
                val friendly = when (error) {
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ->
                        "Microphone permission needed—you can type anytime instead."
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
                        if (languageCode == "te") {
                            "మాట స్పష్టంగా వినిపించలేదు. మళ్ళీ ప్రయత్నించండి లేదా టైప్ చేయండి."
                        } else {
                            "Didn't catch that clearly—try again or type below."
                        }
                    else ->
                        "Voice input paused—text input is always available below."
                }
                onError(friendly)
            }

            override fun onResults(results: Bundle?) {
                onListeningChanged(false)
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val text = matches?.firstOrNull().orEmpty().trim()
                if (text.isNotEmpty()) {
                    onPartialOrFinal(text)
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val text = matches?.firstOrNull().orEmpty().trim()
                if (text.isNotEmpty()) {
                    onPartialOrFinal(text)
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        recognizer.startListening(intent)
    }

    fun stopListening() {
        try {
            speechRecognizer?.stopListening()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        } finally {
            speechRecognizer = null
        }
    }

    fun playAudioBytes(audioBytes: ByteArray, onComplete: () -> Unit = {}) {
        stopSpeaking()
        if (audioBytes.isEmpty()) {
            onComplete()
            return
        }
        try {
            val tempFile = File.createTempFile("sparsha_tts_", ".mp3", context.cacheDir)
            tempFile.writeBytes(audioBytes)
            activeTempAudio = tempFile
            mediaPlayer = MediaPlayer().apply {
                setDataSource(tempFile.absolutePath)
                setOnCompletionListener {
                    stopSpeaking()
                    onComplete()
                }
                setOnErrorListener { _, _, _ ->
                    stopSpeaking()
                    onComplete()
                    true
                }
                prepare()
                start()
            }
        } catch (_: Exception) {
            stopSpeaking()
            onComplete()
        }
    }

    fun speak(text: String, languageCode: String, muted: Boolean, speechRate: Float = 1.0f) {
        if (muted || !ttsReady || text.isBlank()) return
        stopSpeaking()
        val hasTelugu = text.any { it in '\u0C00'..'\u0C7F' }
        val locale = if (hasTelugu || languageCode == "te") Locale("te", "IN") else Locale("en", "IN")
        tts?.language = locale
        tts?.setSpeechRate(speechRate.coerceIn(0.70f, 1.40f))
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "sparsha_${System.currentTimeMillis()}")
    }

    fun stopSpeaking() {
        try {
            mediaPlayer?.stop()
        } catch (_: Exception) {
        }
        try {
            mediaPlayer?.release()
        } catch (_: Exception) {
        }
        mediaPlayer = null
        activeTempAudio?.delete()
        activeTempAudio = null
        tts?.stop()
    }

    fun release() {
        stopListening()
        tts?.stop()
        tts?.shutdown()
        tts = null
    }
}
