/* الصيغ الرياضية: العرض (SVG) + محرر الإدخال */
const MathTools = (() => {
  const TOKEN = /(\$[^$\n]+\$)/, RTL = /^\s*\\ar(?![a-zA-Z])\s*/, cache = new Map();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const ready = () => Boolean(window.MathJax?.tex2svg);
  const digits = (s) => s.replace(/(\d+(?:\.\d+)?(?:em|ex|pt))|\d/g, (m, u) => u || "٠١٢٣٤٥٦٧٨٩"[+m]);
  const wrapAr = (s) => s.split(/(\\(?:text|textrm|mathrm)\{[^{}]*\})/)
    .map((p, i) => (i % 2 ? p : p.replace(/[\u0621-\u065F\u0660-\u066C]+/g, "\\text{$&}"))).join("");

  function mirror(svg) {
    const h = document.createElement("div");
    h.style.cssText = "position:absolute;left:-9999px;direction:ltr";
    h.append(svg); document.body.append(h);
    const flip = (el, cx) => el.setAttribute("transform", `${el.getAttribute("transform") || ""} translate(${2 * cx} 0) scale(-1 1)`);
    svg.querySelectorAll("[data-mml-node]").forEach((n) => {
      const k = n.dataset.mmlNode;
      if (["mi", "mn", "mtext", "ms"].includes(k) || (k === "mo" && /[A-Za-z]/.test(n.textContent))) {
        const b = n.getBBox?.();
        if (b && b.width) flip(n, b.x + b.width / 2);
      }
    });
    const [x, , w] = svg.getAttribute("viewBox").split(" ").map(Number);
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.append(...svg.childNodes); svg.append(g); flip(g, x + w / 2); h.remove();
  }

  function image(latex, hindi = false) {
    if (!ready()) return `<span dir="ltr">${esc(latex)}</span>`;
    const isRtl = RTL.test(latex);
    let src = latex.replace(RTL, "");
    if (hindi) src = digits(src);
    if (isRtl) src = wrapAr(src);
    const key = (isRtl ? "r:" : "") + (hindi ? "h:" : "") + src;
    if (!cache.has(key)) {
      const svg = MathJax.tex2svg(src, { display: false }).querySelector("svg");
      const sz = (v) => (parseFloat(v) * 0.47).toFixed(3) + "em";
      const [w, h, al] = [sz(svg.getAttribute("width")), sz(svg.getAttribute("height")), sz(svg.style.verticalAlign || "0")];
      const box = svg.getAttribute("viewBox").split(" ").map(Number);
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svg.setAttribute("width", Math.ceil(box[2] / 20)); svg.setAttribute("height", Math.ceil(box[3] / 20));
      svg.removeAttribute("style");
      svg.querySelectorAll("text").forEach((t) => t.setAttribute("font-family", "Times New Roman, serif"));
      if (isRtl) mirror(svg);
      const xml = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, "#000");
      cache.set(key, `<img class="math-img" alt="${esc(latex)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}" style="width:${w};height:${h};vertical-align:${al}">`);
    }
    return cache.get(key);
  }

  const rich = (val, { blanks = false, hindi = false } = {}) => String(val ?? "").split(TOKEN)
    .map((p, i) => (i % 2 ? image(p.slice(1, -1), hindi) : blanks ? esc(p).replace(/_{2,}/g, '<span class="dots"></span>') : esc(p))).join("");

  const word = (w) => `\\text{${w}}`;
  const greek = (names) => names.split(" ").map((n) => ["\\" + n, null, n]);
  const list = (names) => names.split(" ").map((n) => ["\\" + n]);

  const groups = {
    "المتغيرات": [
      ..."س ص ع ل ك أ ب ج د".split(" ").map((w) => [word(w), null, w]),
      ..."x y z a b c d".split(" ").map((v) => [v, null, v]),
    ],
    "أساسيات": [
      ["\\frac{#?}{#?}", null, "كسر: بسط ومقام"],
      ["#?\\frac{#?}{#?}", null, "عدد كسري"],
      ["#?^{#?}", "x^{\\square}", "أس"],
      ["#?_{#?}", "x_{\\square}", "دليل سفلي"],
      ["#?_{#?}^{#?}", "x_{\\square}^{\\square}", "دليل وأس"],
      ["\\sqrt{#?}", null, "جذر تربيعي"],
      ["\\sqrt[#?]{#?}", null, "جذر من رتبة n"],
      ["\\left(#?\\right)", null, "أقواس"],
      ["\\left[#?\\right]"], ["\\left\\{#?\\right\\}"],
      ["\\left|#?\\right|", null, "قيمة مطلقة"],
      ["+"], ["-"], ["\\times"], ["\\div"], ["\\cdot"], ["="],
      ...list("neq approx equiv lt gt leq geq infty"),
      ["\\%"], ["#?^{\\circ}", "90^{\\circ}", "درجة"],
    ],
    "تفاضل وتكامل": [
      ["\\frac{d}{dx}\\left(#?\\right)", "\\frac{d}{dx}", "مشتقة"],
      ["\\frac{dy}{dx}"],
      ["\\frac{d^{2}y}{dx^{2}}", null, "مشتقة ثانية"],
      ["\\frac{d^{#?}y}{dx^{#?}}", "\\frac{d^{n}y}{dx^{n}}", "مشتقة نونية"],
      ["f'\\left(x\\right)"], ["f''\\left(x\\right)"],
      ["\\frac{\\partial #?}{\\partial #?}", "\\frac{\\partial f}{\\partial x}", "مشتقة جزئية"],
      ["\\int #?\\,dx", "\\int", "تكامل غير محدود"],
      ["\\int_{#?}^{#?} #?\\,dx", "\\int_{a}^{b}", "تكامل محدود"],
      ["\\iint #?\\,dA", "\\iint", "تكامل ثنائي"],
      ["\\iiint #?\\,dV", "\\iiint", "تكامل ثلاثي"],
      ["\\left[#?\\right]_{#?}^{#?}", "[F]_{a}^{b}", "التعويض بحدود التكامل"],
      ["\\lim_{x \\to #?} #?", "\\lim_{x\\to a}", "نهاية"],
      ["\\sum_{#?}^{#?} #?", "\\sum_{i=1}^{n}", "مجموع"],
      ["\\prod_{#?}^{#?} #?", "\\prod_{i=1}^{n}", "جداء"], ["\\Delta"],
      [`\\underset{#?\\to #?}{${word("نهـــا")}}\\,#?`, word("نهـــا"), "نهاية"],
      [`\\int_{#?}^{#?}#?\\,${word("ءس")}`, "\\int_{\\square}^{\\square}", "تكامل محدود بالنسبة إلى س"],
      [`\\int #?\\,${word("ءس")}`, `\\int ${word("ءس")}`, "تكامل بالنسبة إلى س"],
      [`\\frac{${word("ءص")}}{${word("ءس")}}`, null, "مشتقة ص بالنسبة إلى س"],
      [`\\frac{${word("ء")}}{${word("ءس")}}\\left(#?\\right)`, `\\frac{${word("ء")}}{${word("ءس")}}`, "مشتقة"],
      [`${word("ق")}\\left(${word("س")}\\right)=`, `${word("ق")}(${word("س")})`, "اقتران"],
    ],
    "دوال ولوغاريتم": [
      ...list("sin cos tan cot sec csc").map(
        ([f]) => [f + "\\left(#?\\right)", f]),
      ["\\sin^{-1}\\left(#?\\right)", "\\sin^{-1}"],
      ["\\ln\\left(#?\\right)", "\\ln", "لوغاريتم طبيعي"],
      ["\\log\\left(#?\\right)", "\\log"],
      ["\\log_{#?}\\left(#?\\right)", "\\log_{a}", "لوغاريتم للأساس a"],
      ["e", null, "العدد النيبيري"],
      ["e^{#?}", "e^{x}", "الدالة الأسية"],
      ["\\exp\\left(#?\\right)", "\\exp"],
      ["f\\left(x\\right)="], ["f^{-1}\\left(x\\right)", null, "الدالة العكسية"],
      ["f\\circ g", null, "تركيب دالتين"],
      [`${word("ق")}\\circ ${word("ج")}`, null, "تركيب دالتين"],
      ...["جا", "جتا", "ظا", "ظتا", "قا", "قتا"].map((w) => [`${word(w)}\\left(#?\\right)`, word(w), w]),
      [`${word("لو")}_{#?}\\left(#?\\right)`, `${word("لو")}_{\\square}`, "لوغاريتم للأساس"],
      [`${word("لوـهـ")}\\left(#?\\right)`, word("لوهـ"), "لوغاريتم طبيعي"],
      [`${word("هـ")}^{#?}`, `${word("هـ")}^{\\square}`, "العدد النيبيري مرفوعاً لأس"],
    ],
    "مصفوفات ونظم": [
      { matrixCustom: "bmatrix", label: "مصفوفة [ ]" },
      { matrixCustom: "vmatrix", label: "محدد | |" },
      ["\\begin{cases} #? \\\\ #? \\end{cases}", "\\begin{cases}a\\\\b\\end{cases}", "نظام معادلتين"],
      ["\\begin{cases} #? \\\\ #? \\\\ #? \\end{cases}", "\\begin{cases}a\\\\b\\\\c\\end{cases}", "نظام ثلاث معادلات"],
      ["#?^{-1}", "A^{-1}", "معكوس"], ["#?^{T}", "A^{T}", "منقول"],
      ["\\det\\left(#?\\right)", "\\det"],
    ],
    "مجموعات ومنطق": [
      ...list("in notin subset subseteq supset supseteq cup cap setminus emptyset forall exists nexists neg land lor therefore because"),
      ...["N", "Z", "Q", "R", "C"].map((l) => ["\\mathbb{" + l + "}"]),
      ["\\left\\{ #? \\mid #? \\right\\}", "\\{x\\mid P\\}", "الصفة المميزة"],
    ],
    "إحصاء وأعداد مركبة": [
      ["#?!", "n!", "مضروب"],
      ["\\binom{#?}{#?}", "\\binom{n}{r}", "توافيق"],
      ["{}^{#?}P_{#?}", "{}^{n}P_{r}", "تباديل"],
      ["\\bar{#?}", "\\bar{x}", "الوسط الحسابي"],
      ["\\sigma^{2}", null, "التباين"],
      ["P\\left(#? \\mid #?\\right)", "P(A\\mid B)", "احتمال شرطي"],
      ["i", null, "الوحدة التخيلية"],
      ["\\overline{z}", null, "المرافق"],
      ["\\mathrm{H}_{2}\\mathrm{O}", null, "صيغة كيميائية"],
    ],
    "حروف يونانية": [
      ...greek("alpha beta gamma delta epsilon theta kappa lambda mu pi sigma tau upsilon phi varphi chi psi omega"),
      ...greek("Delta Theta Lambda Pi Sigma Omega"),
    ],
  };

  let dialog, field, preview, target, range, group = Object.keys(groups)[0], latex = "", isRtl = false;
  const $d = (s) => dialog.querySelector(s);
  const clean = (s) => s.replace(/\\placeholder(\[[^\]]*\])?\{\}/g, "\\square ").replace(/\\differentialD/g, "d")
    .replace(/\\exponentialE/g, "e").replace(/\\imaginaryI/g, "i").replace(/\$/g, "").replace(/\s*\n\s*/g, " ").trim();
  const tagged = (s) => (isRtl ? `\\ar ${s}` : s);
  const renderPreview = () => { preview.innerHTML = latex ? image(tagged(latex), target?.hindi) : ""; };

  function build() {
    dialog = document.createElement("div");
    dialog.className = "math-overlay"; dialog.hidden = true;
    dialog.innerHTML = `<div class="math-dialog" role="dialog" aria-modal="true">
      <div class="math-head"><h3>كتابة صيغة رياضية</h3><button type="button" class="icon-btn" data-math="cancel">✕</button></div>
      <div class="math-direction"><span>اتجاه الصيغة:</span>
        <button type="button" data-dir="rtl">عربي</button><button type="button" data-dir="ltr">إنجليزي</button></div>
      <div class="math-input" dir="ltr"></div>
      <div class="math-tabs"></div><div class="math-keys" dir="ltr"></div>
      <div class="math-preview-label">كما ستظهر في الورقة</div><div class="math-preview" dir="ltr"></div>
      <div class="math-actions">
        <button type="button" class="btn btn-primary" data-math="insert">✓ تأكيد وإدراج</button>
        <button type="button" class="btn btn-soft" data-math="clear">مسح</button>
        <button type="button" class="btn btn-soft" data-math="cancel">إلغاء</button>
      </div></div>`;
    document.body.append(dialog);
    preview = $d(".math-preview");

    if (window.MathLive && customElements.get("math-field")) {
      MathLive.MathfieldElement.soundsDirectory = null;
      MathLive.MathfieldElement.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive@0.111.4/fonts";
      field = new MathLive.MathfieldElement();
      $d(".math-input").append(field);
      field.addEventListener("input", () => { latex = clean(field.getValue("latex-expanded")); renderPreview(); });
    }

    $d(".math-tabs").innerHTML = Object.keys(groups).map((k) => `<button type="button" data-group="${esc(k)}">${esc(k)}</button>`).join("");
    $d(".math-keys").addEventListener("pointerdown", (e) => { if (!e.target.closest("input")) e.preventDefault(); });
    dialog.addEventListener("click", onClick);
    dialog.addEventListener("keydown", (e) => e.key === "Escape" && close());
    showGroup(group);
  }

  function showGroup(name) {
    group = name;
    $d(".math-tabs").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.group === name));
    $d(".math-keys").innerHTML = groups[name].map((k, i) => k.matrixCustom
      ? `<div class="math-matrix" dir="rtl"><span>${esc(k.label)}</span>
          <label>صفوف <input type="number" min="1" max="8" value="2" data-rows></label>
          <label>أعمدة <input type="number" min="1" max="8" value="2" data-cols></label>
          <button type="button" data-matrix-env="${k.matrixCustom}">إدراج</button></div>`
      : `<button type="button" data-key="${i}">${image(k[1] || k[0].replace(/#\?/g, "\\square"))}</button>`).join("");
  }

  function setDir(rtl) {
    isRtl = rtl;
    dialog.classList.toggle("is-rtl", rtl);
    dialog.querySelectorAll("[data-dir]").forEach((b) => b.classList.toggle("active", (b.dataset.dir === "rtl") === rtl));
    renderPreview();
  }

  function insert(code) {
    if (field) {
      field.mode = "math";
      field.insert(code, { format: "latex", mode: "math", focus: true, selectionMode: "placeholder" });
      latex = clean(field.getValue("latex-expanded"));
    } else latex = clean(`${latex} ${code}`);
    renderPreview();
  }

  async function onClick(e) {
    if (e.target === dialog) return close();
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.group) return showGroup(b.dataset.group);
    if (b.dataset.dir) return setDir(b.dataset.dir === "rtl");
    if (b.dataset.key !== undefined) {
      let code = groups[group][b.dataset.key][0];
      if (group === "المتغيرات" && /\\text\{[^{}]*\}$/.test(latex)) code = `\\,${code}`;
      return insert(code);
    }
    if (b.dataset.matrixEnv) {
      const box = b.closest(".math-matrix");
      const r = Math.min(8, Math.max(1, +box.querySelector("[data-rows]").value || 2));
      const c = Math.min(8, Math.max(1, +box.querySelector("[data-cols]").value || 2));
      const body = Array.from({ length: r }, () => Array(c).fill("#?").join(" & ")).join(" \\\\ ");
      return insert(`\\begin{${b.dataset.matrixEnv}} ${body} \\end{${b.dataset.matrixEnv}}`);
    }
    const act = b.dataset.math;
    if (act === "cancel") return close();
    if (act === "clear") { latex = ""; field?.setValue("", { silenceNotifications: true }); return renderPreview(); }
    if (!clean(latex)) return Dialog.alert("اكتب الصيغة أولاً.");
    if (latex.includes("\\square") && !(await Dialog.confirm("توجد خانات فارغة (□). هل تريد المتابعة؟"))) return;
    const el = target?.element;
    if (el?.isConnected) {
      const gap = /\S$/.test(el.value.slice(0, range[0])) ? " " : "";
      el.setRangeText(`${gap}$${tagged(latex)}$`, range[0], range[1], "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    close(); el?.focus();
  }

  function open(element, { hindi = false, arabic = false } = {}) {
    if (!dialog) build();
    target = { element, hindi };
    let start = element.selectionStart ?? element.value.length, end = element.selectionEnd ?? start, found = "";
    for (const m of element.value.matchAll(/\$([^$\n]+)\$/g)) {
      if (start > m.index && start < m.index + m[0].length) [start, end, found] = [m.index, m.index + m[0].length, m[1]];
    }
    range = [start, end];
    setDir(found ? RTL.test(found) : arabic);
    latex = found.replace(RTL, "");
    dialog.hidden = false;
    field?.setValue(latex, { silenceNotifications: true });
    renderPreview();
    setTimeout(() => field?.focus(), 50);
  }

  const close = () => { window.mathVirtualKeyboard?.hide(); dialog.hidden = true; };
  return { rich, open, ready };
})();