const $ = (s) => document.querySelector(s);
const KEY = "schoolTimetable";
const IDS = ["school", "days", "periods", "classes", "subjects", "teachers"];
const DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
let data = { assign: [], off: {} };
let table = null, view = "all";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (id) => $("#" + id).value.split("\n").map((s) => s.trim()).filter(Boolean);
const western = (s) => String(s).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const dayCount = () => Math.min(7, Math.max(1, +$("#days").value || 5));
const periodCount = () => Math.min(10, Math.max(1, +$("#periods").value || 7));
// خمسة أيام تبدأ من الأحد
const dayNames = () => DAYS.slice(dayCount() === 7 ? 0 : 1).concat("السبت").slice(0, dayCount());

const classList = () => [...new Set(lines("classes").flatMap((line) => {
  const [grade, sections] = line.split(/[:：]/);
  return sections ? sections.split(/[،,]/).map((s) => s.trim()).filter(Boolean).map((s) => `${grade.trim()} ${s}`) : [grade.trim()];
}))];
const subjects = () => Object.fromEntries(lines("subjects").map((line) => {
  const [name, n] = line.split(/[:：]/);
  return [name.trim(), parseInt(western(n || ""), 10) || 1];
}));

function save() {
  IDS.forEach((id) => (data[id] = $("#" + id).value));
  localStorage.setItem(KEY, JSON.stringify(data));
}

function renderInputs() {
  const teachers = lines("teachers"), subs = Object.keys(subjects());
  const options = (list, value) => `<option value="">اختر</option>` +
    list.map((x) => `<option ${x === value ? "selected" : ""}>${esc(x)}</option>`).join("");

  $("#assign").innerHTML = data.assign.map((a, i) => `
    <div class="box" data-i="${i}">
      <div class="row">
        <div class="field"><label>المعلم</label><select data-k="teacher">${options(teachers, a.teacher)}</select></div>
        <div class="field"><label>المادة</label><select data-k="subject">${options(subs, a.subject)}</select></div>
        <label class="toggle"><input type="checkbox" data-k="double" ${a.double ? "checked" : ""}> حصتان متتاليتان (مرة أسبوعياً)</label>
        <button class="btn btn-danger" data-del>حذف</button>
      </div>
      <div class="checks">${classList().map((c) =>
        `<label><input type="checkbox" data-class="${esc(c)}" ${a.classes.includes(c) ? "checked" : ""}> ${esc(c)}</label>`).join("")}</div>
    </div>`).join("");

  $("#off").innerHTML = teachers.map((t) => `
    <div class="box off"><strong>${esc(t)}</strong>${dayNames().map((day, d) => `<div>${day}: ${
      Array.from({ length: periodCount() }, (_, p) =>
        `<button data-t="${esc(t)}" data-s="${d}-${p}" class="${data.off[t]?.includes(`${d}-${p}`) ? "on" : ""}">${p + 1}</button>`).join("")
    }</div>`).join("")}</div>`).join("");
}

/* ---------- حقول الإدخال المنفصلة ---------- */

const attr = (v) => `value="${esc(v)}" data-old="${esc(v)}"`;
const remove = '<button class="btn btn-danger" data-rm aria-label="حذف">✕</button>';
const section = (v = "") => `<input class="short sec" placeholder="شعبة" ${attr(v)}>`;
const rowHtml = {
  class: (line = "") => {
    const [grade, list = ""] = line.split(/[:：]/);
    const parts = list.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    return `<div class="line"><input class="name" placeholder="الصف" ${attr(grade.trim())}>
      ${(parts.length ? parts : [""]).map(section).join("")}
      <button class="btn btn-soft" data-sec>＋ شعبة</button>${remove}</div>`;
  },
  subject: (line = "") => {
    const [name, n = ""] = line.split(/[:：]/);
    return `<div class="line"><input class="name" placeholder="المادة" ${attr(name.trim())}>
      <input class="short num" type="number" min="1" placeholder="حصص" value="${esc(western(n.trim()))}">${remove}</div>`;
  },
  teacher: (name = "") => `<div class="line"><input class="name" placeholder="اسم المعلم" ${attr(name)}>${remove}</div>`,
};
const BOXES = { class: "classes", subject: "subjects", teacher: "teachers" };

