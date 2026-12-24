import { MANUAL_PAGES } from './components/manualPages.js';
import { agentStepLine } from './components/agentSteps.js';
import { sourceBlockHTML } from './components/sourceCards.js';
import { dexCardHTML } from './components/dexCards.js';
(function () {
    'use strict';
    var API = (window.__SERVER_BASE__ || '').replace(/\/+$/, '');
    var CAT = '小猫';
    var STORE_KEY = 'xt_cat_cards_v1';
    var SEASON_KEY = 'xt_cat_season_v1';
    var cards = [];
    var lit = loadLit();
    var soundOn = true;
    var lastStoryText = '';
    var lastAskText = '';
    var curBatch = [];
    var askBusy = false;
    var lastPhotoUrl = '';
    var lastFile = null;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    function loadLit() { try {
        return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
    }
    catch (e) {
        return {};
    } }
    function saveLit() { try {
        localStorage.setItem(STORE_KEY, JSON.stringify(lit));
    }
    catch (e) { } }
    function today() {
        var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }
    // ============ 彩色圆点螺旋动画（启动/加载共用）============
    var spirals = [];
    function startSpiral(canvas, opts) {
        if (!canvas || !canvas.getContext)
            return { stop: function () { } };
        opts = opts || {};
        var ctx = canvas.getContext('2d');
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var size = canvas.width;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.scale(dpr, dpr);
        var raf = null, t0 = performance.now(), alive = true, lastDraw = 0;
        function frame(now) {
            if (!alive)
                return;
            if (now - lastDraw < 28) {
                raf = requestAnimationFrame(frame);
                return;
            }
            lastDraw = now;
            var t = (now - t0) / 1000;
            ctx.clearRect(0, 0, size, size);
            var c = size / 2, n = opts.dots || 110, spin = (opts.spin == null ? .8 : opts.spin);
            for (var i = 0; i < n; i++) {
                var k = i / n;
                var ang = k * Math.PI * 5.6 + t * spin;
                var rad = size * 0.06 + k * (size * 0.40);
                var wob = Math.sin(t * 1.6 + i * 0.35) * (size * 0.012);
                var x = c + Math.cos(ang) * (rad + wob);
                var y = c + Math.sin(ang) * (rad + wob);
                var r = size * 0.012 + Math.sin(k * Math.PI) * size * 0.024;
                var hue = (opts.hue0 == null ? 120 : opts.hue0) + k * 300;
                ctx.beginPath();
                ctx.arc(x, y, Math.max(1.2, r), 0, Math.PI * 2);
                ctx.fillStyle = 'hsla(' + (hue % 360) + ',85%,66%,.95)';
                ctx.fill();
            }
            raf = requestAnimationFrame(frame);
        }
        raf = requestAnimationFrame(frame);
        var h = { stop: function () { alive = false; if (raf)
                cancelAnimationFrame(raf); } };
        spirals.push(h);
        return h;
    }
    function stopAllSpirals() { spirals.forEach(function (s) { s.stop(); }); spirals = []; }
    // ---------- 视图 ----------
    function show(id) {
        var wasHome = !document.getElementById('view-home').hidden;
        ['view-home', 'view-loading', 'view-result'].forEach(function (v) {
            var el = document.getElementById(v);
            if (el)
                el.hidden = (v !== id);
        });
        if (id !== 'view-loading')
            stopAllSpirals();
        if (id === 'view-home' && !wasHome && window.__nextMascot) {
            try {
                window.__nextMascot();
            }
            catch (e) { }
        }
        try {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        catch (e) { }
    }
    // ---------- 四季 ----------
    var SEASON_CHARS = {
        spring: ['🍃', '🌿', '🍃', '🌱', '🍃', '🍂', '🍃', '🌿', '🍃', '🌱', '🍃', '🍂', '🍃', '🌿', '🍃', '🌱', '🍃', '🍂', '🍃', '🌿', '🍃', '🌱', '🍃', '🍂'],
        summer: ['🌸', '🍃', '🍀', '🌸', '🌿', '🍃', '🌸', '🍃', '🌿', '🍀', '🌸', '🍃', '🌸', '🍃', '🍀', '🌸', '🌿', '🍃', '🌸', '🍃', '🌿', '🍀', '🌸', '🍃'],
        autumn: ['🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂', '🍁', '🍂'],
        winter: ['❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️', '❄️', '🌨️']
    };
    function setSeason(id) {
        if (!SEASON_CHARS[id])
            id = 'spring';
        document.body.setAttribute('data-season', id);
        $$('.season').forEach(function (b) {
            var active = b.getAttribute('data-season') === id;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        $$('.scene-bg-layer').forEach(function (el) { el.classList.toggle('is-on', el.getAttribute('data-season') === id); });
        var leaves = $$('.scene .lf'), chs = SEASON_CHARS[id];
        leaves.forEach(function (el, i) {
            el.textContent = chs[i % chs.length];
            el.style.left = (2 + (i * 4.1) % 96) + '%';
            el.style.fontSize = (15 + (i % 5) * 4) + 'px';
            el.style.opacity = (0.55 + (i % 4) * 0.12).toFixed(2);
            el.style.animationDuration = (13 + (i % 7) * 2.5) + 's, ' + (2.4 + (i % 5) * 0.5) + 's';
            el.style.animationDelay = (-(i * 1.7) % 30) + 's, ' + (-(i % 6)) + 's';
        });
        try {
            localStorage.setItem(SEASON_KEY, id);
        }
        catch (e) { }
    }
    $$('.season').forEach(function (b) { b.addEventListener('click', function () { setSeason(b.getAttribute('data-season')); }); });
    // ---------- 语音 ----------
    function speak(text) {
        if (!soundOn || !text)
            return;
        try {
            if (window.speechSynthesis) {
                window.speechSynthesis.cancel();
                var u = new SpeechSynthesisUtterance(String(text).replace(/出处[:：].*$/m, ''));
                u.lang = 'zh-CN';
                u.rate = 1;
                u.pitch = 1;
                window.speechSynthesis.speak(u);
            }
        }
        catch (e) { }
    }
    function stopSpeak() { try {
        window.speechSynthesis && window.speechSynthesis.cancel();
    }
    catch (e) { } }
    // ---------- 卡片 ----------
    function loadCards() {
        if (cards.length)
            return Promise.resolve(cards);
        return fetch(API + '/api/cards').then(function (r) { return r.json(); }).then(function (j) {
            cards = (j && j.cards) || [];
            updateCount();
            renderDex();
            return cards;
        }).catch(function () { return []; });
    }
    function cardById(id) { for (var i = 0; i < cards.length; i++)
        if (cards[i].id === id)
            return cards[i]; return null; }
    function lightSources(sources) {
        if (!sources || !sources.length)
            return 0;
        var n = 0;
        sources.forEach(function (s) {
            var id = (s && (s.id || s)) + '';
            if (!id)
                return;
            if (!lit[id]) {
                lit[id] = { date: today(), count: 0 };
                n++;
            }
            lit[id].count = (lit[id].count || 0) + 1;
        });
        saveLit();
        updateCount();
        renderDex();
        return n;
    }
    function updateCount() { $('#dex-count').textContent = Object.keys(lit).length + '/' + (cards.length || 30); }
    function loadingWithPhoto(file, text) {
        if (lastPhotoUrl) {
            try {
                URL.revokeObjectURL(lastPhotoUrl);
            }
            catch (e) { }
        }
        lastPhotoUrl = URL.createObjectURL(file);
        $('#scan-img').src = lastPhotoUrl;
        $('#loading-text').textContent = text || 'AI 小侦探正在看照片…';
        show('view-loading');
        stopAllSpirals();
        startSpiral($('#scan-spinner'), { dots: 70, spin: 1.4, hue0: 140 });
    }
    // ---------- 选照片 ----------
    function openUpload() { $('#upload-overlay').hidden = false; }
    $('#btn-start').addEventListener('click', openUpload);
    $('#upload-close').addEventListener('click', function () { $('#upload-overlay').hidden = true; });
    $('#upload-overlay').addEventListener('click', function (e) { if (e.target === $('#upload-overlay'))
        $('#upload-overlay').hidden = true; });
    $('#opt-album').addEventListener('click', function () { $('#upload-overlay').hidden = true; $('#album-input').click(); });
    $('#album-input').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (f)
            recognizeFile(f);
    });
    $('#opt-camera').addEventListener('click', function () { $('#upload-overlay').hidden = true; closeCamera(); openCamera(); });
    $('#camera-input').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (f)
            recognizeFile(f);
    });
    $('#opt-sample').addEventListener('click', function () {
        $('#upload-overlay').hidden = true;
        loadingWithPhoto(new Blob([new Uint8Array([0])], { type: 'image/jpeg' }), '正在拿一张示例照片…');
        fetch(API + '/api/sample').then(function (r) {
            if (!r.ok)
                throw new Error('示例照片没有准备好');
            return r.blob();
        }).then(function (b) {
            var f = new File([b], 'sample.jpg', { type: 'image/jpeg' });
            recognizeFile(f);
        }).catch(function (e) { showError(e.message || '示例照片没有准备好，换一张你自己的吧'); });
    });
    // ---------- 摄像头 ----------
    var camStream = null;
    function openCamera() {
        var v = $('#cam-video');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            $('#camera-input').click();
            return;
        }
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
            .then(function (stream) { camStream = stream; v.srcObject = stream; $('#camera-overlay').hidden = false; return v.play().catch(function () { }); })
            .catch(function () { $('#camera-input').click(); });
    }
    function closeCamera() {
        if (camStream) {
            camStream.getTracks().forEach(function (t) { t.stop(); });
            camStream = null;
        }
        $('#camera-overlay').hidden = true;
    }
    $('#cam-close').addEventListener('click', closeCamera);
    $('#camera-overlay').addEventListener('click', function (e) { if (e.target === $('#camera-overlay'))
        closeCamera(); });
    $('#cam-shoot').addEventListener('click', function () {
        var v = $('#cam-video');
        if (!v.videoWidth)
            return;
        var c = document.createElement('canvas');
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(function (blob) {
            if (!blob)
                return;
            closeCamera();
            recognizeFile(new File([blob], 'camera.jpg', { type: 'image/jpeg' }));
        }, 'image/jpeg', 0.92);
    });
    // ---------- 识别 ----------
    function recognizeFile(file) {
        loadingWithPhoto(file, 'AI 小侦探正在看照片…');
        var startedAt = performance.now();
        stopSpeak();
        lastFile = file;
        var fd = new FormData();
        fd.append('image', file, file.name || 'photo.jpg');
        fd.append('targetName', CAT);
        fd.append('categoryName', '动物朋友');
        fetch(API + '/api/recognize', { method: 'POST', body: fd })
            .then(function (r) {
            if (!r.ok)
                return r.json().catch(function () { return {}; }).then(function (j) {
                    throw new Error((j && (j.message || j.error)) || '识别服务暂时没有回应，再试一次吧');
                });
            return r.json();
        })
            .then(function (result) {
            var wait = Math.max(0, 900 - (performance.now() - startedAt));
            return new Promise(function (resolve) {
                setTimeout(function () { renderResult(result); resolve(); }, wait);
            });
        })
            .catch(function (e) { showError(e.message || '识别服务暂时没有回应，再试一次吧'); });
    }
    function showError(msg) {
        $('#result-card').innerHTML = '<div class="error-box">😴 ' + esc(msg || '刚才没有看清楚') + '</div>' +
            '<div class="row"><button class="btn primary" id="btn-retry">📷 再拍一张</button></div>';
        show('view-result');
        var b = $('#btn-retry');
        if (b)
            b.addEventListener('click', goHome);
    }
    function goHome() {
        stopSpeak();
        stopAllSpirals();
        if (lastPhotoUrl) {
            try {
                URL.revokeObjectURL(lastPhotoUrl);
            }
            catch (e) { }
            lastPhotoUrl = '';
        }
        $('#result-card').innerHTML = '';
        show('view-home');
    }
    // ---------- 渲染结果 ----------
    function renderResult(d) {
        var box = $('#result-card');
        var topBar = '<div class="result-top"><button class="btn small ghost" id="btn-top-home">← 回首页</button></div>';
        var story = d.story;
        var label = d.detectedLabel || '神秘的东西';
        var conf = Math.round((d.confidence || 0) * 100);
        var tier = d.tier || '';
        var photoHtml = lastPhotoUrl ? '<img class="result-photo" src="' + lastPhotoUrl + '" alt="刚刚拍的照片">' : '';
        if (!story) {
            if (label === '小猫' || tier === 'unsure') {
                box.innerHTML = topBar + '<div class="result-head">' + photoHtml + '<span class="tier-badge unsure">🌫 看不清</span></div>' +
                    '<h2>我有点看不清</h2>' +
                    '<p class="sub">能再拍一张吗？把小猫拍得近一点、亮一点，我会看得更清楚。</p>' +
                    '<div class="row"><button class="btn primary" id="btn-retry">📷 再拍一张</button>' +
                    '<button class="btn ghost" id="btn-home">🏠 回首页</button></div>';
            }
            else {
                box.innerHTML = topBar + '<div class="result-head">' + photoHtml + '<span class="tier-badge no">👀 我看见了' + esc(label) + '</span></div>' +
                    '<h2>这是' + esc(label) + '呀</h2>' +
                    '<p class="sub">本版我只研究<strong>小猫</strong>，' + esc(label) + '的故事我还没学会。<br>我们再去找一只小猫吧。</p>' +
                    '<div class="row"><button class="btn primary" id="btn-retry">📷 再拍一张</button>' +
                    '<button class="btn ghost" id="btn-home">🏠 回首页</button></div>';
            }
            show('view-result');
            var th2 = $('#btn-top-home');
            if (th2)
                th2.addEventListener('click', goHome);
            $('#btn-retry').addEventListener('click', goHome);
            var h = $('#btn-home');
            if (h)
                h.addEventListener('click', goHome);
            return;
        }
        var isGuess = (tier === 'guess');
        var badge = isGuess ? '<span class="tier-badge guess">🤔 我猜的</span>' : '<span class="tier-badge sure">✅ 我找到了</span>';
        var head = isGuess ? '我猜这是一只小猫' : '恭喜你找到小猫啦！';
        var sub = isGuess
            ? '把握 ' + conf + '% —— 我还没那么确定，所以这次先不记入知识卡。'
            : '这就是小猫！' + conf + '% 的把握。';
        if (!isGuess)
            lightSources(story.sources || []);
        box.innerHTML =
            '<div class="result-head">' + photoHtml + '<div>' + badge + '</div>' +
                '<div style="margin-left:auto"><button class="btn small ghost" id="btn-replay">🔊 再听一遍</button></div></div>' +
                '<h2>' + esc(head) + '</h2><p class="sub">' + esc(sub) + '</p>' +
                '<div class="story-title">' + esc(story.title || '小猫的小故事') + '</div>' +
                (story.paragraphs || []).map(function (p) { return '<p class="para">' + esc(p) + '</p>'; }).join('') +
                sourceBlockHTML(story.sources, cardById, esc) +
                ((story.funFacts && story.funFacts.length)
                    ? '<div class="facts">' + story.funFacts.map(function (f) { return '<div class="f">✦ ' + esc(f) + '</div>'; }).join('') + '</div>' : '') +
                '<div class="agent-zone"><button class="btn small" id="btn-agent">🧭 看看小侦探的五步</button><div id="agent-box" hidden></div></div>' +
                '<div class="row"><button class="btn primary" id="btn-run">🤔 我再问问</button>' +
                '<button class="btn" id="btn-again">📷 再拍一张</button>' +
                '<button class="btn ghost" id="btn-home2">🏠 回首页</button></div>' +
                '<div id="ask-area"></div>';
        lastStoryText = [story.title || ''].concat(story.paragraphs || []).join('。');
        show('view-result');
        var th = $('#btn-top-home');
        if (th)
            th.addEventListener('click', goHome);
        speak(lastStoryText);
        $('#btn-replay').addEventListener('click', function () { speak(lastStoryText); });
        $('#btn-run').addEventListener('click', function () {
            var b = $('#btn-run');
            b.disabled = true;
            b.textContent = '🤔 问吧';
            renderAskArea();
        });
        $('#btn-again').addEventListener('click', goHome);
        $('#btn-home2').addEventListener('click', goHome);
        var agb = $('#btn-agent');
        if (agb)
            agb.addEventListener('click', showAgentSteps);
    }
    // ---------- Agent 五步（/api/explore） ----------
    function showAgentSteps() {
        var box = $('#agent-box');
        if (!box)
            return;
        box.hidden = false;
        if (!lastFile) {
            box.innerHTML = '<div class="agent-note">照片已经不在内存里了，重新拍一张再看～</div>';
            return;
        }
        box.innerHTML = '<div class="agent-note">🧭 小侦探正在一步一步想…</div>';
        var fd = new FormData();
        fd.append('image', lastFile, lastFile.name || 'photo.jpg');
        fetch(API + '/api/explore', { method: 'POST', body: fd })
            .then(function (r) { if (!r.ok)
            throw new Error('bad'); return r.json(); })
            .then(function (d) {
            var steps = d.steps || [];
            var html = '<div class="agent-title">🧭 小侦探的五步（Agent 工作流）</div><div class="agent-steps">';
            html += steps.map(function (s) { return agentStepLine(s, esc); }).join('');
            html += '</div>';
            var calls = d.toolCalls || [];
            if (calls.length) {
                html += '<div class="agent-tools">🛠 模型自己决定调用的工具：' + calls.map(function (c) { return '<span class="tool-chip">' + esc(c.name || '?') + '</span>'; }).join('') + '</div>';
            }
            html += '<div class="agent-note">这五步是这次请求真实跑出来的（/api/explore）。</div>';
            box.innerHTML = html;
        })
            .catch(function () { box.innerHTML = '<div class="agent-note">这一步没跑通，再点一次试试～</div>'; });
    }
    // ---------- 追问 ----------
    function pickQuestions() {
        var unlit = cards.filter(function (c) { return !lit[c.id]; });
        var pool = (unlit.length >= 3 ? unlit : cards).slice();
        for (var i = pool.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = pool[i];
            pool[i] = pool[j];
            pool[j] = t;
        }
        curBatch = pool.slice(0, 3);
        if (!curBatch.length)
            curBatch = [{ id: '', topic: '猫为什么怕水' }, { id: '', topic: '猫能跳多高' }, { id: '', topic: '猫为什么必须吃肉' }];
        renderChips();
    }
    function renderChips() {
        var el = $('#ask-chips');
        if (!el)
            return;
        el.innerHTML = curBatch.map(function (c) {
            var q = String(c.topic || '');
            if (q[q.length - 1] !== '？' && q[q.length - 1] !== '?')
                q += '？';
            return '<button class="qchip" data-q="' + esc(c.topic) + '">' + esc(q) + '</button>';
        }).join('');
        $$('.qchip', el).forEach(function (b) { b.addEventListener('click', function () { ask(b.getAttribute('data-q')); }); });
    }
    function renderAskArea() {
        var area = $('#ask-area');
        if (!area)
            return;
        area.innerHTML =
            '<div class="ask-box"><h3>你还想知道什么？</h3>' +
                '<div id="ask-chips" class="chips"></div>' +
                '<div class="row ask-row"><input id="ask-input" placeholder="比如：猫为什么怕水？">' +
                '<button id="btn-next-batch" class="btn small">🔄 换一批</button>' +
                '<button id="btn-ask" class="btn small primary">问一问</button></div>' +
                '<div id="answer-box"></div></div>';
        pickQuestions();
        $('#btn-next-batch').addEventListener('click', pickQuestions);
        $('#btn-ask').addEventListener('click', function () { var v = ($('#ask-input').value || '').trim(); if (v)
            ask(v); });
        $('#ask-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') {
            var v = ($('#ask-input').value || '').trim();
            if (v)
                ask(v);
        } });
    }
    function ask(q) {
        if (askBusy)
            return;
        askBusy = true;
        var box = $('#answer-box');
        if (!box) {
            renderAskArea();
            box = $('#answer-box');
        }
        box.innerHTML = '<div class="answer"><p>小侦探正在翻小卡片… 🔍</p></div>';
        fetch(API + '/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) })
            .then(function (r) { if (!r.ok)
            throw new Error('服务没有回应'); return r.json(); })
            .then(function (a) {
            if (a.unknown) {
                box.innerHTML = '<div class="answer"><h4>🤔 这个我还不知道</h4><p>等我查了资料，再讲给你听，好不好？</p></div>';
                speak('这个我还不知道。等我查了资料，再讲给你听，好不好？');
                return;
            }
            lightSources(a.sources || []);
            lastAskText = (a.title || '') + '。' + (a.paragraphs || []).join('');
            box.innerHTML = '<div class="answer"><h4>' + esc(a.title || '小侦探说') + '</h4>' +
                (a.paragraphs || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
                sourceBlockHTML(a.sources || [], cardById, esc) +
                '<div class="row"><button class="btn small" id="btn-replay-ans">🔊 再听一遍</button></div></div>';
            speak(lastAskText);
            var rb = $('#btn-replay-ans');
            if (rb)
                rb.addEventListener('click', function () { speak(lastAskText); });
        })
            .catch(function (e) { box.innerHTML = '<div class="answer"><p>小侦探走神了：' + esc(e.message || '网络开小差了') + '</p></div>'; })
            .finally(function () { askBusy = false; });
    }
    // ---------- 知识卡 ----------
    function renderDex() {
        var grid = $('#dex-grid');
        if (!grid)
            return;
        if (!cards.length) {
            grid.innerHTML = '<p class="sub">知识卡还没加载好…</p>';
            return;
        }
        grid.innerHTML = cards.map(function (c) { return dexCardHTML(c, !!lit[c.id], esc); }).join('');
        $$('.dex-card', grid).forEach(function (el) {
            el.addEventListener('click', function () {
                var c = cardById(el.getAttribute('data-id'));
                if (!c || !lit[c.id])
                    return;
                $('#card-detail').innerHTML = '<button class="close" id="card-close">✕</button>' +
                    '<h3>' + esc(c.topic) + '</h3>' +
                    '<p>' + esc(c.kid || '') + '</p>' +
                    '<p style="color:#5c6f62">' + esc(c.fact || '') + '</p>' +
                    '<p class="src2"><b>' + esc(c.source || '') + '</b>（置信度：' + esc(c.confidence || '') + '）</p>';
                $('#card-overlay').hidden = false;
                $('#card-close').addEventListener('click', function () { $('#card-overlay').hidden = true; });
            });
        });
        var n = Object.keys(lit).length, total = cards.length || 30;
        $('#dex-text').textContent = '已点亮 ' + n + ' / ' + total;
        $('#dex-count').textContent = n + '/' + total;
        var bar = $('#dex-bar');
        if (bar)
            bar.style.width = (n / total * 100) + '%';
    }
    $('#btn-dex').addEventListener('click', function () { loadCards().then(function () { renderDex(); }); $('#dex-overlay').hidden = false; });
    $('#dex-close').addEventListener('click', function () { $('#dex-overlay').hidden = true; });
    $('#btn-reset').addEventListener('click', function () {
        if (confirm('清空所有已点亮的知识卡？')) {
            lit = {};
            saveLit();
            renderDex();
            updateCount();
        }
    });
    $('#card-overlay').addEventListener('click', function (e) { if (e.target === $('#card-overlay'))
        $('#card-overlay').hidden = true; });
    $('#dex-overlay').addEventListener('click', function (e) { if (e.target === $('#dex-overlay'))
        $('#dex-overlay').hidden = true; });
    // ---------- 翻页手册（书本式翻页） ----------
    var manualSpread = 0;
    var manualBusy = false;
    var manualTurn = null;
    var manualDrag = null;
    var manualOpenBusy = 0;
    var manualLastSingle = (window.innerWidth <= 720 || window.innerHeight < 560);
    var manualOverlayEl = $('#manual-overlay');
    var manualViewportEl = $('.manual-viewport');
    var manualBookEl = $('#manual-book');
    var manualInnerEl = $('#manual-inner');
    var manualLeftEl = $('#manual-page-left');
    var manualRightEl = $('#manual-page-right');
    var manualStageEl = $('#manual-stage');
    var manualTiltEl = $('#manual-tilt');
    var manualNextEl = $('#m-next');
    var manualNextLabel = $('#m-next-label');
    var manualPrevEl = $('#manual-prev');
    var manualDotsEl = $('#manual-dots');
    var manualProgressEl = $('#manual-progress');
    var manualCloseEl = $('#manual-close');
    var manualIsReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function manualIsSingle() {
        return window.innerWidth <= 720 || window.innerHeight < 560;
    }
    function manualSpreadCount() {
        return manualIsSingle() ? MANUAL_PAGES.length : Math.ceil(MANUAL_PAGES.length / 2);
    }
    function manualDropLeaf(leaf) {
        if (!leaf)
            return;
        leaf.style.visibility = 'hidden';
        leaf.style.display = 'none';
        leaf.style.transform = 'none';
        if (leaf.parentNode)
            leaf.parentNode.removeChild(leaf);
    }
    function manualEase(k) {
        return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    }
    function manualApplyTurn(p) {
        if (!manualTurn)
            return;
        p = Math.max(0, Math.min(1, p));
        var deg = manualTurn.dir > 0 ? -180 * p : 180 * p;
        manualTurn.leaf.style.transform = 'rotateY(' + deg.toFixed(3) + 'deg)';
        var s = Math.sin(Math.PI * p);
        manualTurn.shade.style.opacity = (s * .62).toFixed(3);
        manualTurn.glare.style.opacity = (s * .52).toFixed(3);
        manualTurn.leaf.style.boxShadow = '0 26px 46px rgba(18,10,4,' + (s * .28).toFixed(3) + ')';
        manualTurn.p = p;
    }
    function manualAnimateTurn(from, to, duration) {
        return new Promise(function (resolve) {
            if (manualIsReduced) {
                manualApplyTurn(to);
                resolve();
                return;
            }
            var t0 = performance.now();
            (function step(now) {
                var k = Math.min(1, (now - t0) / duration);
                manualApplyTurn(from + (to - from) * manualEase(k));
                if (k < 1)
                    requestAnimationFrame(step);
                else
                    resolve();
            })(performance.now());
        });
    }
    function manualCanTurn(dir) {
        if (manualBusy)
            return false;
        var n = manualSpread + dir;
        return n >= 0 && n < manualSpreadCount();
    }
    function manualStartTurn(dir) {
        var target = manualSpread + dir;
        if (target < 0 || target >= manualSpreadCount())
            return false;
        var single = manualIsSingle();
        var cur = manualSpread;
        var next = target;
        var frontPage, backPage, underPage, underSide = 'right';
        if (single) {
            frontPage = MANUAL_PAGES[cur] || '';
            backPage = MANUAL_PAGES[next] || '';
            underPage = MANUAL_PAGES[next] || '';
        }
        else if (dir > 0) {
            frontPage = MANUAL_PAGES[cur * 2 + 1] || '';
            backPage = MANUAL_PAGES[next * 2] || '';
            underPage = MANUAL_PAGES[next * 2 + 1] || '';
            underSide = 'right';
        }
        else {
            frontPage = MANUAL_PAGES[cur * 2] || '';
            backPage = MANUAL_PAGES[next * 2 + 1] || '';
            underPage = MANUAL_PAGES[next * 2] || '';
            underSide = 'left';
        }
        if (manualTurn && manualTurn.leaf)
            manualDropLeaf(manualTurn.leaf);
        manualTurn = null;
        manualBookEl.removeAttribute('data-flip-side');
        manualBookEl.classList.add('is-turning');
        var leaf = document.createElement('div');
        leaf.className = 'manual-leaf ' + (dir > 0 ? 'next' : 'prev');
        var front = document.createElement('div');
        front.className = 'manual-leaf__face front';
        var back = document.createElement('div');
        back.className = 'manual-leaf__face back';
        front.innerHTML = frontPage;
        back.innerHTML = backPage;
        front.setAttribute('aria-hidden', 'true');
        back.setAttribute('aria-hidden', 'true');
        var shade = document.createElement('div');
        shade.className = 'manual-leaf__shade';
        var glare = document.createElement('div');
        glare.className = 'manual-leaf__glare';
        leaf.appendChild(front);
        leaf.appendChild(back);
        leaf.appendChild(shade);
        leaf.appendChild(glare);
        if (underSide === 'right')
            manualRightEl.innerHTML = underPage;
        else
            manualLeftEl.innerHTML = underPage;
        manualInnerEl.appendChild(leaf);
        manualTurn = { dir: dir, leaf: leaf, shade: shade, glare: glare, from: cur, to: next, p: 0 };
        manualApplyTurn(0);
        return true;
    }
    function manualCommitTurn() {
        if (!manualTurn)
            return;
        var t = manualTurn;
        manualTurn = null;
        manualDropLeaf(t.leaf);
        manualSpread = t.to;
        manualBookEl.classList.remove('is-turning');
        manualRender();
    }
    function manualCancelTurn() {
        if (!manualTurn)
            return;
        var t = manualTurn;
        manualTurn = null;
        manualDropLeaf(t.leaf);
        manualBookEl.classList.remove('is-turning');
        manualRender();
    }
    async function manualTurnPage(dir) {
        if (manualBusy)
            return false;
        if (dir > 0 && manualSpread >= manualSpreadCount() - 1) {
            closeManual();
            return true;
        }
        if (!manualCanTurn(dir))
            return false;
        manualBusy = true;
        if (!manualStartTurn(dir)) {
            manualBusy = false;
            return false;
        }
        await manualAnimateTurn(0, 1, 760);
        manualCommitTurn();
        manualBusy = false;
        return true;
    }
    function manualJumpTo(i) {
        if (manualBusy || i === manualSpread || i < 0 || i >= manualSpreadCount())
            return;
        manualBusy = true;
        manualBookEl.classList.add('is-jumping');
        window.setTimeout(function () {
            manualSpread = i;
            manualBookEl.classList.remove('is-jumping');
            manualRender();
            manualBusy = false;
        }, manualIsReduced ? 0 : 150);
    }
    function manualCurrentPages() {
        if (manualIsSingle())
            return { left: '', right: MANUAL_PAGES[manualSpread] || '' };
        return {
            left: MANUAL_PAGES[manualSpread * 2] || '',
            right: MANUAL_PAGES[manualSpread * 2 + 1] || ''
        };
    }
    function manualRender() {
        var single = manualIsSingle();
        manualLastSingle = single;
        manualBookEl.classList.toggle('is-single', single);
        var pages = manualCurrentPages();
        manualLeftEl.innerHTML = pages.left;
        manualRightEl.innerHTML = pages.right;
        manualLeftEl.scrollTop = 0;
        manualRightEl.scrollTop = 0;
        manualBookEl.removeAttribute('data-flip-side');
        manualUpdateChrome();
    }
    function manualUpdateChrome() {
        var total = manualSpreadCount();
        var atStart = manualSpread <= 0;
        var atEnd = manualSpread >= total - 1;
        manualPrevEl.disabled = atStart;
        manualNextLabel.textContent = atEnd ? '合上手册 ✓' : '翻到下一页';
        manualNextEl.setAttribute('aria-label', atEnd ? '合上手册' : '翻到下一页');
        manualProgressEl.textContent = (manualSpread + 1) + ' / ' + total + (manualIsSingle() ? ' 页' : ' 跨页');
        manualDotsEl.innerHTML = '';
        for (var i = 0; i < total; i++) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'manual-dot' + (i === manualSpread ? ' is-active' : '');
            dot.setAttribute('role', 'tab');
            dot.setAttribute('aria-label', '翻到第 ' + (i + 1) + (manualIsSingle() ? ' 页' : ' 跨页'));
            dot.setAttribute('aria-selected', i === manualSpread ? 'true' : 'false');
            dot.addEventListener('click', (function (idx) {
                return function () { manualJumpTo(idx); };
            })(i));
            manualDotsEl.appendChild(dot);
        }
    }
    function openManual() {
        if (!manualOverlayEl.hidden)
            return;
        manualSpread = 0;
        manualBusy = false;
        manualDrag = null;
        manualTurn = null;
        manualOpenBusy = 0;
        $$('.manual-leaf', manualInnerEl).forEach(manualDropLeaf);
        manualBookEl.classList.remove('is-open', 'is-turning', 'is-jumping');
        manualBookEl.removeAttribute('data-flip-side');
        manualTiltEl.style.setProperty('--rx', '0deg');
        manualTiltEl.style.setProperty('--ry', '0deg');
        manualOverlayEl.scrollTop = 0;
        manualOverlayEl.hidden = false;
        manualOverlayEl.setAttribute('aria-hidden', 'false');
        manualRender();
        requestAnimationFrame(function () {
            requestAnimationFrame(function () { manualBookEl.classList.add('is-open'); });
        });
        window.setTimeout(function () {
            if (manualOverlayEl.hidden)
                return;
            manualCloseEl.focus({ preventScroll: true });
        }, manualIsReduced ? 30 : 180);
    }
    function closeManual() {
        if (manualOverlayEl.hidden)
            return;
        manualDrag = null;
        manualBusy = false;
        if (manualTurn && manualTurn.leaf)
            manualDropLeaf(manualTurn.leaf);
        manualTurn = null;
        manualBookEl.classList.remove('is-open', 'is-turning', 'is-jumping');
        manualBookEl.removeAttribute('data-flip-side');
        manualOverlayEl.hidden = true;
        manualOverlayEl.setAttribute('aria-hidden', 'true');
        $('#btn-manual').focus({ preventScroll: true });
    }
    function openManualWithLoader() {
        if (manualOpenBusy || !manualOverlayEl.hidden)
            return;
        manualOpenBusy = 1;
        var layer = $('#cat-loader');
        var txt = $('#cat-loader-text');
        if (txt)
            txt.textContent = '翻开玩法小手册…';
        if (layer) {
            layer.classList.add('is-on');
            layer.setAttribute('aria-hidden', 'false');
        }
        window.setTimeout(function () {
            if (layer) {
                layer.classList.remove('is-on');
                layer.setAttribute('aria-hidden', 'true');
            }
            manualOpenBusy = 0;
            openManual();
        }, manualIsReduced ? 60 : 520);
    }
    function manualBindGestures() {
        manualStageEl.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' && e.button !== 0)
                return;
            if (e.target.closest('button, a, input, textarea'))
                return;
            if (manualBusy)
                return;
            manualDrag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, started: false, dir: 0, p: 0 };
            try {
                manualStageEl.setPointerCapture(e.pointerId);
            }
            catch (err) { }
            if (e.pointerType === 'mouse')
                e.preventDefault();
        });
        manualStageEl.addEventListener('pointermove', function (e) {
            if (manualDrag && manualDrag.id === e.pointerId) {
                var dx = e.clientX - manualDrag.startX;
                var dy = e.clientY - manualDrag.startY;
                if (!manualDrag.started) {
                    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
                        var dir = dx < 0 ? 1 : -1;
                        if (!manualCanTurn(dir)) {
                            manualDrag = null;
                            return;
                        }
                        if (!manualStartTurn(dir)) {
                            manualDrag = null;
                            return;
                        }
                        manualBusy = true;
                        manualDrag.started = true;
                        manualDrag.dir = dir;
                    }
                    else {
                        return;
                    }
                }
                var w = Math.max(240, manualTiltEl.getBoundingClientRect().width);
                var dist = manualDrag.dir === 1 ? -dx : dx;
                var p = Math.max(0, Math.min(1, dist / (w * (manualIsSingle() ? .62 : .48))));
                manualDrag.p = p;
                manualApplyTurn(p);
                return;
            }
            if (e.pointerType === 'mouse' && !manualDrag) {
                var r = manualInnerEl.getBoundingClientRect();
                if (!r.width)
                    return;
                var nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * .62)));
                var ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * .95)));
                manualTiltEl.style.setProperty('--ry', (nx * 6.5).toFixed(2) + 'deg');
                manualTiltEl.style.setProperty('--rx', (-ny * 4.2).toFixed(2) + 'deg');
                if (!manualBusy) {
                    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
                        var side = e.clientX < r.left + r.width / 2 ? 'prev' : 'next';
                        if (side === 'prev' && manualSpread <= 0) {
                            manualBookEl.removeAttribute('data-flip-side');
                        }
                        else if (manualBookEl.getAttribute('data-flip-side') !== side) {
                            manualBookEl.setAttribute('data-flip-side', side);
                        }
                    }
                    else {
                        manualBookEl.removeAttribute('data-flip-side');
                    }
                }
            }
        }, { passive: true });
        function finishDrag(e, cancelled) {
            if (!manualDrag || manualDrag.id !== e.pointerId)
                return;
            var d = manualDrag;
            manualDrag = null;
            try {
                manualStageEl.releasePointerCapture(e.pointerId);
            }
            catch (err) { }
            if (d.started) {
                var p = manualTurn ? manualTurn.p : 0;
                var go = !cancelled && p > .22;
                var target = go ? 1 : 0;
                var duration = go ? (manualIsReduced ? 0 : 420) : (manualIsReduced ? 0 : 300);
                manualAnimateTurn(p, target, duration).then(function () {
                    if (go)
                        manualCommitTurn();
                    else
                        manualCancelTurn();
                    manualBusy = false;
                });
            }
            else if (!cancelled) {
                var r = manualInnerEl.getBoundingClientRect();
                if (r.width) {
                    var dir = e.clientX < r.left + r.width / 2 ? -1 : 1;
                    manualTurnPage(dir);
                }
            }
        }
        manualStageEl.addEventListener('pointerup', function (e) { finishDrag(e, false); });
        manualStageEl.addEventListener('pointercancel', function (e) { finishDrag(e, true); });
        manualStageEl.addEventListener('pointerleave', function () {
            if (!manualDrag) {
                manualBookEl.removeAttribute('data-flip-side');
                manualTiltEl.style.setProperty('--rx', '0deg');
                manualTiltEl.style.setProperty('--ry', '0deg');
            }
        });
        manualStageEl.addEventListener('dragstart', function (e) { e.preventDefault(); });
    }
    $('#btn-manual').addEventListener('click', openManualWithLoader);
    $('#manual-close').addEventListener('click', closeManual);
    manualOverlayEl.addEventListener('click', function (e) { if (e.target === manualOverlayEl)
        closeManual(); });
    manualPrevEl.addEventListener('click', function () { manualTurnPage(-1); });
    manualNextEl.addEventListener('click', function () { manualTurnPage(1); });
    manualInnerEl.addEventListener('click', function (e) {
        if (e.target.closest('[data-manual-start]')) {
            closeManual();
            openUpload();
        }
    });
    document.addEventListener('keydown', function (e) {
        if (manualOverlayEl.hidden)
            return;
        if (e.key === 'Escape') {
            e.preventDefault();
            closeManual();
        }
        else if (e.key === 'ArrowRight') {
            e.preventDefault();
            manualTurnPage(1);
        }
        else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            manualTurnPage(-1);
        }
    });
    window.addEventListener('resize', function () {
        if (manualOverlayEl.hidden || manualBusy || manualTurn)
            return;
        var now = manualIsSingle();
        if (now === manualLastSingle)
            return;
        manualLastSingle = now;
        if (now)
            manualSpread = Math.min(MANUAL_PAGES.length - 1, manualSpread * 2);
        else
            manualSpread = Math.min(Math.ceil(MANUAL_PAGES.length / 2) - 1, Math.floor(manualSpread / 2));
        manualRender();
    });
    manualBindGestures();
    // ---------- 声音 ----------
    $('#btn-sound').addEventListener('click', function () {
        soundOn = !soundOn;
        $('#btn-sound').textContent = soundOn ? '🔊 声音开' : '🔇 声音关';
        if (!soundOn)
            stopSpeak();
    });
    // 标题艺术字：逐字起伏
    (function () {
        var el = document.getElementById('hero-title');
        if (!el)
            return;
        var txt = el.getAttribute('data-text') || el.textContent || '';
        el.innerHTML = txt.split('').map(function (ch, i) {
            var hot = '小猫？'.indexOf(ch) >= 0 ? ' hot' : '';
            return '<span class="ch' + hot + '" style="--d:' + (0.12 + i * 0.07).toFixed(2) + 's">' + esc(ch) + '</span>';
        }).join('');
    })();
    // ---------- 启动 ----------
    var savedSeason = 'spring';
    try {
        savedSeason = localStorage.getItem(SEASON_KEY) || 'spring';
    }
    catch (e) { }
    setSeason(savedSeason);
    // 启动动画：彩色螺旋 + 森林正在醒来…
    var bootDone = false;
    function endBoot() {
        if (bootDone)
            return;
        bootDone = true;
        var b = $('#boot');
        if (!b)
            return;
        b.classList.add('hide');
        setTimeout(function () { if (b && b.parentNode)
            b.parentNode.removeChild(b); stopAllSpirals(); }, 650);
    }
    startSpiral($('#boot-canvas'), { dots: 84, spin: 1.0, hue0: 120 });
    setTimeout(endBoot, 1500);
    // 首屏之后（启动动画结束）再抓卡 + 渲染图鉴：把非关键活从 TBT 窗口里挪走
    setTimeout(function () { loadCards(); updateCount(); }, 1600);
    if (location.hash === '#dex') {
        loadCards().then(function () { renderDex(); $('#dex-overlay').hidden = false; });
    }
    // 吉祥物：6 只豆包 AI 生成的卡通猫 —— 点一下换一只；回首页也会自动换下一只
    (function () {
        var m = document.querySelector('.mascot');
        if (!m)
            return;
        var cats = ['orange', 'grey', 'ragdoll', 'siamese', 'calico', 'tuxedo'];
        var ci = 0;
        var names = ['小橘', '灰灰', '雪球', '可可', '花花', '奶牛'];
        function nextCat() {
            ci = (ci + 1) % cats.length;
            var im = m.querySelector('.mascot-img');
            if (im)
                im.src = 'assets/mascot/' + cats[ci] + '.webp';
            var sp = document.querySelector('.speech');
            if (sp)
                sp.textContent = '吱呀，我是' + names[ci] + '！一起去找小猫吧！';
        }
        m.style.cursor = 'pointer';
        m.title = '点一下，换一只小猫';
        m.addEventListener('click', nextCat);
        window.__nextMascot = nextCat;
    })();
    if (location.hash.indexOf('#season-') === 0)
        setSeason(location.hash.slice(8));
    // 调试/截图用： #upload 直接弹上传方式；#demo 自动点「随机示例照片」走一遍识别
    if (location.hash === '#upload') {
        $('#upload-overlay').hidden = false;
    }
    if (location.hash.indexOf('#demo') === 0) {
        setTimeout(function () { var o = $('#opt-sample'); if (o)
            o.click(); }, 1900);
    }
    // ---------- 3D 小猫（按需加载 three.js：不点不影响首屏） ----------
    var cat3d = null;
    async function openCat3D() {
        var ov = $('#cat3d-overlay');
        if (!ov)
            return;
        ov.hidden = false;
        if (cat3d) {
            try {
                cat3d.resize();
            }
            catch (e) { }
            return;
        }
        var tip = $('#cat3d-tip');
        if (tip)
            tip.textContent = '正在唤醒 3D 小猫…（第一次要下载 3D 引擎）';
        try {
            var mod = await import('./cat3d.js');
            cat3d = await mod.createCat3D($('#cat3d-canvas'), function (text) { speak(text); });
            if (tip)
                tip.textContent = '用手指（或鼠标）拖一拖，看看小猫的另一面。';
        }
        catch (e) {
            if (tip)
                tip.textContent = '这台设备暂时跑不了 3D：' + ((e && e.message) || e);
        }
    }
    var b3d = $('#btn-3d');
    if (b3d)
        b3d.addEventListener('click', openCat3D);
    var c3d = $('#cat3d-close');
    if (c3d)
        c3d.addEventListener('click', function () { $('#cat3d-overlay').hidden = true; });
    var s3d = $('#cat3d-spin');
    if (s3d)
        s3d.addEventListener('click', function () { if (cat3d)
            cat3d.spin(); });
    var h3d = $('#cat3d-hi');
    if (h3d)
        h3d.addEventListener('click', function () { if (cat3d)
            cat3d.hi(); });
    if (location.hash === '#3d')
        setTimeout(openCat3D, 1700);
})();
