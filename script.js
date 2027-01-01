
/* =========================================
   SMART EXAM BUILDER
   جميع البيانات محلية داخل المتصفح
========================================= */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* =========================================
   1. APPLICATION STATE
========================================= */

const state = {
  mode: "official",
  lang: "ar",
  arabicNumbers: true,

  questions: [],

  wizardMode: null,
  wizardStep: "language",
  completedSteps: [],
};

const fields = [
  "directorate",
  "school",
  "examType",
  "semester",
  "subject",
  "year",
  "totalMark",
];

const defaults = {
  directorate: "",
  school: "",
  examType: "شهري",
  semester: "الأول",
  subject: "",
  year: "2026 / 2027",
  totalMark: 100,
};

const wizardTitles = {
  header: "الترويسة الرسمية",
  language: "إعدادات الورقة",
  questions: "إدارة الأسئلة",
};

const questionTypes = {
  mcq: "اختيار من متعدد",
  tf: "صح أو خطأ",
  complete: "أكمل الفراغ",
  essay: "مقالي",
  match: "وصل",
  passage: "قطعة فهم",
  wordbank: "صندوق كلمات",
  bonus: "سؤال إضافي",
};

const questionDefaults = {
  mcq: "اختر الإجابة الصحيحة مما بين القوسين",
  tf: "ضع إشارة صح أو خطأ",
  complete: "أكمل الفراغ",
  essay: "أجب عن الأسئلة التالية",
  match: "وصل بين العبارات",
  passage: "قطعة الفهم والاستيعاب",
  wordbank: "صندوق الكلمات",
  bonus: "السؤال الإضافي",
};

const ordinalAr = [
  "الأول",
  "الثاني",
  "الثالث",
  "الرابع",
  "الخامس",
  "السادس",
  "السابع",
  "الثامن",
  "التاسع",
  "العاشر",
];

const ordinalEn = [
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
  "Ninth",
  "Tenth",
];

const optionLetters = ["أ", "ب", "ج", "د"];

/* =========================================
   2. GENERAL HELPERS
========================================= */

function escapeHTML(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[c],
  );
}

function getVal(id) {
  return $("#" + id)?.value ?? "";
}

function setVal(id, value) {
  const el = $("#" + id);

  if (el) {
    el.value = value ?? "";
  }
}

function isAr() {
  return state.lang === "ar";
}

// أرقام واجهة الإعدادات (لا تتأثر بلغة الورقة)
function num(n) {
  return state.arabicNumbers
    ? String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])
    : String(n);
}

// أرقام ورقة الامتحان
function paperNum(n) {
  return isAr() ? num(n) : String(n);
}

// نص الورقة: يترجم عند اختيار الإنجليزية
function tr(value) {
  return isAr() ? String(value ?? "") : Translator.text(value);
}

// نص + صيغ رياضية كما يظهر في الورقة
function paperText(value, blanks = false) {
  return MathTools.rich(tr(value), { blanks, arabicNumbers: isAr() && state.arabicNumbers });
}

function splitWords(value) {
  // لا نقسم عند الفواصل الموجودة داخل الصيغ الرياضية
  return (String(value || "").match(/(\$[^$\n]+\$|[^,،$]|\$)+/g) || [])
    .map((word) => word.trim())
    .filter(Boolean);
}

function labels() {
  return isAr()
    ? {
        student: "اسم الطالب",
        grade: "الصف",
        section: "الشعبة",
        mark: "الدرجة",
        exam: "امتحان",
        time: "الزمن",
        q: "السؤال",
      }
    : {
        student: "Student Name",
        grade: "Grade",
        section: "Section",
        mark: "Total Mark",
        exam: "Exam",
        time: "Duration",
        q: "Question",
      };
}

function createId() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function getQuestion(id) {
  return state.questions.find((q) => q.id === id);
}

// قطعة الفهم فقط تعتبر نوع محتوى بلا فقرات
function isContentType(type) {
  return type === "passage";
}

function isQuestionTypeAlreadyUsed(type) {
  return state.questions.some((q) => q.type === type);
}

/* =========================================
   3. QUESTION DATA STRUCTURE
========================================= */

function makeItem(type) {
  return {
    id: createId(),
    text: "",
    options: type === "mcq" ? ["", "", "", ""] : [],
  };
}

function makeQuestion(type, title = "", count = 1) {
  const contentType = isContentType(type);

  const safeCount = contentType
    ? 0
    : Math.min(20, Math.max(1, Number(count) || 1));

  return {
    id: createId(),
    type,

    title: title || questionDefaults[type] || "سؤال جديد", 

    mark: "",

    count: safeCount,

    items: Array.from(
      { length: safeCount },
      () => ({
        ...makeItem(type),
        ...(type === "match" ? { matchText: "" } : {}),
      }),
    ),

    lines: 3,
    answerType: "dotted",
    optionLayout: "2",

    passage: "",
    words: "",
    image: "",

    completed: false,
  };
}

/* =========================================
   4. LEGACY DATA MIGRATION
========================================= */

function normalizeQuestion(old) {
  if (!old || typeof old !== "object") return null;

  const type = questionTypes[old.type] ? old.type : "essay";

  const q = {
    id: old.id || createId(),
    type,

    title: old.title || questionDefaults[type] || "سؤال جديد",

    mark: old.mark ?? "",

    count: 1,

    items: [],

    lines: old.lines || 3,
    answerType: old.answerType || "dotted",
    optionLayout: old.optionLayout === "4" ? "4" : "2",

    passage: old.passage || "",
    words: old.words || "",
    image: old.image || "",

    completed: old.completed === true,
  };

  // قطعة الفهم فقط لا تحتوي على فقرات
  if (type === "passage") {
    q.count = 0;
    q.items = [];
    return q;
  }

  const oldItems = Array.isArray(old.items)
    ? old.items
    : [];

  if (oldItems.length) {
    q.items = oldItems.map((item) => {
      if (typeof item === "string") {
        return {
          id: createId(),
          text: item,
          options:
            type === "mcq"
              ? Array.from(
                  { length: 4 },
                  (_, i) => old.options?.[i] ?? "",
                )
              : [],
        };
      }

      return {
        id: item.id || createId(),
        text: item.text ?? "",
        options:
          type === "mcq"
            ? Array.from(
                { length: 4 },
                (_, i) => item.options?.[i] ?? "",
              )
            : [],
      };
    });
  } else {
    q.items = [
      {
        id: createId(),
        text: old.text || "",
        options:
          type === "mcq"
            ? Array.from(
                { length: 4 },
                (_, i) => old.options?.[i] ?? "",
              )
            : [],
      },
    ];
  }

  if (!q.items.length) {
    q.items = [makeItem(type)];
  }

  q.count = q.items.length;

  return q;
}

/* =========================================
   5. QUESTIONS MANAGEMENT
========================================= */

async function addQuestion(type) {
  if (isQuestionTypeAlreadyUsed(type)) {
    const typeName = questionTypes[type] || "هذا النوع";

    await Dialog.alert(
      `لا يمكن إضافة سؤال جديد من نوع "${typeName}".\n` +
      `هذا النوع موجود بالفعل ضمن أسئلة الامتحان.\n` +
      `يمكنك تعديل السؤال الموجود أو حذفه أولاً لإضافة سؤال جديد من هذا النوع.`,
      "تنبيه!"
    );

    return;
  }

  const title = questionDefaults[type] || "سؤال جديد";

  // الأسئلة العادية وصندوق الكلمات تبدأ بثلاث فقرات
  const count = isContentType(type) ? 1 : 3;

  const q = makeQuestion(type, title.trim(), count);

  state.questions.push(q);

  renderEditor();
  renderPaper();
  renderWizardSummary();
  save();
}

function updateQ(id, key, value) {
  const q = getQuestion(id);

  if (!q) return;

  if (key === "count") {
    const count = Number(value);

    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 20
    ) {
      return;
    }

    const oldItems = q.items || [];

    q.items = Array.from(
      { length: count },
      (_, i) => oldItems[i] || makeItem(q.type),
    );

    q.count = count;

    renderEditor();
  } else if (key === "mark") {
    q.mark = value === ""
      ? ""
      : Math.max(0, Number(value) || 0);
  } else {
    q[key] = value;
  }

  renderPaper();
  renderWizardSummary();
  updateScore();
  save();
}

