package com.chuanzhibei.explorer

import android.content.Context
import android.content.SharedPreferences

/** 轻量配置存储：服务器地址 + 首次启动标记。 */
class AppPrefs(context: Context) {

    private val sp: SharedPreferences =
        context.applicationContext.getSharedPreferences("little_explorer", Context.MODE_PRIVATE)

    /** 形如 http://192.168.1.5:5000；空字符串表示演示模式 */
    var serverBase: String
        get() = sp.getString(KEY_SERVER, "") ?: ""
        set(value) {
            sp.edit().putString(KEY_SERVER, value).apply()
        }

    var firstRunDone: Boolean
        get() = sp.getBoolean(KEY_FIRST_RUN, false)
        set(value) {
            sp.edit().putBoolean(KEY_FIRST_RUN, value).apply()
        }

    companion object {
        private const val KEY_SERVER = "server_base"
        private const val KEY_FIRST_RUN = "first_run_done"
    }
}