function renderLists() {
  for (const [kind, id] of Object.entries(BOXES)) {
    const values = lines(id);
    $(`#${kind}Rows`).innerHTML = (values.length ? values : [""]).map((v) => rowHtml[kind](v)).join("");
  }
}

function syncList(kind) {
  const box = $("#" + BOXES[kind]);
  box.value = [...$(`#${kind}Rows`).children].map((row) => {
    const name = row.querySelector(".name").value.trim();
    if (!name) return "";
    if (kind === "class") return `${name}: ${[...row.querySelectorAll(".sec")].map((i) => i.value.trim()).filter(Boolean).join("،")}`.replace(/: $/, "");
    if (kind === "subject") return `${name}: ${row.querySelector(".num").value || 1}`;
    return name;
  }).filter(Boolean).join("\n");
  box.dispatchEvent(new Event("change"));
}

for (const kind of Object.keys(BOXES)) {
  $(`#${kind}Rows`).addEventListener("change", (e) => {
    const input = e.target;
    if (input.type !== "number") input.value = input.value.replace(/[:：،,]/g, " ").trim();
    // تغيير اسم معلم أو مادة ينتقل إلى الإسنادات
    const old = input.dataset.old;
    if (kind !== "class" && old && input.value) {
      data.assign.forEach((a) => { if (a[kind] === old) a[kind] = input.value; });
      if (kind === "teacher" && data.off[old]) { data.off[input.value] = data.off[old]; delete data.off[old]; }
    }
    input.dataset.old = input.value;
    syncList(kind);
  });
}

document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.dataset.new) $(`#${button.dataset.new}Rows`).insertAdjacentHTML("beforeend", rowHtml[button.dataset.new]());
  else if (button.hasAttribute("data-sec")) button.insertAdjacentHTML("beforebegin", section());
  else if (button.hasAttribute("data-rm")) {
    const kind = button.closest("[id$=Rows]").id.replace("Rows", "");
    button.closest(".line").remove();
    syncList(kind);
  }
});

/* ---------- التوليد: توزيع الأصعب أولاً، ثم إزاحة الحصص المتعارضة وإعادة وضعها ---------- */

function makeLessons() {
  const quota = subjects(), classes = classList(), teachers = lines("teachers");
  const lessons = [], taken = new Set(), errors = [];

  data.assign.forEach((a, i) => {
    const chosen = a.classes.filter((c) => classes.includes(c));
    if (!teachers.includes(a.teacher) || !quota[a.subject] || !chosen.length) {
      return errors.push(`الإسناد رقم ${i + 1} ناقص.`);
    }
    chosen.forEach((cls) => {
      const key = `${cls}|${a.subject}`;
      if (taken.has(key)) return errors.push(`${a.subject} للشعبة ${cls} مسندة مرتين.`);
      taken.add(key);
      let left = quota[a.subject];
      const add = (len) => { lessons.push({ cls, subject: a.subject, teacher: a.teacher, len, total: quota[a.subject] }); left -= len; };
      if (a.double && left >= 2 && periodCount() >= 2) add(2);
      while (left > 0) add(1);
    });
  });

  const slots = dayCount() * periodCount();
  const load = (key, name) => lessons.filter((l) => l[key] === name).reduce((n, l) => n + l.len, 0);
  classes.forEach((c) => {
    if (load("cls", c) > slots) errors.push(`حصص الشعبة ${c} (${load("cls", c)}) أكثر من خانات الأسبوع (${slots}).`);
  });
  teachers.forEach((t) => {
    const free = slots - (data.off[t] || []).filter((s) => {
      const [d, p] = s.split("-");
      return d < dayCount() && p < periodCount();
    }).length;
    if (load("teacher", t) > free) errors.push(`نصاب ${t} (${load("teacher", t)}) أكثر من أوقاته المتاحة (${free}).`);
  });
  if (!lessons.length) errors.push("أضف إسناداً واحداً على الأقل.");
  return { lessons, errors };
}

