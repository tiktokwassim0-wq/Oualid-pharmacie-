/* OUALID PARA — Panneau d'administration (côté navigateur)
   Ouverture : 3 clics rapides sur le logo, puis mot de passe.
   ATTENTION : le mot de passe est dans ce fichier, visible par quiconque ouvre le code.
   C'est un simple verrou de confort, pas une vraie sécurité. */
(function () {
  "use strict";
  const PASSWORD = "2007", MAX_TRIES = 5, LOCK_MS = 60000;
  const CATS = { soin: ["Soin & beauté", "العناية والجمال"], hygiene: ["Hygiène", "النظافة"], bienetre: ["Bien-être", "الرفاهية"] };
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = s => String(s || "").replace(/[<>]/g, "").trim();
  let tries = 0, lockedUntil = 0, editId = null, pendingImage;

  /* ---------- petits utilitaires ---------- */
  function toast(msg) {
    let t = q(".adm-toast");
    if (!t) { t = document.createElement("div"); t.className = "adm-toast"; t.setAttribute("dir", "rtl"); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, 3200);
  }
  async function pushRemote() {
    try {
      await sbReq("site_data?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ key: "catalogue", value: { settings, products }, updated_at: new Date().toISOString() }) });
      try { localStorage.setItem("oualidRemoteCat", JSON.stringify({ settings, products })); } catch (e) {}
      toast("تم النشر: الزبناء غيشوفو التغييرات ✓");
    } catch (e) {
      toast(e.message === "noauth" ? "انتهت الجلسة. دخل من جديد باش تنشر" : "تعذر النشر. تأكد أنك شغلتي ملف supabase-setup.sql من جديد");
      renderAuth();
    }
  }
  function persist() {
    if (sbOn()) {
      if (!sess) { closeSheet(); renderAuth(); const pn = q("#admPanel"); if (pn) pn.scrollTop = 0; toast("دخل أولا بالإيميل فالأعلى، ومن بعد عاود التعديل"); return false; }
      pushRemote(); return true;
    }
    try { localStorage.setItem(LS_CAT, JSON.stringify({ products, settings })); return true; }
    catch (e) { toast("تعذر الحفظ: ذاكرة المتصفح ممتلئة أو غير متاحة (جرب صورا أصغر)"); return false; }
  }
  function refresh() { applySettings(); renderProducts(); renderCart(); renderList(); }
  function confirmTwice(btn, label, action) {
    if (btn.dataset.armed) { clearTimeout(btn._t); action(); return; }
    const old = btn.textContent; btn.dataset.armed = "1"; btn.textContent = label;
    btn._t = setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 3000);
  }
  function readImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader(); fr.onerror = rej;
      fr.onload = () => {
        const img = new Image(); img.onerror = rej;
        img.onload = () => {
          const r = Math.min(1, 720 / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
          const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", 0.82));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function normalize(p, i) {
    const c = CATS[p.category] ? p.category : "soin";
    return {
      id: i + 1, name: clean(p.name) || "Produit", ar: clean(p.ar) || clean(p.name) || "منتج", category: c, cat: CATS[c][0], catAr: CATS[c][1],
      desc: clean(p.desc), descAr: clean(p.descAr) || clean(p.desc), price: Math.max(0, Number(p.price) || 0), icon: clean(p.icon) || "🧴",
      ...(typeof p.image === "string" && /^(data:image\/|assets\/products\/)/.test(p.image) ? { image: p.image } : {})
    };
  }
  function normalizePhone(v) {
    let d = String(v || "").replace(/\D/g, "");
    if (/^0[5-7]\d{8}$/.test(d)) { d = "212" + d.slice(1); toast("تحول الرقم للصيغة الدولية للمغرب: " + d); }
    if (d.startsWith("00")) d = d.slice(2);
    return d;
  }

  /* ---------- code de la console (modifiable depuis les réglages) ---------- */
  const LS_PW = "oq_admin_pw";
  const hex = u8 => [...u8].map(x => x.toString(16).padStart(2, "0")).join("");
  async function sha(s) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))); }
  function readPw() { try { return JSON.parse(localStorage.getItem(LS_PW) || "null"); } catch (e) { return null; } }
  async function checkPw(v) {
    const s = readPw(); if (!s) return v === PASSWORD;
    try { return (await sha(s.salt + v)) === s.hash; } catch (e) { return false; }
  }

  /* ---------- déclencheur : 3 clics sur le logo ---------- */
  const brand = q(".brand");
  if (brand) {
    let n = 0, tm;
    brand.addEventListener("click", e => {
      e.preventDefault(); n++; clearTimeout(tm);
      if (n >= 3) { n = 0; openLogin(); return; }
      tm = setTimeout(() => { n = 0; location.href = brand.getAttribute("href") || "index.html"; }, 450);
    });
  }

  /* ---------- connexion ---------- */
  function openLogin() {
    const wait = lockedUntil - Date.now();
    if (wait > 0) { toast("محاولات كثيرة. عاود بعد " + Math.ceil(wait / 1000) + " ثانية"); return; }
    let d = q("#admLogin");
    if (!d) {
      d = document.createElement("dialog"); d.id = "admLogin"; d.className = "adm-login"; d.setAttribute("dir", "rtl");
      d.innerHTML = `<form id="admLoginForm" autocomplete="off">
        <h3>لوحة التحكم</h3><p>أدخل كلمة السر للمتابعة</p>
        <input id="admPass" type="password" autocomplete="off" placeholder="••••" />
        <p class="adm-err" id="admErr" aria-live="polite"></p>
        <div class="adm-login-btns"><button type="submit" class="adm-primary">دخول</button><button type="button" id="admLoginCancel">إلغاء</button></div></form>`;
      document.body.appendChild(d);
      q("#admLoginCancel", d).onclick = () => d.close();
      q("#admLoginForm", d).addEventListener("submit", async e => {
        e.preventDefault();
        const v = q("#admPass", d).value;
        if (await checkPw(v)) { tries = 0; d.close(); openPanel(); }
        else {
          tries++;
          if (tries >= MAX_TRIES) { lockedUntil = Date.now() + LOCK_MS; tries = 0; d.close(); toast("تم إيقاف المحاولات لمدة دقيقة"); }
          else q("#admErr", d).textContent = "كلمة السر غير صحيحة";
        }
      });
    }
    q("#admPass", d).value = ""; q("#admErr", d).textContent = "";
    if (typeof d.showModal === "function") d.showModal();
    setTimeout(() => q("#admPass", d).focus(), 50);
  }


  /* ---------- commandes (Supabase) ---------- */
  const ST = { new: "جديد", confirmed: "مؤكد", delivered: "تم التسليم", cancelled: "ملغى" };
  let sess = null, orders = [], orderFilter = "all";
  try { sess = JSON.parse(sessionStorage.getItem("oq_sess") || "null"); } catch (e) {}
  const sbOn = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);
  function setSess(s) { sess = s; try { s ? sessionStorage.setItem("oq_sess", JSON.stringify(s)) : sessionStorage.removeItem("oq_sess"); } catch (e) {} }
  async function sbAuth(body, grant) {
    const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=" + grant, { method: "POST", headers: sbH(), body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.access_token) throw new Error("auth");
    setSess({ access: d.access_token, refresh: d.refresh_token });
  }
  async function sbReq(path, opt = {}, retry = true) {
    if (!sess) throw new Error("noauth");
    const r = await fetch(SUPABASE_URL + "/rest/v1/" + path, { ...opt, headers: { ...sbH(sess.access), ...(opt.headers || {}) } });
    if (r.status === 401) {
      if (retry && sess.refresh) { try { await sbAuth({ refresh_token: sess.refresh }, "refresh_token"); return sbReq(path, opt, false); } catch (e) {} }
      setSess(null); throw new Error("noauth");
    }
    if (!r.ok) throw new Error("http " + r.status);
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  const waNum = p => { let d = String(p || "").replace(/\D/g, ""); if (/^0[5-7]\d{8}$/.test(d)) d = "212" + d.slice(1); if (d.startsWith("00")) d = d.slice(2); return d; };
  const fmtDate = s => { try { return new Date(s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }); } catch (e) { return ""; } };
  const fmtTotal = o => Number(o.total || 0).toFixed(2).replace(/\.00$/, "") + " " + esc(o.currency || "");
  function renderLogin(box, msg) {
    box.innerHTML = `<form class="adm-card adm-sblogin" autocomplete="on">
      <h3>دخول صاحب المتجر</h3>
      <p class="adm-hint">دخل بالإيميل وكلمة السر اللي صاوبتي فـ Supabase باش تشوف الطلبات.</p>
      <label>الإيميل<input type="email" name="email" required autocomplete="username" /></label>
      <label>كلمة السر<input type="password" name="password" required autocomplete="current-password" /></label>
      <p class="adm-hint adm-sberr" aria-live="polite" style="color:#F09595">${esc(msg || "")}</p>
      <button type="submit" class="adm-primary">دخول</button></form>`;
  }
  async function loadOrders() {
    const box = q("#admOrders"); if (!box) return;
    if (!sbOn()) { box.innerHTML = '<div class="adm-note">الطلبات ما مربوطينش بقاعدة البيانات بعد. تبع الخطوات فملف <b>GUIDE-COMMANDES.md</b>، وعمر <b>SUPABASE_URL</b> و <b>SUPABASE_ANON_KEY</b> فأول ملف <b>app.js</b>.</div>'; return; }
    if (!sess) { renderLogin(box); return; }
    box.innerHTML = '<p class="adm-empty">جاري التحميل…</p>';
    try { orders = await sbReq("orders?select=*&order=created_at.desc&limit=200") || []; renderOrders(); }
    catch (e) {
      if (e.message === "noauth") renderLogin(box, "انتهت الجلسة. دخل من جديد.");
      else box.innerHTML = '<p class="adm-empty">تعذر تحميل الطلبات. تأكد من الاتصال ومن إعدادات Supabase.</p><div style="text-align:center"><button data-oref>إعادة المحاولة</button></div>';
    }
  }
  function renderOrders() {
    const box = q("#admOrders"); if (!box) return;
    const nNew = orders.filter(o => o.status === "new").length;
    const tab = q('[data-tab="orders"]'); if (tab) tab.textContent = "الطلبات" + (nNew ? " (" + nNew + ")" : "");
    const list = orders.filter(o => orderFilter === "all" || o.status === orderFilter);
    const opts = (cur, all) => (all ? [`<option value="all"${cur === "all" ? " selected" : ""}>كل الطلبات</option>`] : []).concat(Object.keys(ST).map(k => `<option value="${k}"${cur === k ? " selected" : ""}>${ST[k]}</option>`)).join("");
    const card = o => {
      const items = Array.isArray(o.items) ? o.items : [];
      return `<div class="adm-ord"><div class="adm-ord-h"><b>${esc(o.customer_name)}</b><span class="adm-st adm-st-${esc(o.status)}">${esc(ST[o.status] || o.status)}</span></div>
        <small>${esc(fmtDate(o.created_at))} • <bdi dir="ltr">${esc(o.phone)}</bdi></small>
        ${o.address ? `<div class="adm-ord-items">${esc(o.address)}</div>` : ""}
        <div class="adm-ord-items">${items.map(x => esc(x.ar || x.name) + " × " + esc(x.qty)).join("<br>")}</div>
        ${o.notes ? `<small>${esc(o.notes)}</small>` : ""}
        <div class="adm-ord-h"><b>${fmtTotal(o)}</b><div class="adm-ord-act">
          <select data-ost="${esc(o.id)}" aria-label="الحالة">${opts(o.status, false)}</select>
          <a class="adm-lnk" href="tel:${esc(String(o.phone).replace(/[^\d+]/g, ""))}">اتصال</a>
          <a class="adm-lnk" href="https://wa.me/${esc(waNum(o.phone))}" target="_blank" rel="noopener">واتساب</a>
          <button class="adm-danger" data-odel="${esc(o.id)}">حذف</button></div></div></div>`;
    };
    box.innerHTML = `<div class="adm-toolbar"><span>${list.length} طلب</span><div class="adm-ord-act">
      <select id="admOrdFilter" aria-label="تصفية">${opts(orderFilter, true)}</select><button data-oref>تحديث</button><button data-ologout>خروج</button></div></div>`
      + (list.map(card).join("") || '<p class="adm-empty">ما كاين حتى طلب هنا.</p>');
  }
  function renderAuth() {
    const el = q("#admAuth"); if (!el) return;
    if (!sbOn() || sess) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = `<form class="adm-card adm-sblogin" autocomplete="on">
      <h3>دخل باش تنشر التغييرات للزبناء</h3>
      <p class="adm-hint">دخل بالإيميل وكلمة السر اللي صاوبتي فـ Supabase. بلا هاد الدخول، التغييرات ما غاديش تتسجل.</p>
      <label>الإيميل<input type="email" name="email" required autocomplete="username" /></label>
      <label>كلمة السر<input type="password" name="password" required autocomplete="current-password" /></label>
      <p class="adm-hint adm-sberr" aria-live="polite" style="color:#F09595"></p>
      <button type="submit" class="adm-primary">دخول</button></form>`;
  }
  function bindOrders(p) {
    const ob = q("#admOrders", p);
    ob.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.oref !== undefined) loadOrders();
      else if (b.dataset.ologout !== undefined) { setSess(null); loadOrders(); renderAuth(); }
      else if (b.dataset.odel) confirmTwice(b, "تأكيد الحذف؟", async () => {
        try { await sbReq("orders?id=eq." + encodeURIComponent(b.dataset.odel), { method: "DELETE", headers: { Prefer: "return=minimal" } }); orders = orders.filter(o => o.id !== b.dataset.odel); renderOrders(); toast("تم حذف الطلب"); }
        catch (err) { toast("تعذر الحذف"); }
      });
    });
    ob.addEventListener("change", async e => {
      const s = e.target;
      if (s.id === "admOrdFilter") { orderFilter = s.value; renderOrders(); return; }
      if (!s.dataset.ost) return;
      try { await sbReq("orders?id=eq." + encodeURIComponent(s.dataset.ost), { method: "PATCH", body: JSON.stringify({ status: s.value }), headers: { Prefer: "return=minimal" } }); const o = orders.find(x => x.id === s.dataset.ost); if (o) o.status = s.value; renderOrders(); toast("تم تحديث الحالة"); }
      catch (err) { toast("تعذر التحديث"); renderOrders(); }
    });
  }

  /* ---------- panneau ---------- */
  function buildPanel() {
    const p = document.createElement("div");
    p.id = "admPanel"; p.className = "adm"; p.hidden = true; p.setAttribute("dir", "rtl"); p.setAttribute("lang", "ar");
    p.innerHTML = `
      <header class="adm-bar"><h2>لوحة التحكم — OUALID PARA</h2>
        <div class="adm-actions">
          <button data-act="export">تصدير الكتالوج</button><button data-act="import">استيراد</button>
          <input type="file" id="admImport" accept="application/json,.json" hidden />
          <button data-act="close">خروج ✕</button></div></header>
      <nav class="adm-tabs"><button class="on" data-tab="overview">نظرة عامة</button><button data-tab="products">المنتجات</button><button data-tab="orders">الطلبات</button><button data-tab="settings">الإعدادات</button></nav>
      <div class="adm-body">
        <div id="admAuth" hidden></div>
        ${sbOn() ? '<div class="adm-note">كل تغيير كتديرو (الأثمنة، المنتجات، الواتساب) كيتنشر مباشرة للزبناء عبر Supabase، من بعد ما تدخل بالإيميل.</div>' : ""}
        ${sbOn() ? "" : `<div class="adm-note">ملاحظة: التغييرات كتتسجل فـ هاد المتصفح فقط، والزبناء ما غاديش يشوفوها. باش تظهر للجميع: اضغط «تصدير الكتالوج»، وعوض الملف <b>catalogue.json</b> فـ المشروع بالملف الجديد، ومن بعد عاود النشر.</div>`}
        <section data-pane="overview"><div id="admOverview"></div></section>
        <section data-pane="products" hidden>
          <div class="adm-toolbar"><button class="adm-primary" data-act="add">＋ إضافة منتج</button><span id="admCount"></span></div>
          <div id="admList"></div>
        </section>
        <section data-pane="orders" hidden><div id="admOrders"></div></section>
        <section data-pane="settings" hidden>
          <form class="adm-card" id="admSettings">
            <label>رقم الواتساب (بالصيغة الدولية، بلا + ولا فراغات)
              <input type="text" name="whatsapp" inputmode="numeric" placeholder="212641205176" /></label>
            <label>العملة
              <select name="currency"><option value="EUR">€ يورو (EUR)</option><option value="MAD">د.م. درهم (MAD)</option><option value="USD">$ دولار (USD)</option></select></label>
            <label class="adm-check"><input type="checkbox" name="hideDemoNote" /> إخفاء ملاحظة «المنتجات والأثمنة أمثلة» فـ صفحة المنتجات</label>
            <button type="submit" class="adm-primary">حفظ الإعدادات</button>
            <hr />
            <button type="button" class="adm-danger" data-act="reset">إرجاع الكتالوج الأصلي (مسح تغييراتي)</button>
          </form>
          <form class="adm-card" id="admPw" style="margin-top:12px" autocomplete="off">
            <h3>تغيير كود اللوحة</h3>
            <label>الكود القديم<input type="password" name="oldp" required autocomplete="current-password" /></label>
            <label>الكود الجديد (4 على الأقل)<input type="password" name="newp" required minlength="4" autocomplete="new-password" /></label>
            <label>تأكيد الكود الجديد<input type="password" name="conf" required minlength="4" autocomplete="new-password" /></label>
            <p class="adm-hint">الكود الجديد كيتسجل فهاد المتصفح فقط. فجهاز آخر ولا بعد مسح بيانات المتصفح، كيرجع الكود اللي فملف admin.js.</p>
            <button type="submit" class="adm-primary">حفظ الكود الجديد</button>
          </form>
        </section>
      </div>
      <div class="adm-sheet" id="admSheet" hidden></div>`;
    document.body.appendChild(p);

    p.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.tab) { qa("[data-tab]", p).forEach(x => x.classList.toggle("on", x === b)); qa("[data-pane]", p).forEach(s => s.hidden = s.dataset.pane !== b.dataset.tab); if (b.dataset.tab === "orders") loadOrders(); return; }
      const act = b.dataset.act;
      if (act === "close") closePanel();
      else if (act === "add") openForm(null);
      else if (act === "export") openExport();
      else if (act === "import") q("#admImport", p).click();
      else if (act === "reset") confirmTwice(b, "اضغط مرة أخرى للتأكيد", async () => {
        if (sbOn()) {
          try { const d = await (await fetch("catalogue.json", { cache: "no-store" })).json(); const prevP = products; products = d.products.map(normalize); if (persist()) { refresh(); toast("تم إرجاع الكتالوج الأصلي"); } else products = prevP; }
          catch (e) { toast("تعذر إرجاع الكتالوج الأصلي"); }
          return;
        }
        try { localStorage.removeItem(LS_CAT); } catch (e) {} location.reload();
      });
      else if (b.dataset.edit) openForm(+b.dataset.edit);
      else if (b.dataset.del) confirmTwice(b, "تأكيد الحذف؟", () => { const prevP = products; products = products.filter(x => x.id !== +b.dataset.del); if (persist()) { refresh(); toast("تم حذف المنتج"); } else products = prevP; });
    });
    q("#admImport", p).addEventListener("change", async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d || !Array.isArray(d.products)) throw new Error("bad");
        products = d.products.map(normalize);
        if (d.settings) { settings = { ...settings, ...d.settings }; const w = String(settings.whatsapp || "").replace(/\D/g, ""); if (w) WHATSAPP_NUMBER = w; }
        if (persist()) { refresh(); fillSettings(); toast("تم استيراد الكتالوج (" + products.length + " منتج)"); }
      } catch (err) { toast("الملف غير صالح. استعمل ملف catalogue.json مصدّر من هاد اللوحة"); }
    });
    q("#admSettings", p).addEventListener("submit", e => {
      e.preventDefault(); const fd = new FormData(e.target);
      const w = normalizePhone(fd.get("whatsapp"));
      settings = { ...settings, whatsapp: w, currency: fd.get("currency"), hideDemoNote: !!fd.get("hideDemoNote") };
      WHATSAPP_NUMBER = w || "00000000000";
      if (persist()) { refresh(); fillSettings(); toast("تم حفظ الإعدادات"); }
    });
    q("#admPw", p).addEventListener("submit", async e => {
      e.preventDefault(); const f = e.target;
      const wait = lockedUntil - Date.now();
      if (wait > 0) { toast("محاولات كثيرة. عاود بعد " + Math.ceil(wait / 1000) + " ثانية"); return; }
      if (!(window.crypto && crypto.subtle)) { toast("هاد المتصفح ما كيدعمش تغيير الكود"); return; }
      const oldP = f.oldp.value, newP = f.newp.value, conf = f.conf.value;
      if (!(await checkPw(oldP))) {
        tries++;
        if (tries >= MAX_TRIES) { lockedUntil = Date.now() + LOCK_MS; tries = 0; toast("تم إيقاف المحاولات لمدة دقيقة"); }
        else toast("الكود القديم غير صحيح");
        return;
      }
      tries = 0;
      if (newP.length < 4) { toast("الكود الجديد خاصو يكون 4 على الأقل"); return; }
      if (newP === oldP) { toast("الكود الجديد هو نفسو القديم"); return; }
      if (newP !== conf) { toast("تأكيد الكود ما كيطابقش"); return; }
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      try { localStorage.setItem(LS_PW, JSON.stringify({ salt, hash: await sha(salt + newP) })); f.reset(); toast("تم تغيير كود اللوحة"); }
      catch (err) { toast("تعذر الحفظ فهاد المتصفح"); }
    });
    bindOrders(p);
    p.addEventListener("submit", async e => {
      const f = e.target; if (!f.classList || !f.classList.contains("adm-sblogin")) return; e.preventDefault();
      const fd = new FormData(f);
      try {
        await sbAuth({ email: String(fd.get("email")).trim(), password: String(fd.get("password")) }, "password");
        renderAuth(); toast("تم الدخول");
        if (!q('[data-pane="orders"]', p).hidden) loadOrders();
      } catch (err) { const m = f.querySelector(".adm-sberr"); if (m) m.textContent = "الإيميل أو كلمة السر غير صحيحة."; }
    });
    return p;
  }
  function fillSettings() {
    const f = q("#admSettings"); if (!f) return;
    f.whatsapp.value = settings.whatsapp || (WHATSAPP_NUMBER !== "00000000000" ? WHATSAPP_NUMBER : "");
    f.currency.value = settings.currency || "EUR"; f.hideDemoNote.checked = !!settings.hideDemoNote;
  }
  function renderOverview() {
    const box = q("#admOverview"); if (!box) return;
    const n = products.length;
    const cats = new Set(products.map(p => p.category)).size;
    const avg = n ? products.reduce((s, p) => s + p.price, 0) / n : 0;
    const top = [...products].sort((a, b) => b.price - a.price).slice(0, 8);
    const max = Math.max(1, ...top.map(p => p.price));
    box.innerHTML = `<div class="adm-stats">
      <div class="adm-stat"><small>المنتجات</small><b>${n}</b></div>
      <div class="adm-stat"><small>الفئات</small><b>${cats}</b></div>
      <div class="adm-stat hi"><small>متوسط الثمن</small><b>${esc(money(avg))}</b></div></div>
      <div class="adm-chart"><h3>أثمنة المنتجات</h3>${top.length
        ? `<div class="adm-bars">${top.map(p => `<div class="adm-col"><span>${esc(money(p.price))}</span><i style="height:${Math.max(4, Math.round(p.price / max * 100))}px"></i><em>${esc(p.ar)}</em></div>`).join("")}</div>`
        : '<p class="adm-empty">ما كاين حتى منتج. زيد أول منتج من تبويب «المنتجات».</p>'}</div>`;
  }
  function renderList() {
    const l = q("#admList"); if (!l) return;
    renderOverview();
    q("#admCount").textContent = products.length + " منتج";
    l.innerHTML = products.map(p => `<div class="adm-row">
      <div class="adm-thumb">${p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.icon)}</div>
      <div class="adm-info"><b>${esc(p.name)}</b><small>${esc(p.ar)} • ${esc(CATS[p.category] ? CATS[p.category][1] : "")} • ${esc(money(p.price))}</small></div>
      <div class="adm-btns"><button data-edit="${p.id}">تعديل</button><button class="adm-danger" data-del="${p.id}">حذف</button></div></div>`).join("")
      || '<p class="adm-empty">ما كاين حتى منتج. اضغط «إضافة منتج».</p>';
  }
  function openPanel() {
    let p = q("#admPanel") || buildPanel();
    fillSettings(); renderList(); renderAuth(); p.hidden = false; document.body.style.overflow = "hidden"; p.scrollTop = 0;
  }
  function closePanel() { const p = q("#admPanel"); if (p) p.hidden = true; document.body.style.overflow = ""; closeSheet(); }
  function closeSheet() { const s = q("#admSheet"); if (s) { s.hidden = true; s.innerHTML = ""; } }

  /* ---------- formulaire produit ---------- */
  function openForm(id) {
    editId = id; pendingImage = undefined;
    const p = id ? products.find(x => x.id === id) : { name: "", ar: "", category: "soin", price: "", desc: "", descAr: "", icon: "🧴" };
    const s = q("#admSheet");
    s.innerHTML = `<form class="adm-card" id="admForm">
      <h3>${id ? "تعديل المنتج" : "إضافة منتج"}</h3>
      <div class="adm-grid2">
        <label>الاسم بالفرنسية *<input type="text" name="name" required value="${esc(p.name)}" /></label>
        <label>الاسم بالعربية<input type="text" name="ar" value="${esc(p.ar)}" /></label>
      </div>
      <div class="adm-grid2">
        <label>الفئة<select name="category">${Object.keys(CATS).map(k => `<option value="${k}" ${p.category === k ? "selected" : ""}>${CATS[k][1]}</option>`).join("")}</select></label>
        <label>الثمن *<input type="number" name="price" required min="0" step="0.01" inputmode="decimal" value="${esc(p.price)}" /></label>
      </div>
      <label>الوصف بالفرنسية<textarea name="desc" rows="2">${esc(p.desc)}</textarea></label>
      <label>الوصف بالعربية<textarea name="descAr" rows="2">${esc(p.descAr)}</textarea></label>
      <div class="adm-grid2">
        <label>صورة المنتج (اختياري)<input type="file" name="image" accept="image/*" /></label>
        <label>أو إيموجي<input type="text" name="icon" maxlength="4" value="${esc(p.icon)}" /></label>
      </div>
      <div class="adm-preview" id="admPrev">${p.image ? `<img src="${esc(p.image)}" alt=""><button type="button" class="adm-danger" id="admRmImg">حذف الصورة</button>` : ""}</div>
      <div class="adm-login-btns"><button type="submit" class="adm-primary">حفظ</button><button type="button" id="admCancel">إلغاء</button></div>
    </form>`;
    s.hidden = false;
    q("#admCancel", s).onclick = closeSheet;
    const prev = q("#admPrev", s);
    const bindRm = () => { const r = q("#admRmImg", s); if (r) r.onclick = () => { pendingImage = null; prev.innerHTML = ""; }; };
    bindRm();
    q("input[name=image]", s).addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return;
      try { pendingImage = await readImage(f); prev.innerHTML = `<img src="${pendingImage}" alt=""><button type="button" class="adm-danger" id="admRmImg">حذف الصورة</button>`; bindRm(); }
      catch (err) { toast("تعذر قراءة الصورة"); }
    });
    q("#admForm", s).addEventListener("submit", e => {
      e.preventDefault(); const fd = new FormData(e.target);
      const price = parseFloat(String(fd.get("price")).replace(",", "."));
      const name = clean(fd.get("name"));
      if (!name || !(price >= 0)) { toast("الاسم والثمن ضروريان"); return; }
      const cat = CATS[fd.get("category")] ? fd.get("category") : "soin";
      const old = editId ? products.find(x => x.id === editId) : null;
      const obj = {
        id: old ? old.id : (products.reduce((m, x) => Math.max(m, x.id), 0) + 1),
        name, ar: clean(fd.get("ar")) || name, category: cat, cat: CATS[cat][0], catAr: CATS[cat][1],
        desc: clean(fd.get("desc")), descAr: clean(fd.get("descAr")) || clean(fd.get("desc")), price, icon: clean(fd.get("icon")) || "🧴"
      };
      const img = pendingImage === undefined ? (old && old.image) : pendingImage;
      if (img) obj.image = img;
      const prevProducts = products;
      products = old ? products.map(x => x.id === old.id ? obj : x) : [...products, obj];
      if (persist()) { refresh(); closeSheet(); toast(old ? "تم حفظ التعديل" : "تمت إضافة المنتج"); }
      else products = prevProducts;
    });
  }

  /* ---------- export ---------- */
  function openExport() {
    const text = JSON.stringify({ settings, products }, null, 1), s = q("#admSheet");
    s.innerHTML = `<div class="adm-card"><h3>تصدير الكتالوج</h3>
      <p class="adm-hint">احفظ هاد المحتوى فـ ملف باسم <b>catalogue.json</b> وعوض بيه الملف القديم فـ المشروع.</p>
      <textarea id="admJson" rows="9" readonly></textarea>
      <div class="adm-login-btns"><button class="adm-primary" id="admDl">تحميل الملف</button><button id="admCp">نسخ</button><button id="admX">إغلاق</button></div></div>`;
    s.hidden = false;
    const ta = q("#admJson", s); ta.value = text;
    q("#admX", s).onclick = closeSheet;
    q("#admDl", s).onclick = () => {
      try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = "catalogue.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast("بدأ التحميل. إلا ما بدا، استعمل «نسخ»"); }
      catch (e) { toast("التحميل غير متاح هنا، استعمل «نسخ»"); }
    };
    q("#admCp", s).onclick = async () => {
      try { await navigator.clipboard.writeText(text); toast("تم النسخ"); }
      catch (e) { ta.focus(); ta.select(); toast("حدد النص وانسخو يدويا"); }
    };
  }

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const s = q("#admSheet"); if (s && !s.hidden) closeSheet();
  });
})();
