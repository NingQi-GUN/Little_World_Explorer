package com.chuanzhibei.explorer

import android.util.Log
import android.webkit.JavascriptInterface

/**
 * 注入到页面里的 window.AndroidBridge。
 *
 * 全部方法都会被 WebView 在 JS 线程调用，涉及 UI 的操作统一切回主线程。
 */
class JsBridge(private val activity: MainActivity) {

    @JavascriptInterface
    fun platform(): String = "android"

    @JavascriptInterface
    fun appVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun getServerBase(): String = activity.prefs.serverBase

    @JavascriptInterface
    fun setServerBase(url: String?) {
        activity.setServerBase(normalize(url ?: ""))
    }

    @JavascriptInterface
    fun speak(id: String?, text: String?, rate: Float, pitch: Float) {
        val safeId = id ?: return
        activity.speak(safeId, text ?: "", rate, pitch)
    }

    @JavascriptInterface
    fun stopSpeak() {
        activity.tts.stop()
    }

    @JavascriptInterface
    fun toast(message: String?) {
        activity.toast(message ?: "")
    }

    @JavascriptInterface
    fun vibrate(millis: Int) {
        activity.vibrate(millis.coerceIn(10, 400).toLong())
    }

    @JavascriptInterface
    fun log(level: String?, message: String?) {
        Log.i("WebApp", "[${level ?: "log"}] ${message ?: ""}")
    }

    @JavascriptInterface
    fun openSettings() {
        activity.runOnUiThread { activity.openSettings() }
    }

    private fun normalize(raw: String): String {
        var value = raw.trim()
        if (value.isEmpty()) return ""
        if (!value.startsWith("http://") && !value.startsWith("https://")) {
            value = "http://$value"
        }
        return value.trimEnd('/')
    }
}