function updateItem(id, index, key, value) {
  const q = getQuestion(id);

  if (!q || !q.items[index]) return;

  q.items[index][key] = value;

  renderPaper();
  save();
}

function updateOption(id, itemIndex, optionIndex, value) {
  const q = getQuestion(id);

  if (!q || !q.items[itemIndex]) return;

  if (!Array.isArray(q.items[itemIndex].options)) {
    q.items[itemIndex].options = ["", "", "", ""];
  }

  q.items[itemIndex].options[optionIndex] = value;

  renderPaper();
  save();
}

function moveQ(id, direction) {
  const index = state.questions.findIndex((q) => q.id === id);

  if (index < 0) return;

  const target = index + direction;

  if (target < 0 || target >= state.questions.length) return;

  [
    state.questions[index],
    state.questions[target],
  ] = [
    state.questions[target],
    state.questions[index],
  ];

  renderEditor();
  renderPaper();
  save();
}

async function deleteQ(id) {
  const q = getQuestion(id);
  const typeName = questionTypes[q.type] || "هذا النوع";
  if (!await Dialog.confirm(
    `هل تريد حذف السؤال "${typeName}" وجميع فقراته؟`,
    "تأكيد الحذف",
    { variant: "danger", okText: "حذف" }
  )) {
    return;
  }

  ExamHistory.auto("قبل حذف سؤال");

  state.questions = state.questions.filter((q) => q.id !== id);

  renderEditor();
  renderPaper();
  renderWizardSummary();
  save();
}

/* =========================================
   6. QUESTION COMPLETION
========================================= */

function validateQuestion(q) {
  if (!q.title || !q.title.trim()) {
    return "يرجى كتابة عنوان السؤال الرئيسي.";
  }

  // قطعة الفهم
  if (q.type === "passage") {
    if (!q.passage || !q.passage.trim()) {
      return "يرجى كتابة نص قطعة الفهم قبل إنهاء السؤال.";
    }

    return "";
  }

  // صندوق الكلمات
  if (q.type === "wordbank") {
    const words = splitWords(q.words);

    if (!words.length) {
      return "يرجى إضافة كلمات إلى صندوق الكلمات.";
    }

    if (!q.items || !q.items.length) {
      return "يرجى إضافة فقرة واحدة على الأقل.";
    }

    for (let i = 0; i < q.items.length; i++) {
      const item = q.items[i];

      if (!item.text || !item.text.trim()) {
        return `يرجى كتابة نص الفقرة رقم ${i + 1}.`;
      }

      if (!/_{2,}/.test(item.text)) {
        return `يرجى وضع فراغ في الفقرة رقم ${i + 1} باستخدام زر وضع الفراغ.`;
      }
    }

    return "";
  }

  // التأكد من وجود الفقرات
  if (!q.items || !q.items.length) {
    return "يجب أن يحتوي السؤال الرئيسي على فقرة واحدة على الأقل.";
  }

  for (let i = 0; i < q.items.length; i++) {
    const item = q.items[i];

    if (!item.text || !item.text.trim()) {
      return `يرجى كتابة نص الفقرة رقم ${i + 1}.`;
    }

    if (q.type === "mcq") {
      const options = item.options || [];

      for (let j = 0; j < 4; j++) {
        if (!options[j] || !String(options[j]).trim()) {
          return `يرجى كتابة الخيار ${optionLetters[j]} في الفقرة رقم ${i + 1}.`;
        }
      }
    }
  }

  return "";
}

async function finishQuestion(id) {
  const q = getQuestion(id);

  if (!q) return;

  const error = validateQuestion(q);

  if (error) {
    await Dialog.alert(error);
    return;
  }

  q.completed = true;

  renderEditor();
  renderPaper();
  renderWizardSummary();
  save();
}

