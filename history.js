/* سجل الامتحانات: حفظ باسم، تعديل الاسم، حذف، إرسال، استيراد، ونسخ تلقائية للرجوع */
const ExamHistory = (() => {
  const KEY = "examHistory", CURRENT = "smartExamBuilder";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const write = (list) => {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; }
    catch (e) { Dialog.alert("مساحة التخزين ممتلئة، احذف بعض العناصر من السجل."); return false; }
  };
  const snapshot = () => { save(); return JSON.parse(localStorage.getItem(CURRENT)); };
  const entry = (name, data, auto = false) =>
    ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, data, auto, time: Date.now() });

  // نسخة تلقائية قبل العمليات التي تغيّر البيانات (آخر 10)
  // function auto(label) {
  //   if (!state.questions.length) return;
  //   let count = 0;
  //   write([entry(label, snapshot(), true), ...read()].filter((x) => !x.auto || ++count <= 10));
  // }

  function auto() {}

  function open(data) {
    auto("قبل فتح امتحان آخر");
    localStorage.setItem(CURRENT, JSON.stringify(data));
    sessionStorage.setItem("openExam", data.state.mode || "official");
    location.reload();
  }

  async function send(item) {
    const name = `${item.name.replace(/[\\/:*?"<>|]/g, " ")}.exam.txt`;
    const file = new File([JSON.stringify({ type: "smart-exam", name: item.name, data: item.data })], name, { type: "text/plain" });
    if (navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file], title: item.name }); }
      catch (e) { if (e.name === "AbortError") return; }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  let box, homeRefresh = null;

  async function importFile(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const shared = JSON.parse(await file.text());
      if (shared.type !== "smart-exam" || !Array.isArray(shared.data?.state?.questions)) throw new Error();
      // الملف قادم من جهة خارجية: نقبل معرفات ونصوصاً آمنة فقط
      if (JSON.stringify(shared.data.state.questions, (k, v) => (k === "id" && !/^[\w-]+$/.test(v) ? undefined : v)) !==
          JSON.stringify(shared.data.state.questions)) throw new Error();
      write([entry(String(shared.name || file.name), shared.data), ...read()]);
      homeRefresh?.();
      render();
    } catch (err) {
      Dialog.alert("الملف غير صالح أو ليس ملف امتحان.");
    }
  }

  function show() {
    box?.remove();
    box = document.createElement("div");
    box.className = "math-overlay";
    box.innerHTML = `<div class="math-dialog"><div class="math-head"><h3>سجل الامتحانات</h3>
      <button type="button" class="icon-btn" data-a="close">✕</button></div>
      <input type="file" accept=".txt,.json" hidden><div class="history-list"></div></div>`;
    box.onclick = click;
    box.querySelector("input").onchange = importFile;
    document.body.appendChild(box);
    render();
  }

  function renderList(container, limit = null) {
    if (!container) return;
    const list = read();
    const items = typeof limit === "number" ? list.slice(0, limit) : list;
    container.replaceChildren(...items.map((item) => {
      const row = document.createElement("div");
      row.className = "history-row";
      row.dataset.id = item.id;
      row.innerHTML = `<div class="history-row-info"><strong></strong><small>${item.auto ? "تلقائي • " : ""}${new Date(item.time).toLocaleString("ar")}</small></div>
        <div class="history-row-actions">${[["open", "فتح"], ["rename", "تعديل الاسم"], ["send", "إرسال"], ["delete", "حذف"]]
          .map(([a, t]) => `<button type="button" class="btn btn-soft" data-a="${a}">${t}</button>`).join("")}</div>`;
      row.querySelector("strong").textContent = item.name;
      return row;
    }));
  }
  function renderList(container, limit = null) {
    if (!container) return;
    const list = read();
    const items = typeof limit === "number" ? list.slice(0, limit) : list;
    container.replaceChildren(...items.map((item) => {
      const row = document.createElement("div");
      row.className = "history-row";
      row.dataset.id = item.id;
      row.innerHTML = `<div><strong></strong><small>${item.auto ? "تلقائي • " : ""}${new Date(item.time).toLocaleString("ar")}</small></div>
        <div class="math-actions">${[["open", "فتح"], ["rename", "تعديل الاسم"], ["send", "إرسال"], ["delete", "حذف"]]
          .map(([a, t]) => `<button type="button" class="btn btn-soft" data-a="${a}">${t}</button>`).join("")}</div>`;
      row.querySelector("strong").textContent = item.name;
      return row;
    }));
  }

  function render() {
    renderList(box?.querySelector(".history-list"));
  }

  async function handleClick(e, onDone) {
    const action = e.target.closest("[data-a]")?.dataset.a;
    if (!action) return;
    if (action === "close") return box?.remove();
    if (action === "import") return box?.querySelector("input").click();
    if (action === "new") {
      const name = await Dialog.prompt("اسم الامتحان:", getVal("subject"));
      if (name) write([entry(name, snapshot()), ...read()]);
      return onDone?.();
    }
    const row = e.target.closest("[data-id]");
    if (!row) return;
    const list = read();
    const item = list.find((x) => x.id === row.dataset.id);
    if (!item) return;
    if (action === "open" && await Dialog.confirm(`فتح «${item.name}»؟`)) return open(item.data);
    if (action === "send") return send(item);
    if (action === "rename") {
      const name = await Dialog.prompt("الاسم الجديد:", item.name);
      if (!name) return;
      item.name = name;
      item.auto = false;
    } else if (action === "delete") {
      if (!await Dialog.confirm(
        `حذف «${item.name}» من السجل؟`,
        "تأكيد الحذف",
        { variant: "danger", okText: "حذف" }
      )) return;
      list.splice(list.indexOf(item), 1);
    } else return;
    write(list);
    onDone?.();
  }

  function click(e) {
    return handleClick(e, () => {
      render();
      homeRefresh?.();
    });
  }

  function mountHome(container, limit = 3) {
    if (!container) return;
    const refresh = () => {
      const section = container.closest("#homeHistory");
      const hasItems = read().length > 0;
      if (section) section.hidden = !hasItems;
      renderList(container, limit);
    };
    homeRefresh = refresh;
    container.onclick = (e) => handleClick(e, refresh);
    refresh();
  }

  function saveAs(name) {
    const clean = String(name ?? "").trim();
    if (!clean) return false;
    const ok = write([entry(clean, snapshot()), ...read()]);
    if (ok) homeRefresh?.();
    return ok;
  }

  return { show, auto, mountHome, send, importFile, saveAs};
})();