function solve(lessons) {
  const D = dayCount(), P = periodCount();
  const weight = (l) => l.len * 100 + lessons.filter((x) => x.teacher === l.teacher).length;

  for (let attempt = 0; attempt < 30; attempt++) {
    const placed = new Set();
    const queue = [...lessons].sort((a, b) => weight(a) - weight(b) || Math.random() - 0.5);
    const moved = new Map();

    for (let step = 0; queue.length && step < 6000; step++) {
      const lesson = queue.pop();
      let best = null;
      for (let d = 0; d < D; d++) {
        for (let p = 0; p + lesson.len <= P; p++) {
          if (Array.from({ length: lesson.len }, (_, k) => `${d}-${p + k}`)
            .some((s) => data.off[lesson.teacher]?.includes(s))) continue;
          const clashes = new Set(), sameDay = [];
          placed.forEach((o) => {
            if (o.d !== d) return;
            const overlap = o.p < p + lesson.len && p < o.p + o.len;
            if (overlap && (o.cls === lesson.cls || o.teacher === lesson.teacher)) clashes.add(o);
            else if (o.cls === lesson.cls && o.subject === lesson.subject) sameDay.push(o);
          });
          // لا تتكرر المادة في اليوم إلا إذا كان نصابها أكبر من عدد الأيام
          const allowed = Math.ceil(lesson.total / D) - 1;
          sameDay.slice(allowed).forEach((o) => clashes.add(o));
          let cost = Math.random();
          clashes.forEach((o) => (cost += 10 + (moved.get(o) || 0)));
          if (!best || cost < best.cost) best = { d, p, cost, clashes };
        }
      }
      if (!best) { queue.push(lesson); break; }
      best.clashes.forEach((o) => {
        placed.delete(o);
        moved.set(o, (moved.get(o) || 0) + 1);
        queue.unshift(o);
        queue.push(queue.shift());
      });
      lesson.d = best.d;
      lesson.p = best.p;
      placed.add(lesson);
    }
    if (!queue.length) return [...placed];
  }
  return null;
}

/* ---------- العرض ---------- */

const cell = (d, p, filter) => table.lessons.filter((l) => l.d === d && p >= l.p && p < l.p + l.len && filter(l));

function sheets() {
  const { days, periods, classes, teachers } = table;
  const nums = Array.from({ length: periods }, (_, i) => i);
  const single = (title, key, name, other) => ({
    title, name,
    rows: [["اليوم", ...nums.map((p) => `الحصة ${p + 1}`)],
      ...days.map((day, d) => [day, ...nums.map((p) =>
        cell(d, p, (l) => l[key] === name).map((l) => `${l.subject} - ${l[other]}`).join(""))])],
  });
  if (view === "class") return classes.map((c) => single(`جدول الصف ${c}`, "cls", c, "teacher"));
  if (view === "teacher") return teachers.map((t) => single(`جدول المعلم ${t}`, "teacher", t, "cls"));
  return [{
    title: "الجدول العام", name: "الجدول العام",
    rows: [["اليوم", "الحصة", ...classes],
      ...days.flatMap((day, d) => nums.map((p) => [day, p + 1, ...classes.map((c) =>
        cell(d, p, (l) => l.cls === c).map((l) => `${l.subject} - ${l.teacher}`).join(""))]))],
  }];
}

function show() {
  $("#out").className = view === "all" ? "scroll" : "scroll separate";
  $("#out").innerHTML = sheets().map((s) => `<table>
    <caption>${esc($("#school").value)} | ${esc(s.title)}</caption>
    ${s.rows.map((r, i) => `<tr>${r.map((v, j) => {
      const tag = !i || !j ? "th" : "td";
      return `<${tag}>${esc(v)}</${tag}>`;
    }).join("")}</tr>`).join("")}</table>`).join("");
}

