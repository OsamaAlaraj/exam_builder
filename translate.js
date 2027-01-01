/* ترجمة محلية بالكامل: عبارات ثم كلمات من القاموس. ما ليس في القاموس يبقى كما هو */
const Translator = (() => {
  const phrases = {
    "اختر الإجابة الصحيحة مما بين القوسين": "Choose the correct answer from those in brackets",
    "اختر الإجابة الصحيحة": "Choose the correct answer", "ضع إشارة صح أو خطأ": "Mark each statement as True or False",
    "أكمل الفراغ": "Fill in the blanks", "أكمل الفراغات التالية": "Fill in the following blanks",
    "أجب عن الأسئلة التالية": "Answer the following questions", "أجب عن السؤال التالي": "Answer the following question",
    "وصل بين العبارات": "Match the statements", "قطعة الفهم والاستيعاب": "Reading Comprehension",
    "صندوق الكلمات": "Word Bank", "السؤال الإضافي": "Bonus Question", "سؤال جديد": "New Question",
    "اقرأ النص ثم أجب": "Read the text then answer", "ما هو": "What is", "ما هي": "What is",
    "أوجد ناتج": "Find the result of", "أوجد قيمة": "Find the value of", "علل لما يأتي": "Give reasons for the following",
    "قارن بين": "Compare between", "اذكر مثالا": "Give an example", "نصف الفصل": "Midterm", "اختبار قصير": "Quiz",
    "اللغة العربية": "Arabic Language", "اللغة الإنجليزية": "English Language",
    "التربية الإسلامية": "Islamic Education", "الدراسات الاجتماعية": "Social Studies",
    ...Object.fromEntries([["غرب خان يونس", "West Khan Younis"], ["شرق خان يونس", "East Khan Younis"], ["رفح", "Rafah"],
      ["الوسطى", "Middle Area"], ["غزة", "Gaza"], ["الشمال", "North Gaza"]]
      .map(([a, e]) => [`مديرية التربية والتعليم - ${a}`, `Directorate of Education - ${e}`])),
  };
  const words = Object.fromEntries(`شهري:Monthly|نهائي:Final|تجريبي:Mock|الأول:First|الثاني:Second|الصيفي:Summer|الرياضيات:Mathematics|العلوم:Science|الفيزياء:Physics|الكيمياء:Chemistry|الأحياء:Biology|التكنولوجيا:Technology|التاريخ:History|الجغرافيا:Geography|مدرسة:School|مديرية:Directorate|امتحان:Exam|اختبار:Test|سؤال:Question|السؤال:The question|الأسئلة:The questions|الإجابة:The answer|إجابة:answer|أجب:Answer|اختر:Choose|أكمل:Complete|ضع:Put|صل:Match|وصل:Match|اكتب:Write|اقرأ:Read|احسب:Calculate|أوجد:Find|جد:Find|حل:Solve|اذكر:Mention|عرف:Define|علل:Explain why|قارن:Compare|ارسم:Draw|استخرج:Extract|رتب:Arrange|صنف:Classify|بين:Show|وضح:Clarify|سم:Name|أثبت:Prove|بسط:Simplify|حلل:Factorize|اشتق:Differentiate|صح:True|خطأ:False|الصحيحة:correct|الصحيح:correct|الخاطئة:wrong|التالية:following|التالي:following|الآتية:following|يأتي:follows|مما:from what|من:from|في:in|على:on|إلى:to|عن:about|مع:with|أو:or|ثم:then|هو:is|هي:is|ما:what|ماذا:what|كم:how many|كيف:how|لماذا:why|متى:when|أين:where|هل:is|كل:each|أن:that|إذا:If|كان:was|كانت:was|عند:at|قيمة:value|ناتج:result|المعادلة:the equation|معادلة:equation|المعادلات:equations|الدالة:the function|دالة:function|الاقتران:the function|المشتقة:the derivative|مشتقة:derivative|التكامل:the integral|تكامل:integral|النهاية:the limit|نهاية:limit|المصفوفة:the matrix|الجذر:the root|العدد:the number|عدد:number|الأعداد:numbers|الكسر:the fraction|مساحة:area|محيط:perimeter|حجم:volume|طول:length|عرض:width|ارتفاع:height|الزاوية:the angle|المثلث:the triangle|المربع:the square|المستطيل:the rectangle|الدائرة:the circle|الشكل:the figure|العبارة:the statement|العبارات:the statements|الكلمة:the word|الكلمات:the words|الجملة:the sentence|الجمل:sentences|النص:the text|الفراغ:the blank|الفراغات:the blanks|القوسين:the brackets|المناسبة:suitable|المناسب:suitable|الجدول:the table|العمود:the column|الماء:water|الهواء:air|الأرض:the Earth|الشمس:the Sun|القمر:the Moon|الإنسان:human|النبات:the plant|الحيوان:the animal|الخلية:the cell|الطاقة:energy|القوة:force|السرعة:speed|الكتلة:mass|الذرة:the atom|العنصر:the element|مثال:example|مثالا:an example|معنى:meaning|ضد:opposite|مفرد:singular|جمع:plural|الفاعل:the subject|الفعل:the verb|الاسم:the noun|الصف:Grade|السابع:Seventh|الثامن:Eighth|التاسع:Ninth|العاشر:Tenth`
    .split("|").map((x) => x.split(":")));

  const dictionary = { ...words, ...phrases };
  const reverse = Object.fromEntries(Object.entries(dictionary).map(([a, e]) => [e, a]));
  // توحيد الهمزات والتشكيل حتى تطابق "اجب" كلمة "أجب"
  const norm = (s) => s.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا");
  const index = new Map(Object.entries(dictionary).map(([a, e]) => [norm(a), e]));
  const longest = Object.keys(phrases).sort((a, b) => b.length - a.length);
  const LETTERS = "[\\u0621-\\u0652]";

  function word(w) {
    const key = norm(w);
    if (index.has(key)) return index.get(key);
    const and = key.startsWith("و") && index.get(key.slice(1));
    if (and) return `and ${and}`;
    const the = key.startsWith("ال") && index.get(key.slice(2));
    return the ? `the ${the}` : w;
  }

  function text(value) {
    const source = String(value ?? "").trim();
    if (dictionary[source]) return dictionary[source];
    return source.split(/(\$[^$\n]+\$)/).map((part, i) => {
      if (i % 2) return part;
      for (const p of longest) {
        part = part.replace(new RegExp(`(?<!${LETTERS})${p}(?!${LETTERS})`, "g"), phrases[p]);
      }
      return part.replace(new RegExp(`${LETTERS}+`, "g"), word)
        .replace(/؟/g, "?").replace(/،/g, ",").replace(/؛/g, ";")
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    }).join("");
  }

  return {
    text,
    english: (s) => phrases[s] || words[s] || s,
    arabic: (s) => reverse[s] || s,
    isUntranslated: (s) => /[\u0621-\u064A]/.test(String(s).replace(/\$[^$\n]+\$/g, "")),
  };
})();
