package com.chuanzhibei.explorer

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.DialogInterface
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.ImageButton
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * 小小探索家 Android 壳。
 *
 * 原生只负责「容器 + 硬件能力」：
 *  - 用 WebViewAssetLoader 以 https 源加载内嵌的 index.html（保证 getUserMedia 可用）
 *  - 相机权限、相册选择
 *  - 系统 TTS（WebView 没有 Web Speech 合成）
 *  - 服务器地址配置（局域网 Flask）
 * 具体业务逻辑仍然在前端 index.html 里，和 Web 版共用同一套代码。
 */
class MainActivity : AppCompatActivity() {

    lateinit var prefs: AppPrefs
    lateinit var tts: TtsEngine

    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private lateinit var splash: View
    private lateinit var errorView: View
    private lateinit var errorHint: TextView
    private lateinit var settingsButton: ImageButton

    private var pendingPermission: PermissionRequest? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var lastBackPressed = 0L

    private val cameraPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val request = pendingPermission
            pendingPermission = null
            if (request == null) return@registerForActivityResult
            if (granted) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
            } else {
                request.deny()
                toast(getString(R.string.camera_denied))
            }
        }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = pendingFileCallback ?: return@registerForActivityResult
            pendingFileCallback = null
            if (result.resultCode != Activity.RESULT_OK) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }
            val data = result.data
            val uris: Array<Uri>? = when {
                data?.clipData != null -> {
                    val clip = data.clipData!!
                    Array(clip.itemCount) { index -> clip.getItemAt(index).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> null
            }
            callback.onReceiveValue(uris)
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = AppPrefs(this)
        setContentView(R.layout.activity_main)
        bindViews()

        tts = TtsEngine(this)
        tts.onEvent = { id, event ->
            runOnUiThread {
                val payload = "window.__nbTts&&window.__nbTts(" +
                    JSONObject.quote(id) + "," + JSONObject.quote(event) + ")"
                if (::webView.isInitialized) webView.evaluateJavascript(payload, null)
            }
        }
        tts.init()

        setupWebView()

        webView.loadUrl(ENTRY_URL)

        if (!prefs.firstRunDone) {
            prefs.firstRunDone = true
            webView.postDelayed({ if (!isFinishing) openSettings(firstRun = true) }, 700)
        }
    }

    private fun bindViews() {
        webView = findViewById(R.id.webView)
        splash = findViewById(R.id.splash)
        errorView = findViewById(R.id.errorView)
        errorHint = findViewById(R.id.errorHint)
        settingsButton = findViewById(R.id.settingsButton)

        settingsButton.setOnClickListener { openSettings() }
        findViewById<MaterialButton>(R.id.retryButton).setOnClickListener {
            errorView.visibility = View.GONE
            splash.alpha = 1f
            splash.visibility = View.VISIBLE
            webView.reload()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_DOMAIN)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        @Suppress("DEPRECATION")
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.javaScriptCanOpenWindowsAutomatically = true
        settings.userAgentString = settings.userAgentString + " LittleExplorerApp/1.0"

        webView.setBackgroundColor(ContextCompat.getColor(this, R.color.forest_deep))
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.isVerticalScrollBarEnabled = false
        webView.addJavascriptInterface(JsBridge(this), "AndroidBridge")

        if (BuildConfig.DEBUG) {
            @Suppress("DEPRECATION")
            WebView.setWebContentsDebuggingEnabled(true)
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                hideSplash()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    showError(error?.description?.toString() ?: "")
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                runOnUiThread { grantWebPermission(request) }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                pendingFileCallback?.onReceiveValue(null)
                pendingFileCallback = filePathCallback
                return try {
                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                    }
                    fileChooserLauncher.launch(Intent.createChooser(intent, "选择照片"))
                    true
                } catch (e: Exception) {
                    Log.w(TAG, "file chooser failed: ${e.message}")
                    pendingFileCallback = null
                    false
                }
            }

            override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                consoleMessage ?: return true
                Log.d("WebConsole", "${consoleMessage.message()} @${consoleMessage.lineNumber()}")
                return true
            }
        }
    }

    /** WebView 的 getUserMedia 需要「应用有相机权限」+「页面请求被授予」两步。 */
    private fun grantWebPermission(request: PermissionRequest) {
        val wantsCamera = request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
        val hasCamera = ContextCompat.checkSelfPermission(
            this, Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED

        if (wantsCamera && !hasCamera) {
            pendingPermission = request
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
            return
        }
        val grantable = request.resources
            .filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
            .toTypedArray()
        if (grantable.isNotEmpty()) request.grant(grantable) else request.deny()
    }

    private fun hideSplash() {
        if (splash.visibility != View.VISIBLE) return
        splash.animate()
            .alpha(0f)
            .setDuration(320)
            .withEndAction { splash.visibility = View.GONE }
            .start()
    }

    private fun showError(detail: String) {
        errorHint.text = if (detail.isBlank()) getString(R.string.error_hint) else detail
        errorView.visibility = View.VISIBLE
        hideSplash()
    }

    // ---------------------------------------------------------------- 原生能力

    fun toast(message: String) {
        runOnUiThread {
            if (message.isNotBlank()) Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
        }
    }

    fun vibrate(millis: Long) {
        val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (getSystemService(VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            getSystemService(VIBRATOR_SERVICE) as? Vibrator
        }
        vibrator ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(
                    VibrationEffect.createOneShot(millis, VibrationEffect.DEFAULT_AMPLITUDE)
                )
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(millis)
            }
        } catch (e: Exception) {
            Log.w(TAG, "vibrate failed: ${e.message}")
        }
    }

    fun speak(id: String, text: String, rate: Float, pitch: Float) {
        tts.speak(id, text, rate, pitch)
    }

    fun setServerBase(value: String) {
        prefs.serverBase = value
    }

    // ---------------------------------------------------------------- 设置页

    fun openSettings(firstRun: Boolean = false) {
        if (isFinishing || isDestroyed) return
        val view = layoutInflater.inflate(R.layout.dialog_settings, null)
        val input = view.findViewById<EditText>(R.id.serverInput)
        val status = view.findViewById<TextView>(R.id.testStatus)

        input.setText(prefs.serverBase)
        status.text = if (prefs.serverBase.isEmpty()) {
            "当前：演示模式（不连服务器）"
        } else {
            "当前：${prefs.serverBase}"
        }

        val dialog = MaterialAlertDialogBuilder(this)
            .setTitle(R.string.settings_title)
            .setIcon(R.drawable.ic_paw)
            .setView(view)
            .setPositiveButton(R.string.save_reload, null)
            .setNeutralButton(R.string.demo_mode, null)
            .setNegativeButton(R.string.cancel, null)
            .create()

        dialog.setOnShowListener {
            dialog.getButton(DialogInterface.BUTTON_POSITIVE).setOnClickListener {
                val base = normalizeServer(input.text.toString())
                prefs.serverBase = base
                dialog.dismiss()
                webView.reload()
                toast(if (base.isEmpty()) "已切换到演示模式" else "已保存：$base")
            }
            dialog.getButton(DialogInterface.BUTTON_NEUTRAL).setOnClickListener {
                prefs.serverBase = ""
                dialog.dismiss()
                webView.reload()
                toast("已切换到演示模式")
            }
            view.findViewById<MaterialButton>(R.id.testButton).setOnClickListener {
                testConnection(input.text.toString(), status)
            }
        }

        dialog.show()
        if (firstRun) {
            status.text = "第一次使用：先填电脑的局域网地址；没开服务器就点「演示模式」"
        }
    }

    private fun testConnection(raw: String, status: TextView) {
        val base = normalizeServer(raw)
        if (base.isEmpty()) {
            status.text = "先填写地址，或点「演示模式」直接体验"
            return
        }
        status.text = "正在连接…"
        thread(name = "health-check") {
            val message = try {
                val conn = (URL("$base/api/health").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 4000
                    readTimeout = 4000
                }
                val code = conn.responseCode
                val body = if (code in 200..299) {
                    conn.inputStream.bufferedReader().use { it.readText() }
                } else {
                    ""
                }
                conn.disconnect()
                if (code !in 200..299) {
                    "❌ 服务器返回 $code"
                } else {
                    val json = JSONObject(body)
                    val targets = json.optInt("targets_count", 0)
                    val glm = if (json.optBoolean("glm_ready", false)) "GLM 已就绪" else "GLM 未配置"
                    "✅ 已连接 · 可识别 $targets 种目标 · $glm"
                }
            } catch (e: Exception) {
                "❌ 连不上：${e.javaClass.simpleName}"
            }
            runOnUiThread { status.text = message }
        }
    }

    private fun normalizeServer(raw: String): String {
        var value = raw.trim()
        if (value.isEmpty()) return ""
        if (!value.startsWith("http://") && !value.startsWith("https://")) {
            value = "http://$value"
        }
        return value.trimEnd('/')
    }

    // ---------------------------------------------------------------- 生命周期

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
            return
        }
        val now = System.currentTimeMillis()
        if (now - lastBackPressed < 2000) {
            super.onBackPressed()
        } else {
            lastBackPressed = now
            toast(getString(R.string.back_again_exit))
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onPause() {
        if (::webView.isInitialized) webView.onPause()
        tts.stop()
        super.onPause()
    }

    override fun onDestroy() {
        tts.shutdown()
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("AndroidBridge")
            webView.destroy()
        }
        super.onDestroy()
    }

    companion object {
        private const val TAG = "MainActivity"
        private const val ASSET_DOMAIN = "appassets.androidplatform.net"
        private const val ENTRY_URL = "https://$ASSET_DOMAIN/assets/index.html"
    }
}
