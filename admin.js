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
  function persist() {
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
      ...(typeof p.image === "string" && p.image.startsWith("data:image/") ? { image: p.image } : {})
    };
  }
  function normalizePhone(v) {
    let d = String(v || "").replace(/\D/g, "");
    if (/^0[5-7]\d{8}$/.test(d)) { d = "212" + d.slice(1); toast("تحول الرقم للصيغة الدولية للمغرب: " + d); }
    if (d.startsWith("00")) d = d.slice(2);
    return d;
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
        <input id="admPass" type="password" inputmode="numeric" autocomplete="off" placeholder="••••" />
        <p class="adm-err" id="admErr" aria-live="polite"></p>
        <div class="adm-login-btns"><button type="submit" class="adm-primary">دخول</button><button type="button" id="admLoginCancel">إلغاء</button></div></form>`;
      document.body.appendChild(d);
      q("#admLoginCancel", d).onclick = () => d.close();
      q("#admLoginForm", d).addEventListener("submit", e => {
        e.preventDefault();
        const v = q("#admPass", d).value;
        if (v === PASSWORD) { tries = 0; d.close(); openPanel(); }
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
      <nav class="adm-tabs"><button class="on" data-tab="products">المنتجات</button><button data-tab="settings">الإعدادات</button></nav>
      <div class="adm-body">
        <div class="adm-note">ملاحظة: التغييرات كتتسجل فـ هاد المتصفح فقط، والزبناء ما غاديش يشوفوها. باش تظهر للجميع: اضغط «تصدير الكتالوج»، وعوض الملف <b>catalogue.json</b> فـ المشروع بالملف الجديد، ومن بعد عاود النشر.</div>
        <section data-pane="products">
          <div class="adm-toolbar"><button class="adm-primary" data-act="add">＋ إضافة منتج</button><span id="admCount"></span></div>
          <div id="admList"></div>
        </section>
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
        </section>
      </div>
      <div class="adm-sheet" id="admSheet" hidden></div>`;
    document.body.appendChild(p);

    p.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.tab) { qa("[data-tab]", p).forEach(x => x.classList.toggle("on", x === b)); qa("[data-pane]", p).forEach(s => s.hidden = s.dataset.pane !== b.dataset.tab); return; }
      const act = b.dataset.act;
      if (act === "close") closePanel();
      else if (act === "add") openForm(null);
      else if (act === "export") openExport();
      else if (act === "import") q("#admImport", p).click();
      else if (act === "reset") confirmTwice(b, "اضغط مرة أخرى للتأكيد", () => { try { localStorage.removeItem(LS_CAT); } catch (e) {} location.reload(); });
      else if (b.dataset.edit) openForm(+b.dataset.edit);
      else if (b.dataset.del) confirmTwice(b, "تأكيد الحذف؟", () => { products = products.filter(x => x.id !== +b.dataset.del); persist(); refresh(); toast("تم حذف المنتج"); });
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
    return p;
  }
  function fillSettings() {
    const f = q("#admSettings"); if (!f) return;
    f.whatsapp.value = settings.whatsapp || (WHATSAPP_NUMBER !== "00000000000" ? WHATSAPP_NUMBER : "");
    f.currency.value = settings.currency || "EUR"; f.hideDemoNote.checked = !!settings.hideDemoNote;
  }
  function renderList() {
    const l = q("#admList"); if (!l) return;
    q("#admCount").textContent = products.length + " منتج";
    l.innerHTML = products.map(p => `<div class="adm-row">
      <div class="adm-thumb">${p.image ? `<img src="${esc(p.image)}" alt="">` : esc(p.icon)}</div>
      <div class="adm-info"><b>${esc(p.name)}</b><small>${esc(p.ar)} • ${esc(CATS[p.category] ? CATS[p.category][1] : "")} • ${esc(money(p.price))}</small></div>
      <div class="adm-btns"><button data-edit="${p.id}">تعديل</button><button class="adm-danger" data-del="${p.id}">حذف</button></div></div>`).join("")
      || '<p class="adm-empty">ما كاين حتى منتج. اضغط «إضافة منتج».</p>';
  }
  function openPanel() {
    let p = q("#admPanel") || buildPanel();
    fillSettings(); renderList(); p.hidden = false; document.body.style.overflow = "hidden"; p.scrollTop = 0;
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
