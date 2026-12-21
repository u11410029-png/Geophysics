/* 地球物理通論 · 期末作品集 — 共用互動腳本（無外部依賴） */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------------- toast */
  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1900);
  }

  /* ------------------------------------------------------------- clipboard */
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copyText(text, okMsg) {
    okMsg = okMsg || "已複製 ✓";
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        toast(okMsg);
      }).catch(function () {
        toast(legacyCopy(text) ? okMsg : "複製失敗，請長按選取文字");
      });
    } else {
      toast(legacyCopy(text) ? okMsg : "複製失敗，請長按選取文字");
    }
  }
  function flashButton(btn) {
    if (!btn || btn.dataset.flashing) return;
    btn.dataset.flashing = "1";
    var old = btn.innerHTML;
    btn.innerHTML = "已複製 ✓";
    setTimeout(function () { btn.innerHTML = old; delete btn.dataset.flashing; }, 1500);
  }
  function initCopy() {
    $$("[data-copy-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = $(btn.getAttribute("data-copy-target"));
        if (!target) return;
        var text = (target.innerText || target.textContent || "").replace(/\s+/g, " ").trim();
        copyText(text, btn.getAttribute("data-copy-msg") || "已複製 ✓");
        flashButton(btn);
      });
    });
  }

  /* -------------------------------------------------------------- works UI */
  window.filterWorks = function (type, btn) {
    $$(".work").forEach(function (w) {
      var show = type === "all" || w.getAttribute("data-type") === type;
      w.hidden = !show;
    });
    $$(".filter-btn").forEach(function (b) {
      var on = b === btn || (btn && b.getAttribute("data-filter") === btn.getAttribute("data-filter"));
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };
  window.toggleDetail = function (id, btn) {
    var el = document.getElementById(id);
    if (!el) return;
    var open = el.hasAttribute("hidden");
    if (open) { el.removeAttribute("hidden"); } else { el.setAttribute("hidden", ""); }
    if (btn) {
      btn.innerHTML = open ? "收合詳情 ▴" : "詳情檢視 ▾";
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
  };

  /* -------------------------------------------------------------- reveal */
  function initReveal() {
    var els = $$(".reveal");
    if (!els.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    document.body.classList.add("reveal-ready");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.04 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* --------------------------------------------------- reading progress/top */
  function initScrollUI() {
    var bar = $("#topProgress");
    var topBtn = $(".to-top");
    if (topBtn) {
      topBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      });
    }
    var navLinks = $$(".nav-link[href^='#']");
    var sections = navLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
    var ticking = false;
    function update() {
      ticking = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var y = window.scrollY || doc.scrollTop;
      if (bar) bar.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
      if (topBtn) topBtn.classList.toggle("show", y > 600);
      if (sections.length) {
        var current = sections[0].id;
        var probe = y + 150;
        sections.forEach(function (s) { if (s.offsetTop <= probe) current = s.id; });
        navLinks.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + current); });
      }
    }
    function onScroll() {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  /* ------------------------------------------------------------- lightbox */
  var lb = null, lbItems = [], lbIndex = 0;
  function buildLightbox() {
    if (lb) return;
    lb = document.createElement("dialog");
    lb.className = "lb";
    lb.id = "lightbox";
    lb.setAttribute("aria-label", "圖片放大檢視");
    lb.innerHTML =
      '<div class="lb-inner">' +
        '<div class="lb-bar"><span class="lb-title"></span><span class="lb-actions">' +
          '<button type="button" class="lb-btn" data-lb="prev" aria-label="上一張">←</button>' +
          '<button type="button" class="lb-btn" data-lb="next" aria-label="下一張">→</button>' +
          '<button type="button" class="lb-btn" data-lb="close" aria-label="關閉">✕ 關閉</button>' +
        '</span></div>' +
        '<figure class="lb-figure"><img class="lb-img" alt=""><figcaption class="lb-cap"></figcaption></figure>' +
      '</div>';
    document.body.appendChild(lb);
    lb.addEventListener("click", function (e) {
      var act = e.target.closest("[data-lb]");
      if (act) {
        var action = act.getAttribute("data-lb");
        if (action === "close") lb.close();
        if (action === "prev") showLb(lbIndex - 1);
        if (action === "next") showLb(lbIndex + 1);
        return;
      }
      if (e.target === lb) lb.close();
    });
    lb.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); showLb(lbIndex - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); showLb(lbIndex + 1); }
    });
  }
  function showLb(i) {
    if (!lbItems.length) return;
    lbIndex = (i + lbItems.length) % lbItems.length;
    var el = lbItems[lbIndex];
    var img = el.tagName === "IMG" ? el : el.querySelector("img");
    if (!img) return;
    var dialogImg = $(".lb-img", lb);
    dialogImg.src = img.currentSrc || img.src;
    dialogImg.alt = img.alt || "";
    var cap = el.getAttribute("data-caption") || img.getAttribute("data-caption") || "";
    if (!cap) {
      var fig = el.closest("figure");
      var fc = fig ? fig.querySelector("figcaption") : null;
      cap = fc ? fc.textContent.trim() : (img.alt || "");
    }
    $(".lb-title", lb).textContent = cap || "圖片檢視";
    $(".lb-cap", lb).textContent = (lbItems.length > 1 ? (lbIndex + 1) + " / " + lbItems.length + " · " : "") + (cap || "");
    var prev = $("[data-lb='prev']", lb), next = $("[data-lb='next']", lb);
    var multi = lbItems.length > 1;
    prev.style.display = multi ? "" : "none";
    next.style.display = multi ? "" : "none";
  }
  function initLightbox() {
    lbItems = $$("[data-lightbox]");
    if (!lbItems.length) return;
    lbItems.forEach(function (el, i) {
      el.addEventListener("click", function (e) {
        if (el.tagName === "A") e.preventDefault();
        buildLightbox();
        showLb(i);
        if (typeof lb.showModal === "function") { lb.showModal(); } else { lb.setAttribute("open", ""); }
      });
    });
  }

  /* ------------------------------------------------------ presentation mode */
  var STEPS = [
    {
      t: "PyGMT 紅海裂谷地圖", en: "Mapping the Red Sea Rift with PyGMT",
      q: "紅海是聚合、張裂，還是錯動型板塊邊界？",
      n: ["418 km｜A–B 剖面線", "18 筆｜200 km 走廊內地震", "≈10 km｜地震集中深度", "70–700 km｜完全無震"],
      cer: "主張紅海是張裂型邊界；證據是軸部新洋殼加 18 筆約 10 km 淺震、且無班尼奧夫帶；推理是淺震加新洋殼正是地殼被拉開的指紋。",
      qen: "No Benioff zone, no subduction — the Red Sea is pulling apart.",
      qzh: "沒有班尼奧夫帶，就沒有隱沒——紅海正在被拉開。", s: 60
    },
    {
      t: "板塊構造探究學習歷程", en: "Plate Tectonics Inquiry Portfolio",
      q: "只看地表證據，怎麼判斷板塊邊界類型？模型又該如何修正？",
      n: ["5｜真實案例 CER", "4 / 4｜Mystery Region 命中", "5 / 5｜新聞查證", "11 / 11｜探究護照"],
      cer: "主張邊界類型要看證據組合、單一現象不能定案；五個案例與 Mystery 4/4 支持判斷；向 AI 驗證後，把模型修正為「通常情況下強烈指向」。",
      qen: "A scientific model is useful because it can help us infer issues step by step.",
      qzh: "科學模型的價值，是讓我們一步一步推理。", s: 60
    },
    {
      t: "校園淺層折射震測實習", en: "Campus Seismic Refraction Survey",
      q: "不鑽孔，怎麼知道校園地下堅硬基盤有多深？",
      n: ["46 m · 24 支｜測線 · 檢波器", "V₁ = 326 m/s｜表土波速", "V₂ = 2,833 m/s｜基盤波速", "h = 6.68 m｜基盤深度"],
      cer: "主張校園地下是雙層構造、基盤在 6.68 m 處；證據是走時圖交會點 Xc = 15 m、tc = 0.046 s 與兩段斜率；推理是斜率給速度、交會點給層厚。",
      qen: "The slope gives us velocity, and the intercept gives us depth.",
      qzh: "斜率給速度、交會點給層厚——走時曲線的形狀，就是地下構造的答案。", s: 75
    },
    {
      t: "重力測勘資料處理（作業十二）", en: "Gravity Survey Data Processing — Assignment 12",
      q: "後幾個測站觀測值多了 0.2 mGal，是為什麼？",
      n: ["15 站次 · 75 筆｜CG-6 量測", "+0.00424 mGal｜閉合差", "0.0463 µGal/min｜漂移率 k", "47 倍｜0.2 mGal ÷ 閉合差"],
      cer: "主張本組沒有後段 +0.2 mGal 偏移、0→26 改正後下降 0.18321 mGal；證據是閉合差僅 +0.00424 mGal；推理是用尺度換算檢驗四個假說——高程低 0.65 m 合理、緯度需約 250 km 不可能。",
      qen: "0.2 mGal is 47 times our closure error — so first, check the scale.",
      qzh: "0.2 mGal 是閉合差的 47 倍——討論原因之前，先檢查尺度。", s: 90
    },
    {
      t: "探勘實習作業一：從重磁異常推測地下構造", en: "Inferring Subsurface Structure from Gravity & Magnetic Anomalies",
      q: "只看地表的重力與磁力異常，能反推出斷層、異常體與基盤形貌嗎？",
      n: ["20 × 20 km｜測區 · 1,681 站", "205 點｜剖面 P–P′", "RMS 0.19 mGal｜重力擬合", "RMS 8.2 nT｜磁力擬合"],
      cer: "主張三條斷層圍出地塹、兩個異常體，基盤深度鏈 1.00→2.05→1.66→1.34 km 與鑽井 W1 接上；證據是同一模型雙場 RMS 都低於門檻；推理是雙場同時擬合約束更強，F3 與西南角仍最不確定。",
      qen: "One model, two fields — gravity and magnetics must agree.",
      qzh: "一個模型、兩個場——重力與磁力必須同時說得通。", s: 75
    }
  ];
  var cum = [60, 120, 195, 285, 360];
  var pCur = 0, presentEl = null, lastFocused = null;
  function fmt(s) { return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function renderPresent() {
    if (!presentEl) return;
    var st = STEPS[pCur];
    var dots = STEPS.map(function (x, i) {
      return '<button type="button" class="present-dot' + (i === pCur ? " on" : "") + '" data-pstep="' + i + '" aria-label="第 ' + (i + 1) + ' 步：' + x.t + '"' + (i === pCur ? ' aria-current="step"' : '') + '>' + (i + 1) + '</button>';
    }).join("");
    var nums = st.n.map(function (x) { return '<div class="metric"><b>' + x.split("｜")[0] + '</b><span>' + (x.split("｜")[1] || "") + '</span></div>'; }).join("");
    presentEl.innerHTML =
      '<div class="present-inner">' +
        '<div class="present-top"><p class="kicker">Presentation Mode · W16 期末發表</p>' +
          '<button type="button" class="btn secondary small" data-pclose>✕ 回到總覽（Esc）</button></div>' +
        '<div class="present-bar"><i style="width:' + ((pCur + 1) / STEPS.length * 100) + '%"></i></div>' +
        '<p class="present-count">第 ' + (pCur + 1) + ' / ' + STEPS.length + ' 步 · 建議講述 ' + st.s + ' 秒（累計約 ' + fmt(cum[pCur]) + ' / 總計約 6:00）</p>' +
        '<div class="present-dots" role="group" aria-label="發表步驟">' + dots + '</div>' +
        '<div class="card present-card">' +
          '<p class="kicker">Step ' + (pCur + 1) + ' of ' + STEPS.length + '</p>' +
          '<h2>' + st.t + '</h2><p class="sub">' + st.en + '</p>' +
          '<p class="question"><b>探究問題</b>' + st.q + '</p>' +
          '<div class="metrics">' + nums + '</div>' +
          '<div class="callout"><b>CER 一句話：</b>' + st.cer + '</div>' +
          '<div class="quote-box"><span class="q-en">“' + st.qen + '”</span><span class="q-zh">' + st.qzh + '</span></div>' +
          '<p class="small mt-8 mb-0">建議講述 ' + st.s + ' 秒 · 累計約 ' + fmt(cum[pCur]) + '</p>' +
        '</div>' +
        '<div class="present-controls">' +
          '<button type="button" class="btn secondary small" data-pprev' + (pCur === 0 ? " disabled" : "") + '>← 上一步</button>' +
          '<button type="button" class="btn primary small" data-pnext>' + (pCur === STEPS.length - 1 ? "結束 · 回到總覽 ✓" : "下一步 →") + '</button>' +
          '<span class="small">鍵盤：← 上一步 · → 下一步 · Esc 回到總覽</span>' +
          '<span class="present-timer">建議總長 6:00</span>' +
        '</div>' +
      '</div>';
  }
  window.openPresent = function () {
    presentEl = $("#present");
    if (!presentEl) return;
    lastFocused = document.activeElement;
    pCur = 0;
    renderPresent();
    presentEl.classList.add("open");
    presentEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    var closeBtn = $("[data-pclose]", presentEl);
    if (closeBtn) closeBtn.focus();
  };
  window.closePresent = function () {
    if (!presentEl) return;
    presentEl.classList.remove("open");
    presentEl.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  };
  window.presentStep = function (d) {
    if (!presentEl) return;
    if (d > 0 && pCur === STEPS.length - 1) { window.closePresent(); return; }
    pCur = Math.min(STEPS.length - 1, Math.max(0, pCur + d));
    renderPresent();
  };
  function initPresentation() {
    presentEl = $("#present");
    if (!presentEl) return;
    presentEl.addEventListener("click", function (e) {
      if (e.target.closest("[data-pclose]")) window.closePresent();
      else if (e.target.closest("[data-pprev]")) window.presentStep(-1);
      else if (e.target.closest("[data-pnext]")) window.presentStep(1);
      else {
        var dot = e.target.closest("[data-pstep]");
        if (dot) { pCur = parseInt(dot.getAttribute("data-pstep"), 10) || 0; renderPresent(); }
      }
    });
    document.addEventListener("keydown", function (e) {
      if (!presentEl.classList.contains("open")) return;
      if (e.key === "Escape") { e.preventDefault(); window.closePresent(); }
      else if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); window.presentStep(1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); window.presentStep(-1); }
      else if (e.key === "Home") { e.preventDefault(); pCur = 0; renderPresent(); }
      else if (e.key === "End") { e.preventDefault(); pCur = STEPS.length - 1; renderPresent(); }
    });
  }

  /* ------------------------------------------------------------------ video */
  function enableSubtitles(video) {
    if (!video || !video.textTracks) return;
    for (var i = 0; i < video.textTracks.length; i++) {
      try { video.textTracks[i].mode = "showing"; } catch (e) { /* ignore */ }
    }
  }
  function initHomeVideo() {
    var v = $("#homeVideo");
    if (!v) return;
    var playBtn = $(".play-big");
    var fallback = $("#homeVideoFallback");
    if (playBtn) {
      playBtn.addEventListener("click", function () {
        enableSubtitles(v);
        var p = v.play();
        if (p && p.catch) p.catch(function () { toast("請點一下影片控制列播放"); });
      });
      v.addEventListener("play", function () { playBtn.classList.add("hide"); });
      v.addEventListener("ended", function () { playBtn.classList.remove("hide"); });
    }
    v.addEventListener("loadedmetadata", function () {
      enableSubtitles(v);
      $$("[data-video-duration]").forEach(function (el) {
        if (isFinite(v.duration)) {
          var s = Math.round(v.duration);
          el.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
        }
      });
    });
    v.addEventListener("error", function () {
      if (fallback) fallback.classList.add("show");
      if (playBtn) playBtn.classList.add("hide");
    });
    $$("[data-seek]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = parseFloat(btn.getAttribute("data-seek")) || 0;
        enableSubtitles(v);
        try { v.currentTime = t; } catch (e) { /* ignore */ }
        var p = v.play();
        if (p && p.catch) p.catch(function () { /* ignore */ });
        if (btn.closest(".video-side") && window.innerWidth < 1000) {
          v.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        }
      });
    });
  }
  function initFilmPage() {
    var v = $("#film");
    if (!v) return;
    var fallback = $("#filmFallback");
    var chapters = $$(".chapter-btn");
    var btnPlay = $("#btnPlay"), btnCC = $("#btnCC"), sel = $("#speedSel");
    var ccOn = true;
    function setPlayingUI(playing) {
      if (btnPlay) btnPlay.textContent = playing ? "❚❚ 暫停" : "▶ 播放";
    }
    if (btnPlay) btnPlay.addEventListener("click", function () {
      enableSubtitles(v);
      if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
    });
    var back = $("#btnBack"), fwd = $("#btnFwd");
    if (back) back.addEventListener("click", function () { v.currentTime = Math.max(0, v.currentTime - 10); });
    if (fwd) fwd.addEventListener("click", function () { v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 10); });
    if (btnCC) btnCC.addEventListener("click", function () {
      ccOn = !ccOn;
      if (v.textTracks) for (var i = 0; i < v.textTracks.length; i++) v.textTracks[i].mode = ccOn ? "showing" : "hidden";
      btnCC.setAttribute("aria-pressed", ccOn ? "true" : "false");
      btnCC.textContent = ccOn ? "字幕：開" : "字幕：關";
    });
    if (sel) sel.addEventListener("change", function () { v.playbackRate = parseFloat(sel.value) || 1; });
    chapters.forEach(function (b) {
      b.addEventListener("click", function () {
        enableSubtitles(v);
        try { v.currentTime = parseFloat(b.getAttribute("data-start")) || 0; } catch (e) { /* ignore */ }
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      });
    });
    v.addEventListener("play", function () { setPlayingUI(true); });
    v.addEventListener("pause", function () { setPlayingUI(false); });
    v.addEventListener("ended", function () { setPlayingUI(false); if (btnPlay) btnPlay.textContent = "↺ 重播"; });
    v.addEventListener("loadedmetadata", function () { enableSubtitles(v); });
    v.addEventListener("error", function () { if (fallback) fallback.classList.add("show"); });
    var lastActive = -1;
    function syncChapters() {
      var t = v.currentTime || 0, idx = 0;
      for (var i = 0; i < chapters.length; i++) {
        var s = parseFloat(chapters[i].getAttribute("data-start")) || 0;
        if (t + 0.05 >= s) idx = i;
      }
      if (idx !== lastActive) {
        chapters.forEach(function (c, i) { c.classList.toggle("active", i === idx); });
        lastActive = idx;
        var cur = $("[data-current-chapter]");
        if (cur && chapters[idx]) cur.textContent = chapters[idx].getAttribute("data-title") || "";
      }
    }
    v.addEventListener("timeupdate", syncChapters);
    v.addEventListener("seeked", syncChapters);
    setPlayingUI(false);
    syncChapters();
  }

  /* ------------------------------------------------------------ video fallback probes */
  function initVideoProbe() {
    // Some older browsers expose no track support; nothing to break — native controls remain.
    $$("video").forEach(function (v) {
      v.addEventListener("contextmenu", function () { /* allow default */ });
    });
  }

  /* -------------------------------------------------------------------- init */
  function init() {
    initReveal();
    initCopy();
    initScrollUI();
    initLightbox();
    initPresentation();
    initHomeVideo();
    initFilmPage();
    initVideoProbe();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
