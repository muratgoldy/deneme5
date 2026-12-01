// Daily Spark iPhone bridge.
// Runs only inside the App Store app (Capacitor). In a normal browser it does nothing,
// so the same index.html keeps working on the web.
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var P = C.Plugins || {};
  var LN = P.LocalNotifications, H = P.Haptics, App = P.App, SB = P.StatusBar;
  var KEY = "dailySpark.v1";
  var DAYS_AHEAD = 30; // iOS keeps at most 64 pending notifications; 30 days is plenty and refreshes on every open.

  function state() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } }
  function lang() { var s = state(); return s.lang || "en"; }
  // Native-only strings for all 8 app languages: [title, button on, button off, hint on, hint off, permission denied, fallback body]
  var STR = {
    en: ["Your Daily Spark ✨", "Daily reminder is on", "Turn on my daily reminder", "Tap to turn off", "One gentle nudge a day. Never more.", "Notifications are off for Daily Spark. You can turn them on in Settings.", "Your 2-minute spark is ready."],
    tr: ["Günün Kıvılcımı ✨", "Günlük hatırlatma açık", "Günlük hatırlatmamı aç", "Kapatmak için dokun", "Günde tek bir nazik hatırlatma. Asla fazlası değil.", "Daily Spark bildirimleri kapalı. Ayarlar'dan açabilirsin.", "2 dakikalık kıvılcımın hazır."],
    es: ["Tu chispa diaria ✨", "El recordatorio diario está activado", "Activar mi recordatorio diario", "Toca para desactivarlo", "Un empujón amable al día. Nunca más.", "Las notificaciones de Daily Spark están desactivadas. Puedes activarlas en Ajustes.", "Tu chispa de 2 minutos está lista."],
    pt: ["Sua faísca diária ✨", "O lembrete diário está ativado", "Ativar meu lembrete diário", "Toque para desativar", "Um empurrãozinho gentil por dia. Nunca mais.", "As notificações do Daily Spark estão desativadas. Ative-as em Ajustes.", "Sua faísca de 2 minutos está pronta."],
    fr: ["Ton étincelle du jour ✨", "Le rappel quotidien est activé", "Activer mon rappel quotidien", "Touchez pour le désactiver", "Un petit coup de pouce par jour. Jamais plus.", "Les notifications de Daily Spark sont désactivées. Active-les dans Réglages.", "Ton étincelle de 2 minutes est prête."],
    de: ["Dein täglicher Funke ✨", "Tägliche Erinnerung ist an", "Meine tägliche Erinnerung einschalten", "Tippen zum Ausschalten", "Ein sanfter Anstoß pro Tag. Nie mehr.", "Mitteilungen für Daily Spark sind aus. Du kannst sie in den Einstellungen einschalten.", "Dein 2-Minuten-Funke ist bereit."],
    ar: ["شرارتك اليومية ✨", "التذكير اليومي مُفعّل", "فعّل تذكيري اليومي", "المس لإيقافه", "تذكير لطيف واحد في اليوم. لا أكثر.", "إشعارات Daily Spark متوقفة. يمكنك تفعيلها من الإعدادات.", "شرارتك ذات الدقيقتين جاهزة."],
    hi: ["आपकी रोज़ की चिंगारी ✨", "रोज़ का रिमाइंडर चालू है", "मेरा रोज़ का रिमाइंडर चालू करें", "बंद करने के लिए टैप करें", "दिन में एक प्यारा-सा संकेत। इससे ज़्यादा कभी नहीं।", "Daily Spark की सूचनाएँ बंद हैं। आप इन्हें सेटिंग्स में चालू कर सकते हैं।", "आपकी 2 मिनट की चिंगारी तैयार है।"]
  };
  function S_(i) { return (STR[lang()] || STR.en)[i]; }

  // 1. Native look: hide the web-only "install" and calendar helpers, they make no sense in the App Store app.
  var css = document.createElement("style");
  css.textContent = "#installCard,#installBtn,#iosHint,.habit .habit-row{display:none!important}" +
    ".native-remind{margin-top:12px;width:100%}.native-remind small{display:block;opacity:.7;font-weight:500;margin-top:4px}";
  document.head.appendChild(css);
  try { if (SB) SB.setStyle({ style: "LIGHT" }); } catch (e) {}

  // 2. Real haptics instead of navigator.vibrate (which iPhone Safari ignores).
  if (H) {
    navigator.vibrate = function (p) {
      var ms = Array.isArray(p) ? p[0] : p;
      try {
        if (Array.isArray(p)) H.notification({ type: "SUCCESS" });
        else H.impact({ style: ms >= 60 ? "HEAVY" : ms >= 30 ? "MEDIUM" : "LIGHT" });
      } catch (e) {}
      return true;
    };
  }

  // 3. Daily reminder as a native local notification, with a different quote every day.
  //    No server, no account, no data leaves the phone.
  function quoteFor(d) {
    var q = (window.SPARK_CONTENT && window.SPARK_CONTENT.quotes) || [];
    if (!q.length) return S_(6);
    var start = new Date(d.getFullYear(), 0, 0), day = Math.floor((d - start) / 864e5);
    var item = q[(day * 7 + 3) % q.length];
    // slot 1 holds the active language (the app swaps language packs into it); slot 0 is English.
    return "“" + ((lang() !== "en" && item[1]) || item[0]) + "” — " + item[2];
  }
  function enabled() { return localStorage.getItem("dailySpark.nativeRemind") === "on"; }

  async function schedule() {
    if (!LN) return;
    try {
      var pending = await LN.getPending();
      if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map(function (n) { return { id: n.id }; }) });
      if (!enabled()) return;
      var hm = (state().remind || "08:00").split(":"), now = new Date(), list = [];
      for (var i = 0; i <= DAYS_AHEAD; i++) {
        var at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, +hm[0] || 8, +hm[1] || 0, 0);
        if (at <= now) continue;
        list.push({ id: 1000 + i, title: S_(0), body: quoteFor(at), schedule: { at: at, allowWhileIdle: true } });
      }
      if (list.length) await LN.schedule({ notifications: list });
    } catch (e) { console.log("[spark] schedule failed", e); }
  }

  function renderButton() {
    var habit = document.querySelector(".habit"); if (!habit) return;
    var b = document.getElementById("nativeRemindBtn");
    if (!b) { b = document.createElement("button"); b.id = "nativeRemindBtn"; b.className = "btn btn-ink native-remind"; habit.appendChild(b); b.onclick = toggle; }
    b.innerHTML = enabled()
      ? "<span>🔔 " + S_(1) + "</span><small>" + S_(3) + "</small>"
      : "<span>🔔 " + S_(2) + "</span><small>" + S_(4) + "</small>";
  }

  async function toggle() {
    if (enabled()) { localStorage.setItem("dailySpark.nativeRemind", "off"); await schedule(); renderButton(); return; }
    var perm = await LN.requestPermissions();
    if (perm.display !== "granted") { alertSoft(S_(5)); return; }
    localStorage.setItem("dailySpark.nativeRemind", "on");
    await schedule(); renderButton();
    if (H) try { H.notification({ type: "SUCCESS" }); } catch (e) {}
  }
  function alertSoft(msg) { var t = document.getElementById("toast"); if (t) { t.textContent = msg; t.classList.add("show"); setTimeout(function () { t.classList.remove("show"); }, 4000); } }

  function boot() {
    renderButton(); schedule();
    var rt = document.getElementById("remindTime");
    if (rt) rt.addEventListener("change", function () { setTimeout(schedule, 50); });
    var ls = document.getElementById("langSel");
    if (ls) ls.addEventListener("change", function () { setTimeout(function () { renderButton(); schedule(); }, 50); });
    if (App) App.addListener("appStateChange", function (s) { if (s.isActive) schedule(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