function editQuestion(id) {
  const q = getQuestion(id);

  if (!q) return;

  q.completed = false;

  renderEditor();
  renderPaper();
  save();

  requestAnimationFrame(() => {
    const card = document.querySelector(
      `.question-card[data-id="${id}"]`,
    );

    card?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
}

/* =========================================
   7. QUESTION EDITOR
========================================= */

const MATH_BUTTON =
  '<button type="button" class="math-open-btn" data-math-open>∑ صيغة رياضية</button>';

// معاينة صغيرة تحت أي حقل يحتوي صيغة
function updateMathHint(field) {
  let hint = field.nextElementSibling;
  if (!hint?.classList.contains("field-math-preview")) hint = null;

  if (!/\$[^$\n]+\$/.test(field.value)) {
    hint?.remove();
    return;
  }

  if (!hint) {
    hint = document.createElement("div");
    hint.className = "field-math-preview";
    field.after(hint);
  }
  hint.innerHTML = MathTools.rich(field.value);
}

function editorQuestion(q, index) {
  const typeName = questionTypes[q.type] || "سؤال";

  const contentType = isContentType(q.type);

  // السؤال المكتمل يظهر مطوياً
  if (q.completed) {
    const details = [];

    if (contentType) {
      details.push("قطعة فهم واستيعاب");
    } else {
      details.push(`${num(q.items.length)} فقرات`);
    }

    if (q.mark !== "" && Number(q.mark) > 0) {
      details.push(`${num(q.mark)} درجات`);
    }

    return `
      <div class="question-card question-card-completed"
           data-id="${q.id}">

        <div class="completed-question-header">

          <div class="completed-question-heading">

            <strong class="completed-question-number">
              ${num(index + 1)}. ${escapeHTML(typeName)}
            </strong>

            <span class="question-completed-label">
              ✓ مكتمل
            </span>

          </div>

          <div class="completed-question-tools">

            <button
              type="button"
              class="icon-btn"
              data-move="-1"
              data-id="${q.id}"
              title="تحريك للأعلى">
              ↑
            </button>

            <button
              type="button"
              class="icon-btn"
              data-move="1"
              data-id="${q.id}"
              title="تحريك للأسفل">
              ↓
            </button>

            <button
              type="button"
              class="icon-btn"
              data-delete="${q.id}"
              title="حذف السؤال">
              حذف ✕
            </button>

          </div>

        </div>

        <div class="completed-question-body">

          <div class="completed-question-meta">

            <span class="completed-question-type">
              ${escapeHTML(typeName)}
            </span>

            ${details.map(detail => `
              <span class="completed-question-detail">
                ${escapeHTML(detail)}
              </span>
            `).join("")}

          </div>

          <div class="completed-question-title">
            ${MathTools.rich(q.title)}
          </div>

          <div class="completed-question-actions">

            <button
              type="button"
              class="btn btn-soft question-edit-btn"
              data-edit-question="${q.id}">
              ✎ تعديل السؤال
            </button>

          </div>

        </div>

      </div>
    `;
  }

  let html = `
    <div class="question-card" data-id="${q.id}">

      <div class="q-head">

        <strong>
          ${num(index + 1)}. ${escapeHTML(typeName)}
        </strong>

        <div class="q-tools">

          <button
            type="button"
            class="icon-btn"
            data-move="-1"
            data-id="${q.id}">
            ↑
          </button>

          <button
            type="button"
            class="icon-btn"
            data-move="1"
            data-id="${q.id}">
            ↓
          </button>

          <button
            type="button"
            class="icon-btn"
            data-delete="${q.id}">
            حذف ✕
          </button>

        </div>

      </div>

      <div class="q-body">

        <div class="field">

          <label>عنوان السؤال الرئيسي / التعليمات</label>

          <input
            class="q-input"
            data-q="${q.id}"
            data-key="title"
            value="${escapeHTML(q.title)}"
          >

        </div>
  `;

  // عدد الفقرات والدرجة وطريقة عرض الخيارات
  if (!contentType) {
    if (q.type === "mcq") {
      html += `
        <div class="field-grid mcq-settings-grid">

          <div class="field">
            <label>عدد الفقرات التابعة للسؤال</label>

            <input
              type="number"
              min="1"
              max="20"
              class="q-input"
              data-q="${q.id}"
              data-key="count"
              value="${q.items.length}"
            >
          </div>

          <div class="field">
            <label>طريقة عرض الخيارات</label>

            <select
              class="q-input"
              data-q="${q.id}"
              data-key="optionLayout"
            >
              <option
                value="4"
                ${q.optionLayout === "4" ? "selected" : ""}
              >
                4 خيارات في سطر واحد
              </option>

              <option
                value="2"
                ${q.optionLayout !== "4" ? "selected" : ""}
              >
                خياران في كل سطر
              </option>
            </select>
          </div>

          <div class="field">
            <label>درجة السؤال الرئيسي (اختياري)</label>

            <input
              type="number"
              min="0"
              class="q-input"
              data-q="${q.id}"
              data-key="mark"
              value="${escapeHTML(q.mark ?? "")}"
              placeholder="مثلاً 5"
            >
          </div>

        </div>
      `;
    } else {
      html += `
        <div class="field-grid">

          <div class="field">
            <label>عدد الفقرات التابعة للسؤال</label>

            <input
              type="number"
              min="1"
              max="20"
              class="q-input"
              data-q="${q.id}"
              data-key="count"
              value="${q.items.length}"
            >
          </div>

          <div class="field">
            <label>درجة السؤال الرئيسي (اختياري)</label>

            <input
              type="number"
              min="0"
              class="q-input"
              data-q="${q.id}"
              data-key="mark"
              value="${escapeHTML(q.mark ?? "")}"
              placeholder="مثلاً 5"
            >
          </div>

        </div>
      `;
    }
  } else {
    html += `
      <div class="field">

        <label>درجة السؤال الرئيسي (اختياري)</label>

        <input
          type="number"
          min="0"
          class="q-input"
          data-q="${q.id}"
          data-key="mark"
          value="${escapeHTML(q.mark ?? "")}"
          placeholder="مثلاً 5"
        >

      </div>
    `;
  }

  // قطعة الفهم
  if (q.type === "passage") {
    html += `
      <div class="field">

        <div class="label-row"><label>نص القطعة</label>${MATH_BUTTON}</div>

        <textarea
          class="q-input"
          data-q="${q.id}"
          data-key="passage"
        >${escapeHTML(q.passage)}</textarea>

      </div>
    `;
  }

  // صندوق الكلمات
  if (q.type === "wordbank") {
    html += `
      <div class="field">

        <div class="label-row"><label>كلمات الصندوق (افصل بين الكلمات بفاصلة)</label>${MATH_BUTTON}</div>

        <textarea
          class="q-input"
          data-q="${q.id}"
          data-key="words"
          placeholder="الشمس، القمر، الأرض، الماء، النبات..."
        >${escapeHTML(q.words)}</textarea>

        <p class="hint">
          أضف الكلمات التي سيختار منها الطالب، ويمكن أن يكون عددها أكبر من عدد الفقرات.
        </p>

      </div>
    `;
  }

  // الفقرات التابعة
  
if (!contentType) {
  html += `
    <div class="group-items-title">
      ${q.type === "match" ? "عبارات التوصيل" : "فقرات السؤال الرئيسي"}
    </div>
  `;

  q.items.forEach((item, itemIndex) => {
    html += `
      <div class="sub-question-card">

        <div class="sub-question-heading">
          <span>${q.type === "match" ? `الصف ${num(itemIndex + 1)}` : `الفقرة ${num(itemIndex + 1)}`}</span>
          ${MATH_BUTTON}
        </div>

        ${
          q.type === "match"
            ? `
              <div class="field-grid">

                <div class="field">
                  <label>العمود الأول - العبارة المطلوب توصيلها</label>

                  <textarea
                    class="q-input"
                    data-q="${q.id}"
                    data-item="${itemIndex}"
                    data-key="text"
                    placeholder="اكتب العبارة الأولى"
                  >${escapeHTML(item.text || "")}</textarea>
                </div>

                <div class="field">
                  <label>العمود الثاني - العبارة المقابلة</label>

                  <textarea
                    class="q-input"
                    data-q="${q.id}"
                    data-item="${itemIndex}"
                    data-key="matchText"
                    placeholder="اكتب العبارة المقابلة"
                  >${escapeHTML(item.matchText || "")}</textarea>
                </div>

              </div>
            `
            : `
              <div class="field">

                <label>
                  ${
                    q.type === "tf"
                      ? "العبارة"
                      : q.type === "complete" || q.type === "wordbank"
                        ? "العبارة التي تحتوي على الفراغ"
                        : q.type === "essay" || q.type === "bonus"
                          ? "نص السؤال / المطلوب"
                          : "نص السؤال"
                  }
                </label>

                <textarea
                  class="q-input"
                  data-q="${q.id}"
                  data-item="${itemIndex}"
                  data-key="text"
                >${escapeHTML(item.text || "")}</textarea>

                ${
                  q.type === "complete" || q.type === "wordbank"
                    ? `
                      <button
                        type="button"
                        class="btn btn-soft insert-blank-btn"
                        data-insert-blank
                        data-q="${q.id}"
                        data-item="${itemIndex}"
                      >
                        ＋ وضع الفراغ
                      </button>
                    `
                    : ""
                }

              </div>
            `
        }
    `;

    // خيارات الاختيار من متعدد
    if (q.type === "mcq") {
      html += `<div class="option-grid">`;

      item.options = Array.from(
        { length: 4 },
        (_, i) => item.options?.[i] ?? "",
      );

      item.options.forEach((option, optionIndex) => {
        html += `
          <div class="field">

            <label>
              الخيار ${optionLetters[optionIndex]}
            </label>

            <input
              class="q-input"
              data-q="${q.id}"
              data-item="${itemIndex}"
              data-opt="${optionIndex}"
              value="${escapeHTML(option)}"
              placeholder="اكتب الخيار ${optionLetters[optionIndex]}"
            >

          </div>
        `;
      });

      html += `</div>`;
    }

    html += `</div>`;
  });

  // إعدادات الإجابة للأسئلة المقالية
  if (q.type === "essay" || q.type === "bonus") {
    html += `
      <div class="field-grid">

        <div class="field">
          <label>عدد أسطر الإجابة</label>

          <input
            type="number"
            min="1"
            max="30"
            class="q-input"
            data-q="${q.id}"
            data-key="lines"
            value="${q.lines || 3}"
          >
        </div>

        <div class="field">
          <label>نوع مساحة الإجابة</label>

          <select
            class="q-input"
            data-q="${q.id}"
            data-key="answerType"
          >
            <option value="dotted" ${q.answerType === "dotted" ? "selected" : ""}>
              أسطر منقطة
            </option>

            <option value="blank" ${q.answerType === "blank" ? "selected" : ""}>
              مساحة بيضاء للحل
            </option>

            <option value="four" ${q.answerType === "four" ? "selected" : ""}>
              أسطر إنجليزية رباعية
            </option>
          </select>
        </div>

      </div>
    `;
  }
}

    html += `
    <div class="question-actions">

      <button
        type="button"
        class="btn btn-primary"
        data-finish-question="${q.id}"
      >
        ✓ حفظ السؤال
      </button>

    </div>
  `;

  return html;
}

function renderEditor() {
  const editor = $("#questionsEditor");

  if (!editor) return;

  editor.innerHTML =
    state.questions.map((q, i) => editorQuestion(q, i)).join("") ||
    '<p class="hint">لم تتم إضافة أسئلة بعد. اختر نوع السؤال من الأزرار أعلاه.</p>';

  $$("[data-add]").forEach((button) => {
    const type = button.dataset.add;
    const used = isQuestionTypeAlreadyUsed(type);

    button.disabled = false;

    button.classList.toggle("question-type-used", used);

    button.title = used
      ? "هذا النوع موجود بالفعل - اضغط لمعرفة التفاصيل"
      : "";
  });

  $$("#questionsEditor .q-input").forEach(updateMathHint);

  updateScore();
}

/* =========================================
   8. SCORE CALCULATION
========================================= */

function updateScore() {
  const sum = state.questions.reduce(
    (total, q) => total + (Number(q.mark) || 0),
    0,
  );

  const total = Number(getVal("totalMark")) || 0;
  const el = $("#scoreStatus");

  if (!el) return;

  el.textContent = `
    مجموع درجات الأسئلة: ${num(sum)} من ${num(total)} — ${
      sum === total
        ? "الدرجات متطابقة"
        : sum < total
          ? `المتبقي ${num(total - sum)}`
          : `زيادة ${num(sum - total)}`
    }
  `;

  el.classList.toggle("over", sum > total);
}

/* =========================================
   9. PAPER QUESTION RENDERING
========================================= */

function paperQuestion(q, index) {
  const number = isAr()
  ? (ordinalAr[index] || paperNum(index + 1))
  : (ordinalEn[index] || String(index + 1));

  const title = paperText(q.title || labels().q);

  const mark = Number(q.mark) > 0
    ? `
      <span class="group-mark">
        (${paperNum(q.mark)} ${isAr() ? "درجات" : "Marks"})
      </span>
    `
    : "";

  let body = "";

  // اختيار من متعدد
  if (q.type === "mcq") {
    body = q.items.map((item, itemIndex) => `
      <div class="paper-sub-question">

        <div class="paper-qline">

          <span class="q-number">
            ${paperNum(itemIndex + 1)}.
          </span>

          <span>
            ${paperText(item.text)}
          </span>

        </div>

        <div class="paper-options paper-options-${q.optionLayout === "4" ? "four" : "two"}">

          ${(item.options || []).map((option, optionIndex) => `
            <div class="paper-option">

              <span class="paper-option-letter">
                (${isAr() ? optionLetters[optionIndex] : "abcd"[optionIndex]})
              </span>

              <span>
                ${paperText(option)}
              </span>

            </div>
          `).join("")}

        </div>

      </div>
    `).join("");
  }

  // صح أو خطأ
  if (q.type === "tf") {
    body = q.items.map((item, itemIndex) => `
      <div class="paper-qline">

        <span class="q-number">
          ${paperNum(itemIndex + 1)}.
        </span>

        <span class="tf-space">(　　)</span>

        <span>
          ${paperText(item.text)}
        </span>

      </div>
    `).join("");
  }

  // أكمل الفراغ
  if (q.type === "complete") {
    body = q.items.map((item, itemIndex) => `
      <div class="paper-qline">

        <span class="q-number">
          ${paperNum(itemIndex + 1)}.
        </span>

        <span>
          ${paperText(item.text, true)}
        </span>

      </div>
    `).join("");
  }

  // مقالي / حل / إضافي
  if (q.type === "essay" || q.type === "bonus") {
    body = q.items.map((item, itemIndex) => `
      <div class="paper-question">

        <div class="paper-qline">

          <span class="q-number">
            ${paperNum(itemIndex + 1)}.
          </span>

          <span>
            ${paperText(item.text)}
          </span>

        </div>

        ${
          q.answerType === "blank"
            ? '<div class="blank-answer"></div>'
            : q.answerType === "four"
              ? `
                <div
                  class="four-line"
                  style="height:${Math.min(30, Math.max(1, Number(q.lines) || 3) * 28)}px"
                ></div>
              `
              : `
                <div class="answer-lines">
                  ${Array.from(
                    {
                      length: Math.min(
                        30,
                        Math.max(1, Number(q.lines) || 3),
                      ),
                    },
                    () => '<div class="answer-line"></div>',
                  ).join("")}
                </div>
              `
        }

      </div>
    `).join("");
  }

  // قطعة الفهم
  if (q.type === "passage") {
    body = `
      <div class="passage">${paperText(q.passage)}</div>
    `;
  }

  // سؤال التوصيل
if (q.type === "match") {
  body = `
    <table class="paper-match-table">
      <thead>
        <tr>
          <th>${isAr() ? "العمود الأول" : "Column A"}</th>
          <th>${isAr() ? "العمود الثاني" : "Column B"}</th>
        </tr>
      </thead>

      <tbody>
        ${(q.items || []).map((item, itemIndex) => `
          <tr>
            <td>
              <span class="match-number">
                ${paperNum(itemIndex + 1)}.
              </span>

              ${paperText(item.text)}
            </td>

            <td>
              <span class="match-answer">(　　　)</span>

              ${paperText(item.matchText)}
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

  // صندوق الكلمات مع الفقرات
  if (q.type === "wordbank") {
    const words = splitWords(q.words);

    body = `
      <div class="word-bank">

        ${words
          .map((word) => `<span>${paperText(word)}</span>`)
          .join("")}

      </div>

      <div class="wordbank-questions">

        ${(q.items || [])
          .map((item, itemIndex) => `
            <div class="paper-qline">

              <span class="q-number">
                ${paperNum(itemIndex + 1)}.
              </span>

              <span>
                ${paperText(item.text, true)}
              </span>

            </div>
          `)
          .join("")}

      </div>
    `;
  }

  return `
    <section class="paper-section ${q.type === "bonus" ? "bonus" : ""}">

      <div class="paper-group-heading">

        <span class="paper-group-number">
          ${isAr() ? "السؤال" : "Question"} ${number} ${isAr() ? "/" : ":"}
        </span>

        <span class="paper-group-title">
          ${title}
        </span>

        ${mark}

      </div>

      <div class="paper-group-body">

        ${body}

      </div>

    </section>
  `;
}

/* =========================================
   10. RENDER PAPER
========================================= */

function renderPaper() {
  const paper = $("#paper");

  if (!paper) return;

  const ar = isAr();
  const dir = ar ? "rtl" : "ltr";
  const l = labels();

  const official = state.mode === "official";

  // تثبيت ارتفاع المعاينة أثناء إعادة الرسم حتى لا تقفز الصفحة وتضيع الضغطة
  const wrap = paper.parentElement;
  const scrollTop = wrap.scrollTop;
  if (wrap.offsetHeight) wrap.style.height = `${wrap.offsetHeight}px`;

  paper.dir = dir;
  paper.lang = state.lang;
  paper.style.textAlign = ar ? "right" : "left";

  let header = "";

  if (official) {
    header = `
      <div class="exam-header">

        <div class="exam-header-layout">

          <div class="exam-score-area">

            <div class="exam-score-box">

              <div class="exam-score-empty"></div>

              <div class="exam-score-value">
                ${paperNum(getVal("totalMark") || 0)}
              </div>

            </div>

            <div class="exam-score-label">
              ${ar ? "درجة الطالب" : "Student Mark"}
            </div>

          </div>

          <div class="exam-center">

            <div class="exam-main-title">
              ${ar
                ? `امتحان ${escapeHTML(getVal("examType") || l.exam)} للفصل الدراسي ${escapeHTML(getVal("semester"))}`
                : `${escapeHTML(tr(getVal("examType")) || l.exam)} Exam - ${escapeHTML(tr(getVal("semester")))} Semester`}
            </div>

            <div class="exam-subject-title">
              ${ar ? "في مبحث" : "Subject:"}
              ${escapeHTML(tr(getVal("subject")))}
            </div>

            <div class="exam-year-title">
              ${ar ? "للعام الدراسي" : "Academic Year"}
              ${escapeHTML(tr(getVal("year") || "2026 / 2027"))}
              ${ar ? "م" : ""}
            </div>

          </div>

          <div class="exam-school-area">

            <img
              class="exam-fixed-logo"
              src="logo.webp"
              alt="${ar ? "شعار وزارة التربية والتعليم" : "Ministry of Education logo"}"
            >

            <div class="exam-school-info">

              <div>
                ${escapeHTML(tr(getVal("directorate")))}
              </div>

              <div>
                ${escapeHTML(tr(getVal("school")))}
              </div>

            </div>

          </div>

        </div>

        <div class="exam-student-info">

          <div class="student-field student-name-field">

            <span>${l.student}:</span>

            <span class="student-blank student-name-blank"></span>

          </div>

          <div class="student-field student-grade-field">

            <span>${l.grade}:</span>

            <span class="student-blank student-grade-blank"></span>

          </div>

          <div class="student-field student-section-field">

            <span>${l.section}:</span>

            <span class="student-section-value">(　　)</span>

          </div>

        </div>

      </div>
    `;
  }

  paper.innerHTML = `
    ${header}

    <div class="paper-content">

      ${state.questions
        .map((q, i) => paperQuestion(q, i))
        .join("")}

    </div>

    <div class="paper-footer">
      ${
        ar
          ? "انتهت الأسئلة — مع تمنياتنا لكم بالتوفيق"
          : "End of Questions — Best of Luck"
      }
    </div>
  `;

  // الصفحة المخفية (تبويب التعديل في الهاتف) لا يمكن قياسها، فتُقسم عند ظهورها
  if (paper.offsetParent) {
    paper.style.zoom = 1;
    paginatePaper();
    fitPaper();
  }

  wrap.scrollTop = scrollTop;
  wrap.style.height = "";
}

// تصغير العرض على الشاشات الضيقة دون تغيير مقاس الصفحة المستخرجة
function fitPaper() {
  const paper = $("#paper");
  const wrap = paper?.parentElement;
  if (!wrap?.clientWidth) return;

  paper.style.zoom = 1;
  const page = paper.querySelector(".paper-page");
  if (!page) return;

  const scale = (wrap.clientWidth - 40) / page.offsetWidth;
  if (scale < 1) paper.style.zoom = scale;
}


/* =========================================
   A4 PAGE PAGINATION
========================================= */


function paginatePaper() {
  const paper = $("#paper");
  if (!paper) return;

  const header = paper.querySelector(".exam-header");
  const content = paper.querySelector(".paper-content");
  const footer = paper.querySelector(".paper-footer");

  if (!content) return;

  const sections = [...content.children];

  paper.innerHTML = "";

  let currentPage = null;
  let currentSection = null;

  function createPage(isFirst = false) {
    const page = document.createElement("div");
    page.className = "paper-page";

    const pageContent = document.createElement("div");
    pageContent.className = "paper-page-content";

    if (isFirst && header) {
      pageContent.appendChild(header);
    }

    const questions = document.createElement("div");
    questions.className = "paper-page-questions";

    pageContent.appendChild(questions);

    page.appendChild(pageContent);
    paper.appendChild(page);

    return {
      page,
      pageContent,
      questions,
    };
  }

  function createSection(original, heading = null) {
    const section = document.createElement("section");

    section.className = original.className;

    if (heading) {
      section.appendChild(heading);
    }

    const body = document.createElement("div");
    body.className = "paper-group-body";

    section.appendChild(body);
    currentPage.questions.appendChild(section);

    return {
      section,
      body,
    };
  }

  function isOverflowing() {
    const questions = currentPage.questions;

    return (
      questions.scrollHeight >
      questions.clientHeight + 2
    );
  }

  function pageHasPreviousContent() {
    return currentPage.questions.children.length > 1;
  }

  function startContinuation(original) {
    currentPage = createPage(false);
    currentSection = createSection(original);
  }

  // الصفحة الأولى
  currentPage = createPage(true);

  sections.forEach((original) => {
    const heading = original.querySelector(
      ".paper-group-heading"
    );

    const originalBody = original.querySelector(
      ".paper-group-body"
    );

    if (!originalBody) return;

    const sectionInfo = createSection(
      original,
      heading
    );

    currentSection = sectionInfo;

    const units = [];

    // صندوق الكلمات: نحافظ على صندوق الكلمات مرة واحدة،
    // ونقسم الفقرات إلى عناصر مستقلة.
    if (original.classList.contains("wordbank-section") ||
        originalBody.querySelector(".wordbank-questions")) {

      const wordBank = originalBody.querySelector(".word-bank");
      const wordQuestions = originalBody.querySelector(
        ".wordbank-questions"
      );

      if (wordBank) {
        units.push({
          element: wordBank,
          wrapper: null,
        });
      }

      if (wordQuestions) {
        [...wordQuestions.children].forEach((item) => {
          units.push({
            element: item,
            wrapper: "wordbank-questions",
          });
        });
      }

      [...originalBody.children].forEach((element) => {
        if (
          element !== wordBank &&
          element !== wordQuestions
        ) {
          units.push({
            element,
            wrapper: null,
          });
        }
      });

    } else {
      [...originalBody.children].forEach((element) => {
        units.push({
          element,
          wrapper: null,
        });
      });
    }

    let firstUnit = true;

    units.forEach((unit) => {
      let targetBody = currentSection.body;

      // إنشاء غلاف خاص لفقرات صندوق الكلمات
      if (unit.wrapper) {
        let wrapper = targetBody.querySelector(
          `.${unit.wrapper}`
        );

        if (!wrapper) {
          wrapper = document.createElement("div");
          wrapper.className = unit.wrapper;
          targetBody.appendChild(wrapper);
        }

        targetBody = wrapper;
      }

      targetBody.appendChild(unit.element);

      if (isOverflowing()) {
        const moveWholeQuestion = firstUnit && pageHasPreviousContent();

        // لا ننقل شيئاً إذا كان الجزء الأول وحده في صفحة فارغة (أكبر من صفحة)
        if (moveWholeQuestion || !firstUnit) {
          if (moveWholeQuestion) {
            // ننقل العنوان مع أول جزء حتى لا يبقى العنوان وحيداً
            currentSection.section.remove();
            currentPage = createPage(false);
            currentSection = createSection(original, heading);
          } else {
            unit.element.remove();
            startContinuation(original);
          }

          let newTarget = currentSection.body;

          if (unit.wrapper) {
            const wrapper = document.createElement("div");
            wrapper.className = unit.wrapper;
            newTarget.appendChild(wrapper);
            newTarget = wrapper;
          }

          newTarget.appendChild(unit.element);
        }
      }

      firstUnit = false;
    });
  });

  // التذييل في الصفحة الأخيرة فقط
  if (footer && currentPage) {
    currentPage.page.appendChild(footer);
  }

}


/* =========================================
   11. WIZARD SYSTEM
========================================= */

function getWizardOrder() {
  return state.mode === "official"
    ? ["language", "header", "questions"] 
    : ["language", "questions"];
}

function getFirstWizardStep() {
  return "language";
}

function isStepCompleted(step) {
  return state.completedSteps.includes(step);
}

function showWizardStep(step) {
  const order = getWizardOrder();

  if (!order.includes(step)) {
    step = getFirstWizardStep();
  }

  state.wizardStep = step;

  $$(".wizard-step").forEach((el) => {
    el.classList.add("is-hidden");
  });

  const target = $("#" + step + "Step");

  if (target) {
    target.classList.remove("is-hidden");
  }

  renderWizardSummary();
  save();
}

function completeWizardStep(step) {
  if (!state.completedSteps.includes(step)) {
    state.completedSteps.push(step);
  }

  const order = getWizardOrder();
  const currentIndex = order.indexOf(step);
  const nextStep = order[currentIndex + 1];

  if (nextStep) {
    showWizardStep(nextStep);
  } else {
    state.wizardStep = "done";

    $$(".wizard-step").forEach((el) => {
      el.classList.add("is-hidden");
    });

    renderWizardSummary();
    save();
  }
}

/* =========================================
   12. WIZARD SUMMARY
========================================= */

function getHeaderSummary() {
  const school = getVal("school");
  const subject = getVal("subject");
  const shown = (id) => $("#" + id)?.selectedOptions[0]?.textContent || "";
  const examType = shown("examType");
  const semester = shown("semester");
  const year = getVal("year");

  return [
    school,
    subject ? `المادة: ${subject}` : "",
    examType,
    semester ? `الفصل: ${semester}` : "",
    year,
  ].filter(Boolean).join(" • ") || "لم تتم إضافة بيانات الترويسة بعد";
}

function getLanguageSummary() {
  const language = isAr()
    ? "العربية RTL"
    : "English LTR";

  const numbers = state.arabicNumbers
    ? "الأرقام العربية مفعّلة"
    : "الأرقام العربية غير مفعّلة";

  return `${language} • ${numbers}`;
}

function getQuestionsSummary() {
  const count = state.questions.length;

  const sum = state.questions.reduce(
    (total, q) => total + (Number(q.mark) || 0),
    0,
  );

  const subCount = state.questions.reduce(
    (total, q) => total + (q.items?.length || 0),
    0,
  );

  const completedCount = state.questions.filter(
    (q) => q.completed,
  ).length;

  return `${num(count)} سؤال رئيسي • ${num(subCount)} فقرة • ${num(completedCount)} مكتمل • مجموع الدرجات ${num(sum)}`;
}

function renderWizardSummary() {
  const container = $("#wizardSteps");

  if (!container) return;

  const order = getWizardOrder();

  let html = "";

  order.forEach((step) => {
    if (!isStepCompleted(step)) return;

    let description = "";

    if (step === "header") {
      description = getHeaderSummary();
    }

    if (step === "language") {
      description = getLanguageSummary();
    }

    if (step === "questions") {
      description = getQuestionsSummary();
    }

    html += `
      <div class="wizard-summary-card">

        <div class="wizard-summary-content">

          <div class="wizard-summary-title">
            ✓ ${wizardTitles[step]}
          </div>

          <div class="wizard-summary-description">
            ${escapeHTML(description)}
          </div>

        </div>

        <button
          type="button"
          class="wizard-edit-btn"
          data-edit-step="${step}"
        >
          ✎ تعديل
        </button>

      </div>
    `;
  });

  if (state.wizardStep === "done") {
    html += `
      <div class="wizard-summary-card">

        <div class="wizard-summary-content">

          <div class="wizard-summary-title">
            ✓ اكتمل إعداد الامتحان
          </div>

          <div class="wizard-summary-description">
            تم إعداد الورقة بنجاح. يمكنك مراجعة المعاينة وتعديل أي قسم عند الحاجة.
          </div>

        </div>

        <span style="font-size:22px">🎉</span>

      </div>
    `;
  }

  container.innerHTML = html;
}

/* =========================================
   13. SAVE AND LOAD
========================================= */

function save() {
  const data = {
    state,

    values: Object.fromEntries(
      fields.map((id) => [id, getVal(id)]),
    ),
  };

  try {
    localStorage.setItem(
      "smartExamBuilder",
      JSON.stringify(data),
    );

    const status = $("#saveStatus");

    if (status) {
      status.textContent = "✓ تم الحفظ تلقائياً";
    }
  } catch (error) {
    const status = $("#saveStatus");

    if (status) {
      status.textContent = "تعذر الحفظ (حجم الصور كبير)";
    }
  }
}

function load() {
  try {
    const saved = localStorage.getItem("smartExamBuilder");

    if (!saved) return;

    const data = JSON.parse(saved);

    if (!data) return;

    const savedState = data.state || {};

    Object.assign(state, savedState);
    delete state.logo;
    delete state.showLogo;

    if (!Array.isArray(state.questions)) {
      state.questions = [];
    }

    state.questions = state.questions
      .map(normalizeQuestion)
      .filter(Boolean);

    if (!Array.isArray(state.completedSteps)) {
      state.completedSteps = [];
    }

    Object.entries(data.values || {}).forEach(([key, value]) => {
      setVal(key, value);
    });

  } catch (error) {
    console.warn("تعذر استعادة البيانات", error);
  }
}

/* =========================================
   14. START EXAM
========================================= */

function start(mode) {
  const previousMode = state.wizardMode;

  state.mode = mode;

  if (previousMode !== mode) {
    state.completedSteps = [];
    state.wizardStep = getFirstWizardStep();
  }

  state.wizardMode = mode;

  $("#welcome")?.classList.add("hidden");
  $("#workspace")?.classList.add("active");

  const workspaceActions = $("#workspaceActions");
  if (workspaceActions) workspaceActions.hidden = false;

  const homeHistory = $("#homeHistory");
  if (homeHistory) homeHistory.hidden = true;

  renderEditor();
  renderPaper();

  const order = getWizardOrder();

  let currentStep = state.wizardStep;

  if (
    !order.includes(currentStep) &&
    currentStep !== "done"
  ) {
    currentStep = getFirstWizardStep();
  }

  if (currentStep === "done") {
    $$(".wizard-step").forEach((el) => {
      el.classList.add("is-hidden");
    });

    renderWizardSummary();
    save();
  } else {
    showWizardStep(currentStep);
  }

  save();
}

/* =========================================
   15. LANGUAGE (تؤثر على الورقة فقط)
========================================= */

function syncLanguageButtons() {
  [["#arabicBtn", "ar"], ["#englishBtn", "en"]].forEach(([selector, lang]) => {
    $(selector)?.classList.toggle("btn-primary", state.lang === lang);
    $(selector)?.classList.toggle("btn-soft", state.lang !== lang);
  });
}

// خيارات القوائم المنسدلة تتبع لغة الورقة، ومكان لوحة الإعدادات لا يتغير
function localizeDropdowns() {
  const show = (text) => (isAr() ? text : Translator.english(text));

  ["#examType", "#semester", "#directorates"].forEach((selector) => {
    $$(`${selector} option`).forEach((option) => {
      option.dataset.ar ||= option.textContent.trim();
      // قيمة القائمة تبقى عربية حتى لا تتأثر البيانات المحفوظة
      if (selector !== "#directorates") option.value = option.dataset.ar;
      option.textContent = show(option.dataset.ar);
      if (selector === "#directorates") option.value = option.textContent;
    });
  });

  const directorate = $("#directorate");
  directorate.value = isAr()
    ? Translator.arabic(directorate.value)
    : Translator.english(directorate.value);
}

function setLang(lang) {
  state.lang = lang;

  syncLanguageButtons();
  localizeDropdowns();
  renderPaper();
  renderWizardSummary();
  save();
}

/* =========================================
   16. WIZARD BUTTONS
========================================= */

$("#saveHeaderBtn")?.addEventListener("click", () => {
  renderPaper();
  completeWizardStep("header");
});

$("#saveLanguageBtn")?.addEventListener("click", () => {
  renderPaper();
  completeWizardStep("language");
});

$("#saveQuestionsBtn")?.addEventListener("click", async () => {
  const unfinished = state.questions.find(
    (q) => !q.completed,
  );

  if (unfinished) {
    await Dialog.alert("يرجى إنهاء جميع الأسئلة أولاً قبل إكمال هذه المرحلة.");
    editQuestion(unfinished.id);
    return;
  }

  renderPaper();
  completeWizardStep("questions");
});

$("#wizardSteps")?.addEventListener("click", (e) => {
  const button = e.target.closest("[data-edit-step]");

  if (!button) return;

  showWizardStep(button.dataset.editStep);
});

/* =========================================
   17. MODE SELECTION
========================================= */

$$(".mode-card[data-mode]").forEach((card) => {
  card.addEventListener("click", async () => {
    const mode = card.dataset.mode;
    const defaultName = mode === "official" ? "امتحان رسمي" : "ورقة عمل";
    const name = await Dialog.prompt("أدخل اسم الامتحان:", defaultName, "اسم الامتحان");
    if (!name) return;

    start(mode);
    setVal("subject", name);
    ExamHistory.saveAs(name);
    save();

    const tabbar = $("#tabbar");
    if (tabbar) tabbar.hidden = false;
  });
});

/* =========================================
   18. ADD QUESTIONS
========================================= */

$$("[data-add]").forEach((button) => {
  button.addEventListener("click", () => {
    addQuestion(button.dataset.add);
  });
});

/* =========================================
   19. QUESTION INPUT EVENTS
========================================= */

$("#questionsEditor")?.addEventListener("input", (e) => {
  const target = e.target;
  const id = target.dataset.q;

  if (!id) return;

  updateMathHint(target);

  // تعديل نص الفقرة
  if (
    target.dataset.item !== undefined &&
    target.dataset.key
  ) {
    updateItem(
      id,
      Number(target.dataset.item),
      target.dataset.key,
      target.value,
    );

    return;
  }

  // تعديل الخيارات
  if (
    target.dataset.item !== undefined &&
    target.dataset.opt !== undefined
  ) {
    updateOption(
      id,
      Number(target.dataset.item),
      Number(target.dataset.opt),
      target.value,
    );

    return;
  }

  // تعديل بيانات السؤال الرئيسي
  if (target.dataset.key) {
    if (target.dataset.key === "count") return;

    updateQ(id, target.dataset.key, target.value);
  }
});

/* =========================================
   20. QUESTION CHANGE EVENTS
========================================= */

$("#questionsEditor")?.addEventListener("change", (e) => {
  const target = e.target;

  // تغيير عدد الفقرات
  if (target.dataset.key === "count") {
    updateQ(
      target.dataset.q,
      "count",
      target.value,
    );

    return;
  }

  // حقول select وغيرها
  if (
    target.dataset.q &&
    target.dataset.key
  ) {
    if (target.dataset.item !== undefined) {
      updateItem(
        target.dataset.q,
        Number(target.dataset.item),
        target.dataset.key,
        target.value,
      );
    } else {
      updateQ(
        target.dataset.q,
        target.dataset.key,
        target.value,
      );
    }
  }
});

/* =========================================
   21. QUESTION BUTTONS
========================================= */

function insertBlank(button) {
  const qId = button.dataset.q;
  const itemIndex = Number(button.dataset.item);

  const textarea = button
    .closest(".sub-question-card")
    ?.querySelector(
      `textarea[data-q="${qId}"][data-item="${itemIndex}"][data-key="text"]`
    );

  if (!textarea) return;

  const blank = "________";

  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? start;

  textarea.setRangeText(
    blank,
    start,
    end,
    "end"
  );

  textarea.dispatchEvent(
    new Event("input", {
      bubbles: true,
    })
  );

  textarea.focus();
}

$("#questionsEditor")?.addEventListener("click", (e) => {
  const button = e.target.closest("button");

  if (!button) return;

  // فتح محرر الصيغ: الهدف هو آخر حقل نشط داخل نفس الفقرة، وإلا الحقل الأول
  if (button.hasAttribute("data-math-open")) {
    const box = button.closest(".sub-question-card") || button.closest(".field");
    const target = box.contains(focusedField)
      ? focusedField
      : box.querySelector("textarea, input");
    // إن لم يكن المؤشر داخل الحقل تُضاف الصيغة في نهاية النص
    if (target !== focusedField) {
      target.setSelectionRange(target.value.length, target.value.length);
    }
    MathTools.open(target, { arabicNumbers: isAr() && state.arabicNumbers,});
    return;
  }

  // إدراج فراغ في سؤال أكمل الفراغ أو صندوق الكلمات
  if (button.hasAttribute("data-insert-blank")) {
    insertBlank(button);
    return;
  }

  // إنهاء السؤال
  if (button.dataset.finishQuestion) {
    finishQuestion(button.dataset.finishQuestion);
    return;
  }

  // تعديل سؤال مكتمل
  if (button.dataset.editQuestion) {
    editQuestion(button.dataset.editQuestion);
    return;
  }

  // حذف السؤال
  if (button.dataset.delete) {
    deleteQ(button.dataset.delete);
    return;
  }

  // تحريك السؤال
  if (button.dataset.move) {
    moveQ(
      button.dataset.id,
      Number(button.dataset.move),
    );
  }
});

/* =========================================
   22. GENERAL EXAM FIELDS
========================================= */

fields.forEach((id) => {
  const el = $("#" + id);

  if (!el) return;

  const refresh = () => {
    renderPaper();
    updateScore();
    renderWizardSummary();
    save();
  };

  el.addEventListener("input", refresh);
  el.addEventListener("change", refresh);
});

/* =========================================
   23. LANGUAGE BUTTONS
========================================= */

if ($("#arabicBtn")) {
  $("#arabicBtn").onclick = () => setLang("ar");
}

if ($("#englishBtn")) {
  $("#englishBtn").onclick = () => setLang("en");
}

/* =========================================
   24. arabic NUMBERS
========================================= */

if ($("#arToggle")) {
  $("#arToggle").onchange = (e) => {
    state.arabicNumbers = e.target.checked;

    renderPaper();
    renderWizardSummary();

    save();
  };
}

/* =========================================
   26. PRINT
========================================= */

// يضمن ظهور المعاينة واكتمال الترجمة قبل الطباعة أو التصدير
async function preparePaper() {
  $("#welcome")?.classList.add("hidden");
  $("#workspace")?.classList.add("active", "show-preview");

  const workspaceActions = $("#workspaceActions");
  if (workspaceActions) workspaceActions.hidden = false;

  const homeHistory = $("#homeHistory");
  if (homeHistory) homeHistory.hidden = true;

  $("#workspace")?.classList.add("active", "show-preview");

  if (!isAr()) {
    renderPaper();
  }

  await document.fonts.ready;
  renderPaper();
  await Promise.all(
    $$("#paper img").map((img) => img.decode().catch(() => {})),
  );

  if (!isAr() && Translator.isUntranslated($("#paper").innerText)) {
    return await Dialog.confirm("بعض نصوص الورقة لم تُترجم إلى الإنجليزية. هل تريد المتابعة؟");
  }
  return true;
}

// if ($("#printBtn")) {
//   $("#printBtn").onclick = async () => {
//     if (await preparePaper()) window.print();
//   };
// }

async function runPrint() {
  if (await preparePaper()) window.print();
}

if ($("#printBtn")) {
  $("#printBtn").onclick = runPrint;
}

/* =========================================
   27. EXPORT PNG - MULTI PAGE
========================================= */


async function runExportPng() {
  if (!(await preparePaper())) return;

  const pages = $$("#paper .paper-page");
  if (!pages.length) {
    await Dialog.alert("لا توجد صفحات لتصديرها.");
    return;
  }

  if (typeof JSZip === "undefined") {
    await Dialog.alert("تعذر تحميل مكتبة ضغط الصور.");
    return;
  }

  const zip = new JSZip();
  $("#paper").style.zoom = 1;

  try {
    for (let i = 0; i < pages.length; i++) {
      const targetWidth = 1923;
      const targetHeight = 2720;
      const rect = pages[i].getBoundingClientRect();
      const scale = targetWidth / rect.width;

      const canvas = await html2canvas(pages[i], {
        scale,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        width: rect.width,
        height: rect.height,
        windowWidth: Math.max(document.documentElement.clientWidth, rect.width),
      });

      let finalCanvas = canvas;
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        finalCanvas = document.createElement("canvas");
        finalCanvas.width = targetWidth;
        finalCanvas.height = targetHeight;
        const ctx = finalCanvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(canvas, 0, 0, targetWidth, targetHeight);
      }

      const imageData = finalCanvas.toDataURL("image/png").split(",")[1];
      zip.file(`page-${i + 1}.png`, imageData, { base64: true });
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "exam-pages.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (error) {
    console.error(error);
    await Dialog.alert("حدث خطأ أثناء تصدير صفحات الامتحان.");
  } finally {
    fitPaper();
  }
}

if ($("#pngBtn")) {
  $("#pngBtn").onclick = runExportPng;
}

// if ($("#pngBtn")) {
//   $("#pngBtn").onclick = async () => {
//     if (!(await preparePaper())) return;

//     const pages = $$("#paper .paper-page");

//     if (!pages.length) {
//       await Dialog.alert("لا توجد صفحات لتصديرها.");
//       return;
//     }

//     if (typeof JSZip === "undefined") {
//       await Dialog.alert("تعذر تحميل مكتبة ضغط الصور.");
//       return;
//     }

//     const zip = new JSZip();

//     $("#paper").style.zoom = 1; // التصدير بالمقاس الكامل

//     try {
//       for (let i = 0; i < pages.length; i++) {

//         const targetWidth = 1923;
//         const targetHeight = 2720;

//         const rect = pages[i].getBoundingClientRect();

//         const scale = targetWidth / rect.width;

//         const canvas = await html2canvas(pages[i], {
//           scale,
//           backgroundColor: "#ffffff",
//           useCORS: true,
//           logging: false,
//           width: rect.width,
//           height: rect.height,
//           windowWidth: Math.max(
//             document.documentElement.clientWidth,
//             rect.width
//           ),
//         });

//         // ضبط الأبعاد النهائية للصورة
//         let finalCanvas = canvas;

//         if (
//           canvas.width !== targetWidth ||
//           canvas.height !== targetHeight
//         ) {
//           finalCanvas = document.createElement("canvas");

//           finalCanvas.width = targetWidth;
//           finalCanvas.height = targetHeight;

//           const ctx = finalCanvas.getContext("2d");

//           ctx.fillStyle = "#ffffff";
//           ctx.fillRect(0, 0, targetWidth, targetHeight);

//           ctx.drawImage(
//             canvas,
//             0,
//             0,
//             targetWidth,
//             targetHeight
//           );
//         }

//         const imageData = finalCanvas
//           .toDataURL("image/png")
//           .split(",")[1];

//         zip.file(
//           `page-${i + 1}.png`,
//           imageData,
//           { base64: true }
//         );
//       }

//       const blob = await zip.generateAsync({
//         type: "blob",
//       });

//       const url = URL.createObjectURL(blob);

//       const link = document.createElement("a");

//       link.href = url;
//       link.download = "exam-pages.zip";

//       link.click();

//       setTimeout(() => {
//         URL.revokeObjectURL(url);
//       }, 1500);

//     } catch (error) {
//       console.error(error);
//       await Dialog.alert("حدث خطأ أثناء تصدير صفحات الامتحان.");
//     } finally {
//       fitPaper();
//     }
//   };
// }


/* =========================================
   28. NEW EXAM
========================================= */

if ($("#newBtn")) {
  $("#newBtn").onclick = async () => {
    if (!(await Dialog.confirm("هل تريد مسح الامتحان الحالي والبدء من جديد؟"))) {
      return;
    }

    const name = await Dialog.prompt("اسم الامتحان الجديد:", "", "امتحان جديد");
    if (!name) return;

    ExamHistory.auto("امتحان جديد");

    localStorage.removeItem("smartExamBuilder");

    state.questions = [];
    state.completedSteps = [];
    state.wizardStep = getFirstWizardStep();
    state.wizardMode = state.mode;

    fields.forEach((id) => {
      setVal(id, defaults[id]);
    });
    setVal("subject", name);

    renderEditor();
    renderPaper();
    renderWizardSummary();

    if ($("#workspace")?.classList.contains("active")) {
      showWizardStep(getFirstWizardStep());
    }
    save();
    ExamHistory.saveAs(name);
  };
}

/* =========================================
   29. MOBILE TABS
========================================= */

if ($("#editTab")) {
  $("#editTab").onclick = () => {
    $("#workspace")?.classList.remove("show-preview");
  };
}

if ($("#previewTab")) {
  $("#previewTab").onclick = () => {
    $("#workspace")?.classList.add("show-preview");
    renderPaper();
  };
}

/* =========================================
   31. TRACK ACTIVE TEXT FIELD
========================================= */

let focusedField = null;

$("#questionsEditor")?.addEventListener("focusin", (e) => {
  if (
    e.target.matches(
      "textarea,input:not([type=file])",
    )
  ) {
    focusedField = e.target;
  }
});

/* =========================================
   32. INITIALIZATION
========================================= */

load();

// استعادة الأرقام العربية
if ($("#arToggle")) {
  $("#arToggle").checked = state.arabicNumbers;
}

// استعادة أزرار اللغة
syncLanguageButtons();
localizeDropdowns();

// إخفاء تبويبات الهاتف عند بداية التطبيق
if ($("#tabbar")) {
  $("#tabbar").hidden = true;
}

// إعادة بناء المحرر والمعاينة
renderEditor();
renderPaper();

// إظهار ملخص الخطوات
renderWizardSummary();

const isWorkspaceActive = $("#workspace")?.classList.contains("active");
const workspaceActions = $("#workspaceActions");
if (workspaceActions) workspaceActions.hidden = !isWorkspaceActive;

ExamHistory.mountHome($("#homeHistoryList"), 3);
const openFullHistoryBtn = $("#openFullHistoryBtn");
if (openFullHistoryBtn) openFullHistoryBtn.onclick = ExamHistory.show;

// حفظ البنية بعد ترحيل البيانات القديمة
save();

document.fonts.ready.then(renderPaper);
window.addEventListener("resize", fitPaper);

// MathJax يُحمّل بعد الصفحة: نعيد الرسم عند جاهزيته
window.addEventListener("mathjax-ready", () => {
  renderEditor();
  renderPaper();
});


// متابعة فتح امتحان من السجل بعد إعادة التحميل
const opened = sessionStorage.getItem("openExam");
if (opened) {
  sessionStorage.removeItem("openExam");
  start(opened);
  const tabbar = $("#tabbar");
  if (tabbar) tabbar.hidden = false;
}

// =========================================
// 33. EXPORT & IMPORT MENU
// =========================================
const exportBtn = $("#exportBtn");
const exportMenu = $("#exportMenu");
const importBtn = $("#importBtn");
const importFileInput = $("#importFileInput");

function closeExportMenu() {
  if (!exportMenu) return;
  exportMenu.hidden = true;
  exportBtn?.setAttribute("aria-expanded", "false");
}

function applyImportedExam(shared) {
  const incomingState = shared.data.state || {};
  Object.assign(state, incomingState);
  delete state.logo;
  delete state.showLogo;

  state.questions = Array.isArray(incomingState.questions)
    ? incomingState.questions.map(normalizeQuestion).filter(Boolean)
    : [];

  if (!Array.isArray(state.completedSteps)) {
    state.completedSteps = [];
  }

  fields.forEach((id) => {
    setVal(id, shared.data.values?.[id] ?? defaults[id]);
  });

  syncLanguageButtons();
  localizeDropdowns();
  if ($("#arToggle")) $("#arToggle").checked = state.arabicNumbers;

  renderEditor();
  renderPaper();
  renderWizardSummary();
  save();
}

exportBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!exportMenu) return;
  const next = !exportMenu.hidden;
  closeExportMenu();
  if (!next) {
    exportMenu.hidden = false;
    exportBtn.setAttribute("aria-expanded", "true");
  }
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".export-menu-wrap")) closeExportMenu();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeExportMenu();
});

