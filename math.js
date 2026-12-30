/* =========================================
   الصيغ الرياضية: العرض + محرر الإدخال
   تُحفظ الصيغة داخل النص بصيغة LaTeX بين علامتي $
========================================= */

const MathTools = (() => {
  const TOKEN = /(\$[^$\n]+\$)/;
  const svgCache = new Map();

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const ready = () => Boolean(window.MathJax?.tex2svg);

  // أرقام عربية داخل الصيغة (مع ترك أبعاد الأوامر مثل 1em)
  const hindiDigits = (latex) =>
    latex.replace(/(\d+(?:\.\d+)?(?:em|ex|pt))|\d/g, (m, unit) =>
      unit ? m : "٠١٢٣٤٥٦٧٨٩"[+m]);

  // علامة داخل الصيغة: \ar تعني أنها تُكتب من اليمين إلى اليسار
  const RTL_MARK = /^\s*\\ar(?![a-zA-Z])\s*/;

  // الكلمات والأرقام العربية توضع في \text حتى تبقى الحروف متصلة والأعداد مرتبة
  const wrapArabic = (latex) =>
    latex
      .split(/(\\(?:text|textrm|mathrm)\{[^{}]*\})/)
      .map((part, i) =>
        i % 2 ? part : part.replace(/[\u0621-\u065F\u0660-\u066C]+/g, "\\text{$&}"))
      .join("");

  // نعكس تخطيط الصيغة كاملاً (الجذر، التكامل، الأسس...) ثم نعيد الحروف والأرقام لوضعها الصحيح
  function mirror(svg) {
    const holder = document.createElement("div");
    // القياس باتجاه ltr كما تُرسم الصورة لاحقاً (الصفحة نفسها rtl)
    holder.style.cssText = "position:absolute;left:-9999px;top:0;direction:ltr";
    holder.appendChild(svg);
    document.body.appendChild(holder);

    const flip = (node, center) =>
      node.setAttribute("transform",
        `${node.getAttribute("transform") || ""} translate(${2 * center} 0) scale(-1 1)`);

    svg.querySelectorAll("[data-mml-node]").forEach((node) => {
      const type = node.dataset.mmlNode;
      const readable = ["mi", "mn", "mtext", "ms"].includes(type) ||
        (type === "mo" && [...node.querySelectorAll("[data-c]")].some((glyph) =>
          /[A-Za-z]/.test(String.fromCodePoint(parseInt(glyph.dataset.c, 16)))));
      if (!readable) return;
      const b = node.getBBox();
      flip(node, b.x + b.width / 2);
    });

    const [x, , width] = svg.getAttribute("viewBox").split(" ").map(Number);
    const root = document.createElementNS("http://www.w3.org/2000/svg", "g");
    root.append(...svg.childNodes);
    svg.appendChild(root);
    flip(root, x + width / 2);
    holder.remove();
  }

  // يحول LaTeX إلى صورة SVG حتى تظهر كما هي في المعاينة والطباعة و PNG
  function image(latex, hindi = false) {
    if (!ready()) return `<span dir="ltr">${esc(latex)}</span>`;
    const rtl = RTL_MARK.test(latex);
    let source = latex.replace(RTL_MARK, "");
    if (hindi) source = hindiDigits(source);
    if (rtl) source = wrapArabic(source);
    const key = (rtl ? "rtl:" : "") + source;
    if (!svgCache.has(key)) {
      const svg = MathJax.tex2svg(source, { display: false }).querySelector("svg");
      const EX = 0.47; // حجم وحدة ex بالنسبة لحجم الخط
      const size = (v) => (parseFloat(v) * EX).toFixed(3) + "em";
      const width = size(svg.getAttribute("width"));
      const height = size(svg.getAttribute("height"));
      const align = size(svg.style.verticalAlign || "0");
      const box = svg.getAttribute("viewBox").split(" ").map(Number);
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svg.setAttribute("width", Math.ceil(box[2] / 20));
      svg.setAttribute("height", Math.ceil(box[3] / 20));
      svg.removeAttribute("style");
      svg.querySelectorAll("text").forEach((t) =>
        t.setAttribute("font-family", "Times New Roman, serif"));
      if (rtl) mirror(svg);
      const xml = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, "#000");
      svgCache.set(key,
        `<img class="math-img" alt="${esc(latex)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}" style="width:${width};height:${height};vertical-align:${align}">`);
    }
    return svgCache.get(key);
  }

  // نص عادي + صيغ رياضية -> HTML آمن
  function rich(value, { blanks = false, hindi = false } = {}) {
    return String(value ?? "")
      .split(TOKEN)
      .map((part, i) => {
        if (i % 2) return image(part.slice(1, -1), hindi);
        const html = esc(part);
        return blanks ? html.replace(/_{2,}/g, '<span class="dots"></span>') : html;
      })
      .join("");
  }

  /* ---------- لوحة الرموز ---------- */

  // [LaTeX المُدرج ، LaTeX الزر (اختياري) ، الوصف]
  const greek = (names) => names.split(" ").map((n) => ["\\" + n, null, n]);
  const list = (names) => names.split(" ").map((n) => ["\\" + n]);

  const groups = {
    "أساسيات": [
      ["\\frac{#?}{#?}", null, "كسر: بسط ومقام"],
      ["#?\\frac{#?}{#?}", "1\\frac{2}{3}", "عدد كسري"],
      ["#?^{#?}", "x^{\\square}", "أس"],
      ["#?_{#?}", "x_{\\square}", "دليل سفلي"],
      ["#?_{#?}^{#?}", "x_{\\square}^{\\square}", "دليل وأس"],
      ["\\sqrt{#?}", null, "جذر تربيعي"],
      ["\\sqrt[#?]{#?}", null, "جذر من رتبة n"],
      ["\\left(#?\\right)", null, "أقواس"],
      ["\\left[#?\\right]"], ["\\left\\{#?\\right\\}"],
      ["\\left|#?\\right|", null, "قيمة مطلقة"],
      ["+"], ["-"], ["\\times"], ["\\div"], ["\\pm"], ["\\mp"], ["\\cdot"], ["="],
      ...list("neq approx equiv propto lt gt leq geq ll gg infty"),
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
      ["\\oint #?", "\\oint", "تكامل مغلق"],
      ["\\left[#?\\right]_{#?}^{#?}", "[F]_{a}^{b}", "التعويض بحدود التكامل"],
      ["\\lim_{x \\to #?} #?", "\\lim_{x\\to a}", "نهاية"],
      ["\\sum_{#?}^{#?} #?", "\\sum_{i=1}^{n}", "مجموع"],
      ["\\prod_{#?}^{#?} #?", "\\prod_{i=1}^{n}", "جداء"],
      ["\\nabla"], ["\\partial"], ["\\Delta"],
    ],
    "دوال ولوغاريتم": [
      ...list("sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh").map(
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
    ],
    "مصفوفات ونظم": [
      { matrix: "pmatrix", name: "( )" }, { matrix: "bmatrix", name: "[ ]" },
      { matrix: "vmatrix", name: "محدد | |" }, { matrix: "matrix", name: "بدون أقواس" },
      ["\\begin{cases} #? \\\\ #? \\end{cases}", "\\begin{cases}a\\\\b\\end{cases}", "نظام معادلتين"],
      ["\\begin{cases} #? \\\\ #? \\\\ #? \\end{cases}", "\\begin{cases}a\\\\b\\\\c\\end{cases}", "نظام ثلاث معادلات"],
      ["#?^{-1}", "A^{-1}", "معكوس"], ["#?^{T}", "A^{T}", "منقول"],
      ["\\det\\left(#?\\right)", "\\det"],
      ["\\cdots"], ["\\vdots"], ["\\ddots"],
    ],
    "حروف يونانية": [
      ...greek("alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega"),
      ...greek("Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega"),
    ],
    "مجموعات ومنطق": [
      ...list("in notin subset subseteq supset supseteq cup cap setminus emptyset forall exists nexists neg land lor therefore because"),
      ...["N", "Z", "Q", "R", "C"].map((l) => ["\\mathbb{" + l + "}"]),
      ["\\left\\{ #? \\mid #? \\right\\}", "\\{x\\mid P\\}", "الصفة المميزة"],
    ],
    "هندسة وأسهم": [
      ...list("angle triangle perp parallel cong sim to rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow mapsto uparrow downarrow rightleftharpoons"),
      ["\\overline{#?}", "\\overline{AB}", "قطعة مستقيمة"],
      ["\\overrightarrow{#?}", "\\overrightarrow{AB}", "متجه"],
      ["\\vec{#?}", "\\vec{v}"], ["\\hat{#?}", "\\hat{x}"],
      ["\\overset{\\frown}{#?}", "\\overset{\\frown}{AB}", "قوس"],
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
      ["\\operatorname{Re}\\left(#?\\right)", "\\operatorname{Re}"],
      ["\\operatorname{Im}\\left(#?\\right)", "\\operatorname{Im}"],
      ["\\mathrm{H}_{2}\\mathrm{O}", null, "صيغة كيميائية"],
      ["\\text{#?}", "\\text{نص}", "نص داخل الصيغة"],
    ],
  };

  // رموز الرياضيات العربية: [LaTeX ، LaTeX الزر ، الوصف]
  const word = (w) => `\\text{${w}}`;
  const arabicGroups = {
    "متغيرات عربية": "س ص ع ل م ن أ ب جـ د هـ ر ق ك ط ف".split(" ")
      .map((w) => [word(w), null, w]),
    "دوال ونهايات عربية": [
      ...["جا", "جتا", "ظا", "ظتا", "قا", "قتا"].map((w) => [`${word(w)}\\left(#?\\right)`, word(w), w]),
      [`${word("لو")}_{#?}\\left(#?\\right)`, `${word("لو")}_{\\square}`, "لوغاريتم للأساس"],
      [`${word("لوـهـ")}\\left(#?\\right)`, word("لوـهـ"), "لوغاريتم طبيعي"],
      [`${word("هـ")}^{#?}`, `${word("هـ")}^{\\square}`, "العدد النيبيري مرفوعاً لأس"],
      [`\\underset{#?\\to #?}{${word("نهـــا")}}\\,#?`, word("نهـــا"), "نهاية"],
      [`\\overset{#?}{\\underset{#?}{${word("مجـ")}}}\\,#?`, word("مجـ"), "مجموع"],
      [`\\int_{#?}^{#?}#?\\,${word("ءس")}`, "\\int_{\\square}^{\\square}", "تكامل محدود بالنسبة إلى س"],
      [`\\int #?\\,${word("ءس")}`, `\\int ${word("ءس")}`, "تكامل بالنسبة إلى س"],
      [`\\frac{${word("ءص")}}{${word("ءس")}}`, null, "مشتقة ص بالنسبة إلى س"],
      [`\\frac{${word("ء")}}{${word("ءس")}}\\left(#?\\right)`, `\\frac{${word("ء")}}{${word("ءس")}}`, "مشتقة"],
      [`${word("ق")}\\left(${word("س")}\\right)=`, `${word("ق")}(${word("س")})`, "اقتران"],
    ],
  };
  Object.assign(groups, arabicGroups);

  /* ---------- نافذة المحرر ---------- */

  let dialog, field, source, preview, target, range, activeGroup;

  const $d = (s) => dialog.querySelector(s);

  function build() {
    dialog = document.createElement("div");
    dialog.className = "math-overlay";
    dialog.hidden = true;
    dialog.innerHTML = `
      <div class="math-dialog" role="dialog" aria-modal="true" aria-labelledby="mathTitle">
        <div class="math-head">
          <h3 id="mathTitle">كتابة صيغة رياضية</h3>
          <button type="button" class="icon-btn" data-math="cancel" aria-label="إغلاق">✕</button>
        </div>
        <div class="math-direction">
          <span>اتجاه الصيغة:</span>
          <button type="button" data-dir="rtl">من اليمين (عربي)</button>
          <button type="button" data-dir="ltr">من اليسار (إنجليزي)</button>
        </div>
        <div class="math-input" dir="ltr"></div>
        <p class="math-rtl-note">اكتب هنا بالترتيب (الأول فالتالي)، وشكلها العربي من اليمين يظهر في المربع أسفل الرموز.</p>
        <div class="math-tabs"></div>
        <div class="math-keys" dir="ltr"></div>
        <details>
          <summary>كود LaTeX (للمتقدمين)</summary>
          <textarea class="math-source" dir="ltr" spellcheck="false"></textarea>
        </details>
        <div class="math-preview-label">كما ستظهر في الورقة</div>
        <div class="math-preview" dir="ltr"></div>
        <div class="math-actions">
          <button type="button" class="btn btn-primary" data-math="insert">✓ تأكيد وإدراج في السؤال</button>
          <button type="button" class="btn btn-soft" data-math="copy">نسخ</button>
          <button type="button" class="btn btn-soft" data-math="clear">مسح</button>
          <button type="button" class="btn btn-soft" data-math="cancel">إلغاء</button>
        </div>
      </div>`;
    document.body.appendChild(dialog);

    source = $d(".math-source");
    preview = $d(".math-preview");

    // المحرر المرئي (MathLive)، وعند تعذر تحميله يبقى محرر الكود
    if (window.MathLive && customElements.get("math-field")) {
      MathLive.MathfieldElement.soundsDirectory = null;
      MathLive.MathfieldElement.fontsDirectory =
        "https://cdn.jsdelivr.net/npm/mathlive@0.111.4/fonts";
      field = new MathLive.MathfieldElement();
      $d(".math-input").appendChild(field);
      field.addEventListener("input", () => {
        source.value = clean(field.getValue("latex-expanded"));
        update();
      });
    } else {
      $d("details").open = true;
    }

    source.addEventListener("input", () => {
      field?.setValue(source.value, { silenceNotifications: true });
      update();
    });

    Object.keys(groups).forEach((name) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.textContent = name;
      tab.dataset.group = name;
      $d(".math-tabs").appendChild(tab);
    });

    // منع سرقة المؤشر من حقل الصيغة عند ضغط الرموز
    $d(".math-keys").addEventListener("pointerdown", (e) => e.preventDefault());

    dialog.addEventListener("click", onClick);
    dialog.addEventListener("keydown", (e) => e.key === "Escape" && close());
    showGroup(Object.keys(groups)[0]);
  }

  function showGroup(name) {
    activeGroup = name;
    $d(".math-tabs").querySelectorAll("button").forEach((b) =>
      b.classList.toggle("active", b.dataset.group === name));

    $d(".math-keys").innerHTML = groups[name].map((key, i) => {
      if (key.matrix) {
        const sizes = ["2×2", "2×3", "3×2", "3×3", "4×4", "2×1", "3×1", "1×3"];
        return `<div class="math-matrix" dir="rtl"><span>مصفوفة ${key.name}</span>${sizes
          .map((s) => `<button type="button" data-matrix="${key.matrix}" data-size="${s}">${s}</button>`)
          .join("")}</div>`;
      }
      const [insert, label, title] = key;
      const shown = label || insert.replace(/#\?/g, "\\square");
      return `<button type="button" data-key="${i}" title="${esc(title || "")}">${image(shown)}</button>`;
    }).join("");
  }

  let rtl = false;

  // الصيغة كما تُحفظ داخل السؤال
  const withMark = (latex) => (rtl ? `\\ar ${latex}` : latex);

  function setDirection(value) {
    rtl = value;
    dialog.classList.toggle("is-rtl", rtl);
    dialog.querySelectorAll("[data-dir]").forEach((b) =>
      b.classList.toggle("active", (b.dataset.dir === "rtl") === rtl));
    update();
  }

  function insert(latex) {
    if (field) {
      // بعد إدراج كلمة عربية يبقى MathLive في وضع النص، فنعيده لوضع الرياضيات
      field.mode = "math";
      field.insert(latex, {
        format: "latex", mode: "math", focus: true, selectionMode: "placeholder",
      });
      if (!latex.includes("#?")) field.mode = "math";
      source.value = clean(field.getValue("latex-expanded"));
    } else {
      source.setRangeText(latex.replace(/#\?/g, "{}"), source.selectionStart, source.selectionEnd, "end");
      source.focus();
    }
    update();
  }

  // توحيد أوامر MathLive الخاصة إلى LaTeX قياسي
  const clean = (latex) =>
    latex
      .replace(/\\placeholder(\[[^\]]*\])?\{\}/g, "\\square ")
      .replace(/\\differentialD/g, "d")
      .replace(/\\exponentialE/g, "e")
      .replace(/\\imaginaryI/g, "i")
      .replace(/\\imaginaryJ/g, "j")
      .replace(/\$/g, "")
      .replace(/\s*\n\s*/g, " ")
      .trim();

  function update() {
    const latex = source.value.trim();
    preview.innerHTML = latex ? image(withMark(latex), target?.hindi) : "";
  }

  function onClick(e) {
    if (e.target === dialog) return close();
    const button = e.target.closest("button");
    if (!button) return;

    if (button.dataset.group) return showGroup(button.dataset.group);
    if (button.dataset.dir) return setDirection(button.dataset.dir === "rtl");
    if (button.dataset.key !== undefined) {
      let latex = groups[activeGroup][button.dataset.key][0];
      // فاصل صغير حتى لا يلتصق متغيران عربيان متتاليان في كلمة واحدة
      if (activeGroup === "متغيرات عربية" && /\\text\{[^{}]*\}$/.test(source.value)) {
        latex = `\\,${latex}`;
      }
      return insert(latex);
    }

    if (button.dataset.matrix) {
      const [rows, cols] = button.dataset.size.split("×").map(Number);
      const body = Array(rows).fill(Array(cols).fill("#?").join(" & ")).join(" \\\\ ");
      const env = button.dataset.matrix;
      return insert(`\\begin{${env}} ${body} \\end{${env}}`);
    }

    const action = button.dataset.math;
    if (action === "cancel") return close();
    if (action === "clear") {
      source.value = "";
      field?.setValue("", { silenceNotifications: true });
      if (field) field.mode = "math";
      return update();
    }

    const latex = clean(source.value);
    if (!latex) return alert("اكتب الصيغة أولاً.");
    if (latex.includes("\\square") &&
        !confirm("توجد خانات فارغة (□) في الصيغة. هل تريد المتابعة؟")) return;

    if (action === "copy") return copy(`$${withMark(latex)}$`, button);

    const el = target?.element;
    if (el?.isConnected) {
      const gap = /\S$/.test(el.value.slice(0, range[0])) ? " " : "";
      el.setRangeText(`${gap}$${withMark(latex)}$`, range[0], range[1], "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    close();
    el?.focus();
  }

  async function copy(text, button) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    button.textContent = "✓ تم النسخ";
    setTimeout(() => (button.textContent = "نسخ"), 1500);
  }

  function open(element, { hindi = false, arabic = false } = {}) {
    if (!dialog) build();
    target = { element, hindi };

    let start = element.selectionStart ?? element.value.length;
    let end = element.selectionEnd ?? start;
    let latex = "";

    // المؤشر داخل صيغة موجودة: نعدلها بدلاً من إضافة جديدة
    for (const m of element.value.matchAll(/\$([^$\n]+)\$/g)) {
      if (start > m.index && start < m.index + m[0].length) {
        [start, end, latex] = [m.index, m.index + m[0].length, m[1]];
      }
    }
    range = [start, end];
    // صيغة موجودة تحتفظ باتجاهها، والجديدة تتبع لغة الورقة
    const direction = latex ? RTL_MARK.test(latex) : arabic;
    latex = latex.replace(RTL_MARK, "");

    dialog.hidden = false;
    source.value = latex;
    field?.setValue(latex, { silenceNotifications: true });
    showGroup(direction && !latex ? "متغيرات عربية" : activeGroup);
    setDirection(direction);
    setTimeout(() => (field || source).focus(), 50);
  }

  function close() {
    window.mathVirtualKeyboard?.hide();
    dialog.hidden = true;
  }

  return { rich, open, ready };
})();
