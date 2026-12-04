package com.chuanzhibei.explorer

import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import java.util.Locale

/**
 * 系统 TTS 封装。
 *
 * Android WebView 不实现 Web Speech API（window.speechSynthesis 不存在），
 * 前端「语音播报」会直接报「不支持」。这里用系统 TTS 顶上，
 * 由注入的 native-bridge.js 把 speechSynthesis.speak() 转成原生调用。
 */
class TtsEngine(context: Context) {

    private val appContext = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null

    @Volatile
    var ready: Boolean = false
        private set

    /** (utteranceId, event) —— event 取 start / end / error */
    var onEvent: ((String, String) -> Unit)? = null

    fun init() {
        if (tts != null) return
        tts = TextToSpeech(appContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val result = tts?.setLanguage(Locale.SIMPLIFIED_CHINESE)
                ready = result != TextToSpeech.LANG_MISSING_DATA &&
                    result != TextToSpeech.LANG_NOT_SUPPORTED
                tts?.setSpeechRate(0.95f)
                Log.i(TAG, "TTS init success, chineseReady=$ready")
            } else {
                Log.w(TAG, "TTS init failed, status=$status")
            }
        }
        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) = emit(utteranceId, "start")
            override fun onDone(utteranceId: String?) = emit(utteranceId, "end")

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) = emit(utteranceId, "error")

            override fun onError(utteranceId: String?, errorCode: Int) = emit(utteranceId, "error")
            override fun onStop(utteranceId: String?, interrupted: Boolean) = emit(utteranceId, "end")
        })
    }

    private fun emit(id: String?, event: String) {
        if (id == null) return
        main.post { onEvent?.invoke(id, event) }
    }

    fun speak(id: String, text: String, rate: Float, pitch: Float) {
        val engine = tts
        if (engine == null || text.isBlank()) {
            emit(id, "error")
            return
        }
        engine.setSpeechRate(rate.coerceIn(0.5f, 2.0f))
        engine.setPitch(pitch.coerceIn(0.5f, 2.0f))
        val params = Bundle()
        val queued = engine.speak(text, TextToSpeech.QUEUE_FLUSH, params, id)
        if (queued != TextToSpeech.SUCCESS) emit(id, "error")
    }

    fun stop() {
        tts?.stop()
    }

    fun shutdown() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (e: Exception) {
            Log.w(TAG, "shutdown: ${e.message}")
        }
        tts = null
    }

    companion object {
        private const val TAG = "TtsEngine"
    }
}