/* ---------- الأحداث ---------- */

function stale() {
  table = null;
  $("#result").hidden = true;
  $("#msg").textContent = "";
}

IDS.forEach((id) => $("#" + id).addEventListener("change", () => { stale(); save(); renderInputs(); }));

$("#assign").addEventListener("change", (e) => {
  const a = data.assign[e.target.closest("[data-i]").dataset.i];
  const { k, class: cls } = e.target.dataset;
  if (cls) a.classes = e.target.checked ? [...a.classes, cls] : a.classes.filter((c) => c !== cls);
  else a[k] = k === "double" ? e.target.checked : e.target.value;
  stale(); save();
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "add") data.assign.push({ teacher: "", subject: "", classes: [], double: false });
  else if (b.hasAttribute("data-del")) data.assign.splice(b.closest("[data-i]").dataset.i, 1);
  else if (b.dataset.s) {
    const list = (data.off[b.dataset.t] ||= []);
    list.includes(b.dataset.s) ? list.splice(list.indexOf(b.dataset.s), 1) : list.push(b.dataset.s);
    b.classList.toggle("on");
    stale(); return save();
  } else return;
  stale(); save(); renderInputs();
});

$("#build").onclick = () => {
  stale();
  const { lessons, errors } = makeLessons();
  if (errors.length) return ($("#msg").textContent = errors.join("\n"));
  $("#msg").textContent = "جارٍ التوليد…";
  setTimeout(() => {
    const result = solve(lessons);
    if (!result) return ($("#msg").textContent = "لم يُعثر على جدول بدون تعارض. قلّل أيام التفريغ أو النصاب، أو زد الحصص اليومية.");
    table = { lessons: result, days: dayNames(), periods: periodCount(), classes: classList(), teachers: lines("teachers") };
    $("#msg").textContent = "✓ تم توليد الجدول بدون تعارض.";
    $("#result").hidden = false;
    show();
  }, 30);
};

document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => { view = b.dataset.view; show(); }));

$("#excel").onclick = () => {
  if (!window.XLSX) return Dialog.alert("تعذر تحميل مكتبة Excel، تحقق من الإنترنت.");
  const book = XLSX.utils.book_new(), current = view, used = new Set();
  for (view of ["all", "class", "teacher"]) {
    sheets().forEach((s) => {
      const base = s.name.replace(/[\\/?*:\[\]]/g, " ").slice(0, 27);
      let name = base;
      for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} ${i}`;
      used.add(name.toLowerCase());
      const sheet = XLSX.utils.aoa_to_sheet(s.rows);
      sheet["!cols"] = s.rows[0].map(() => ({ wch: 20 }));
      XLSX.utils.book_append_sheet(book, sheet, name);
    });
  }
  view = current;
  book.Workbook = { Views: [{ RTL: true }] };
  XLSX.writeFile(book, "school-timetable.xlsx");
};

function fill(values) {
  IDS.forEach((id) => { if (values[id] !== undefined) $("#" + id).value = values[id]; });
}

$("#sample").onclick = async () => {
  if (data.assign.length && !(await Dialog.confirm("سيتم استبدال البيانات الحالية. متابعة؟"))) return;
  const both = ["السابع أ", "السابع ب"];
  fill({ days: 5, periods: 6, classes: "السابع: أ، ب", subjects: "الرياضيات: 5\nالعلوم: 3\nالعربية: 5", teachers: "أحمد\nسعاد\nمحمود" });
  data = { off: {}, assign: [["أحمد", "الرياضيات"], ["سعاد", "العلوم"], ["محمود", "العربية"]]
    .map(([teacher, subject]) => ({ teacher, subject, classes: [...both], double: false })) };
  renderLists(); stale(); save(); renderInputs();
};

$("#reset").onclick = async () => {
  if (!(await Dialog.confirm("مسح كل بيانات الجدول؟"))) return;
  localStorage.removeItem(KEY);
  location.reload();
};

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) { data = saved; fill(saved); }
} catch (e) {}
renderLists();
renderInputs();
