# 保留 WebView 的 JS 接口
-keepclassmembers class com.chuanzhibei.explorer.JsBridge {
    public *;
}
-keepattributes JavascriptInterface
