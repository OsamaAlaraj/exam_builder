/* =========================================
   ترجمة نصوص ورقة الامتحان (المعاينة والملفات المستخرجة فقط)
========================================= */

const Translator = (() => {
  const CACHE_KEY = "smartExamBuilderTr";
  const CONSENT_KEY = "examTrConsent";
  const ARABIC = /[\u0600-\u06FF\u0750-\u077F]/;
  // الصيغ الرياضية والفراغات لا تُرسل للترجمة
  const PROTECT = /\$[^$\n]+\$|_{2,}/g;

  // ترجمات ثابتة تعمل بدون إنترنت
  const dictionary = {
    "شهري": "Monthly",
    "نصف الفصل": "Midterm",
    "نهائي": "Final",
    "تجريبي": "Mock",
    "اختبار قصير": "Quiz",
    "الأول": "First",
    "الثاني": "Second",
    "الصيفي": "Summer",
    "اختر الإجابة الصحيحة مما بين القوسين": "Choose the correct answer from those in brackets",
    "ضع إشارة صح أو خطأ": "Mark each statement as True or False",
    "أكمل الفراغ": "Fill in the blanks",
    "أجب عن الأسئلة التالية": "Answer the following questions",
    "وصل بين العبارات": "Match the statements",
    "قطعة الفهم والاستيعاب": "Reading Comprehension",
    "صندوق الكلمات": "Word Bank",
    "السؤال الإضافي": "Bonus Question",
    "سؤال جديد": "New Question",
    "الرياضيات": "Mathematics",
    "اللغة العربية": "Arabic Language",
    "اللغة الإنجليزية": "English Language",
    "العلوم": "Science",
    "الفيزياء": "Physics",
    "الكيمياء": "Chemistry",
    "الأحياء": "Biology",
    "التربية الإسلامية": "Islamic Education",
    "الدراسات الاجتماعية": "Social Studies",
    "التكنولوجيا": "Technology",
    "التاريخ": "History",
    "الجغرافيا": "Geography",
    "مديرية التربية والتعليم - غرب خان يونس": "Directorate of Education - West Khan Younis",
    "مديرية التربية والتعليم - شرق خان يونس": "Directorate of Education - East Khan Younis",
    "مديرية التربية والتعليم - رفح": "Directorate of Education - Rafah",
    "مديرية التربية والتعليم - الوسطى": "Directorate of Education - Middle Area",
    "مديرية التربية والتعليم - غزة": "Directorate of Education - Gaza",
    "مديرية التربية والتعليم - الشمال": "Directorate of Education - North Gaza",
  };

  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (e) {}

  const queue = new Set();
  const failed = new Set();
  let running = null;
  let timer = null;

  const consent = () => localStorage.getItem(CONSENT_KEY) === "yes";

  function askConsent() {
    if (consent()) return;
    const ok = confirm(
      "لترجمة نصوص الأسئلة التي كتبتها إلى الإنجليزية، سيتم إرسالها عبر الإنترنت إلى خدمة ترجمة خارجية (Google، أو MyMemory عند تعذرها).\n\n" +
      "موافق: ترجمة كاملة.\nإلغاء: تُترجم العناوين الثابتة فقط وتبقى نصوصك كما هي.",
    );
    localStorage.setItem(CONSENT_KEY, ok ? "yes" : "no");
  }

  const westernDigits = (s) =>
    s.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

  // يعيد الترجمة إن كانت جاهزة، وإلا يعيد الأصل ويضعه في قائمة الانتظار
  function text(value) {
    const source = String(value ?? "").trim();
    if (!ARABIC.test(source.replace(PROTECT, ""))) return westernDigits(source);
    if (dictionary[source]) return dictionary[source];
    if (cache[source]) return cache[source];
    if (consent() && !failed.has(source)) {
      queue.add(source);
      clearTimeout(timer);
      timer = setTimeout(flush, 700); // انتظار توقف الكتابة
    }
    return source;
  }

  async function fetchJSON(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(response.status);
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async function remote(value) {
    try {
      const data = await fetchJSON(
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=en&dt=t&q=" +
          encodeURIComponent(value),
      );
      return data[0].map((part) => part[0]).join("");
    } catch (e) {
      const data = await fetchJSON(
        "https://api.mymemory.translated.net/get?langpair=ar|en&q=" + encodeURIComponent(value),
      );
      if (Number(data.responseStatus) !== 200) throw new Error("translation failed");
      return data.responseData.translatedText;
    }
  }

  async function translateOne(source) {
    const kept = [];
    const masked = source.replace(PROTECT, (m) => `[[${kept.push(m) - 1}]]`);
    let result = await remote(masked);
    const found = new Set();
    result = result.replace(/\[\s*\[\s*(\d+)\s*\]\s*\]/g, (m, i) => {
      found.add(Number(i));
      return kept[i] ?? m;
    });

    // إذا أضاعت خدمة الترجمة أحد الرموز: نترجم الأجزاء النصية كلٌّ على حدة
    if (found.size !== kept.length) {
      const parts = source.split(/(\$[^$\n]+\$|_{2,})/);
      for (let i = 0; i < parts.length; i += 2) {
        if (ARABIC.test(parts[i])) parts[i] = ` ${await remote(parts[i])} `;
      }
      result = parts.join("").trim();
    }
    return westernDigits(result);
  }

  function status(message) {
    const el = document.querySelector("#previewStatus");
    if (el) el.textContent = message;
  }

  function flush() {
    clearTimeout(timer);
    if (running) return running.then(() => (queue.size ? flush() : null));
    if (!queue.size) return Promise.resolve();

    const jobs = [...queue];
    queue.clear();
    status("جارٍ ترجمة نصوص الورقة…");

    running = (async () => {
      for (let i = 0; i < jobs.length; i += 4) {
        await Promise.all(jobs.slice(i, i + 4).map(async (source) => {
          try { cache[source] = await translateOne(source); }
          catch (e) { failed.add(source); }
        }));
      }
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
      running = null;
      status(failed.size ? "تعذرت ترجمة بعض النصوص، تحقق من الإنترنت" : "تحديث مباشر");
      document.dispatchEvent(new Event("translations-ready"));
    })();

    return running;
  }

  const reverse = Object.fromEntries(
    Object.entries(dictionary).map(([ar, en]) => [en, ar]));

  return {
    text,
    english: (s) => dictionary[s] || s,
    arabic: (s) => reverse[s] || s,
    askConsent,
    flush,
    retry: () => {
      failed.clear();
      status("تحديث مباشر");
    },
    hasFailures: () => failed.size > 0,
    isUntranslated: (s) => ARABIC.test(String(s).replace(PROTECT, "")),
  };
})();