exportMenu?.addEventListener("click", async (e) => {
  const type = e.target.closest("[data-export]")?.dataset.export;
  if (!type) return;
  closeExportMenu();

  if (type === "print") {
    await runPrint();
  } else if (type === "png") {
    await runExportPng();
  } else if (type === "file") {
    save();
    const raw = localStorage.getItem("smartExamBuilder");
    if (!raw) return;
    const data = JSON.parse(raw);
    const name = (getVal("subject") || "exam").trim() || "exam";
    await ExamHistory.send({ name, data });
  }
});

importBtn?.addEventListener("click", () => {
  importFileInput?.click();
});

importFileInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  let shared = null;
  try {
    shared = JSON.parse(await file.text());
    if (
      shared.type !== "smart-exam" ||
      !Array.isArray(shared.data?.state?.questions)
    ) {
      shared = null;
    }
  } catch {
    shared = null;
  }

  // يفرّغ الحقل، يضيف للسجل، يحدّث الرئيسية، ويعرض التنبيه الموحد عند الخطأ
  await ExamHistory.importFile(e);

  // لا نُعدّل الجلسة الحالية إلا إذا كان الملف صالحاً فعلاً
  if (!shared) return;

  ExamHistory.auto("قبل استيراد ملف");
  applyImportedExam(shared);
});