/* نافذة موحدة بدل alert / confirm / prompt */
const Dialog = (() => {
  let chain = Promise.resolve();

  function show({ title, message, input, cancel, variant, okText = "موافق" }) {
    const run = () => new Promise((resolve) => {
      const previous = document.activeElement;
      const box = document.createElement("div");
      box.className = `math-overlay app-dialog${variant ? ` is-${variant}` : ""}`;
      const okClass = variant === "danger" ? "btn btn-danger-solid" : "btn btn-primary";
      box.innerHTML = `<div class="math-dialog" role="alertdialog" aria-modal="true">
        ${variant === "danger" ? '<div class="dialog-icon" aria-hidden="true">🗑️</div>' : ""}
        ${title ? '<h3 class="dialog-title"></h3>' : ""}
        <p></p>${input !== undefined ? '<input type="text">' : ""}
        <div class="math-actions">
          <button type="button" class="${okClass}" data-ok>${okText}</button>
          ${cancel ? '<button type="button" class="btn btn-soft" data-no>إلغاء</button>' : ""}
        </div></div>`;
      if (title) box.querySelector(".dialog-title").textContent = title;
      box.querySelector("p").textContent = message;
      const field = box.querySelector("input");
      if (field) field.value = input;

      const done = (ok) => {
        box.remove();
        previous?.focus?.();
        resolve(field ? (ok ? field.value.trim() : null) : ok);
      };
      box.onclick = (e) => {
        if (e.target.closest("[data-ok]")) done(true);
        else if (e.target.closest("[data-no]")) done(false);
      };
      box.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Escape") done(false);
        if (e.key === "Enter" && e.target === field) done(true);
      };
      document.body.appendChild(box);
      (field || box.querySelector(cancel ? "[data-no]" : "[data-ok]")).focus();
    });
    return (chain = chain.then(run));
  }

  return {
    alert: (message, title, opts = {}) => show({ message, title, ...opts }),
    confirm: (message, title, opts = {}) => show({ message, title, cancel: true, ...opts }),
    prompt: (message, value = "", title, opts = {}) => show({ message, input: value, title, cancel: true, ...opts }),
  };
})();
