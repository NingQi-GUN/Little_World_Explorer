/*!
 * 小小探索家 · Android 原生桥（native-bridge.js）
 *
 * 这个脚本被插到 index.html 的 <head> 最前面，在业务代码之前执行，负责：
 *   1. 把前端硬编码的服务器地址换成 App 里配置的地址（空 = 演示模式）
 *   2. 用系统 TTS 顶替 window.speechSynthesis（Android WebView 没有 Web Speech）
 *   3. 把 JS 错误转发到 logcat，方便真机排查
 *
 * 只做「补环境」，不改任何业务逻辑，所以和 Web 版共用同一份 index.html。
 */
(function () {
  "use strict";

  var B = window.AndroidBridge;
  if (!B) {
    return;
  }

  window.__IS_NATIVE_APP__ = true;
  window.__APP_PLATFORM__ = "android";
  try {
    window.__APP_VERSION__ = B.appVersion();
  } catch (e) {
    window.__APP_VERSION__ = "1.0.0";
  }

  // ---------------------------------------------------------------- 服务器地址
  var server = "";
  try {
    server = String(B.getServerBase() || "");
  } catch (e) {
    server = "";
  }
  server = server.replace(/\/+$/, "");
  window.__SERVER_BASE__ = server;
  window.__DEMO_MODE__ = !server;

  try {
    document.documentElement.classList.add("in-android-app");
  } catch (e) {
    /* ignore */
  }

  // ---------------------------------------------------------------- 语音合成
  var seq = 0;
  var active = {};
  var listeners = {};

  function makeEvent(target, type, extra) {
    var ev = { type: type, target: target, timeStamp: Date.now() };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) ev[k] = extra[k];
      }
    }
    return ev;
  }

  function fireHandler(target, type, extra) {
    var handler = target["on" + type];
    if (typeof handler === "function") {
      try {
        handler.call(target, makeEvent(target, type, extra));
      } catch (e) {
        /* 业务回调里的异常不应该影响原生层 */
      }
    }
  }

  function Utterance(text) {
    this.text = text == null ? "" : String(text);
    this.lang = "zh-CN";
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
    this.onpause = null;
    this.onresume = null;
    this.onboundary = null;
  }
  Utterance.prototype.addEventListener = function (type, fn) {
    if (typeof fn !== "function") return;
    this.__l = this.__l || {};
    (this.__l[type] = this.__l[type] || []).push(fn);
  };
  Utterance.prototype.removeEventListener = function (type, fn) {
    var arr = this.__l && this.__l[type];
    if (!arr) return;
    var i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  };
  Utterance.prototype.dispatchEvent = function (ev) {
    var arr = this.__l && this.__l[ev && ev.type];
    if (arr) {
      arr.slice().forEach(function (fn) {
        try {
          fn.call(this, ev);
        } catch (e) {
          /* ignore */
        }
      }, this);
    }
    return true;
  };

  window.SpeechSynthesisUtterance = Utterance;

  var synth = {
    speaking: false,
    pending: false,
    paused: false,
    onvoiceschanged: null,

    getVoices: function () {
      // 系统 TTS 的发音人列表不暴露给页面：前端拿不到就自动走默认中文女声
      return [];
    },

    speak: function (utterance) {
      if (!utterance) return;
      var id = "u" + ++seq;
      active[id] = utterance;
      synth.speaking = true;
      synth.pending = true;
      try {
        B.speak(id, String(utterance.text || ""), Number(utterance.rate) || 1, Number(utterance.pitch) || 1);
      } catch (e) {
        delete active[id];
        synth.speaking = false;
        synth.pending = false;
        fireHandler(utterance, "error", { error: "not-allowed" });
      }
    },

    cancel: function () {
      active = {};
      synth.speaking = false;
      synth.pending = false;
      try {
        B.stopSpeak();
      } catch (e) {
        /* ignore */
      }
    },

    pause: function () {
      synth.paused = true;
    },

    resume: function () {
      synth.paused = false;
    },

    addEventListener: function (type, fn) {
      if (typeof fn !== "function") return;
      (listeners[type] = listeners[type] || []).push(fn);
    },

    removeEventListener: function (type, fn) {
      var arr = listeners[type];
      if (!arr) return;
      var i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    },

    dispatchEvent: function (ev) {
      (listeners[ev && ev.type] || []).slice().forEach(function (fn) {
        try {
          fn(ev);
        } catch (e) {
          /* ignore */
        }
      });
      return true;
    }
  };

  try {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      enumerable: true,
      get: function () {
        return synth;
      }
    });
  } catch (e) {
    window.speechSynthesis = synth;
  }

  function pipe(type, utterance, extra) {
    fireHandler(utterance, type, extra);
    synth.dispatchEvent(makeEvent(utterance, type, extra));
    if (utterance && typeof utterance.dispatchEvent === "function") {
      utterance.dispatchEvent(makeEvent(utterance, type, extra));
    }
  }

  /** 原生 TTS 回调：window.__nbTts(id, 'start' | 'end' | 'error') */
  window.__nbTts = function (id, event) {
    var utterance = active[id];
    if (!utterance) return;
    if (event === "start") {
      synth.pending = false;
      synth.speaking = true;
      pipe("start", utterance);
      return;
    }
    delete active[id];
    synth.speaking = false;
    synth.pending = false;
    if (event === "error") {
      pipe("error", utterance, { error: "synthesis-failed" });
    } else {
      pipe("end", utterance);
    }
  };

  // ---------------------------------------------------------------- 权限查询
  // 相机权限由原生层在 onPermissionRequest 里授予，这里直接告诉页面「已授权」，
  // 免得部分页面的 permissions.query 探测把相机入口隐藏掉。
  try {
    if (navigator.permissions && typeof navigator.permissions.query === "function") {
      var originalQuery = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = function (descriptor) {
        var name = descriptor && (descriptor.name || descriptor);
        if (name === "camera" || name === "microphone") {
          return Promise.resolve({
            state: "granted",
            onchange: null,
            addEventListener: function () {},
            removeEventListener: function () {}
          });
        }
        try {
          return originalQuery(descriptor);
        } catch (e) {
          return Promise.resolve({ state: "prompt", onchange: null });
        }
      };
    }
  } catch (e) {
    /* ignore */
  }

  // ---------------------------------------------------------------- 日志转发
  window.addEventListener(
    "error",
    function (e) {
      try {
        B.log("error", (e.message || "js error") + " @" + (e.filename || "") + ":" + (e.lineno || 0));
      } catch (err) {
        /* ignore */
      }
    },
    true
  );

  window.addEventListener("unhandledrejection", function (e) {
    try {
      var reason = e.reason;
      B.log("reject", String((reason && (reason.message || reason)) || "unknown"));
    } catch (err) {
      /* ignore */
    }
  });
})();
