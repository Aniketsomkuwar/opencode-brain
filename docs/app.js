(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  // ---- Toast ----
  const toastEl = $("#toast");
  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
  }

  // ---- Year ----
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ---- Reveal on scroll ----
  const revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in"));
  }

  // ---- Copy helpers ----
  async function copyText(text, btn) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      if (btn) {
        const original = btn.dataset.label || btn.textContent;
        btn.dataset.label = original;
        btn.textContent = "Copied";
        btn.classList.add("is-done");
        clearTimeout(btn._t);
        btn._t = setTimeout(() => {
          btn.textContent = original;
          btn.classList.remove("is-done");
        }, 1600);
      }
      toast("Copied to clipboard");
    } catch (_) {
      toast("Couldn't copy — select the text manually");
    }
  }

  const targets = {
    config: "#code-config",
    remember: "#code-remember",
    install: "#code-install",
  };

  $$("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sel = targets[btn.dataset.copy];
      const el = sel ? $(sel) : null;
      if (el) copyText(el.textContent.trim(), btn);
    });
  });

  // ---- Vault file browser ----
  const vault = window.BRAIN_VAULT || [];
  const tabsEl = $("#vaultTabs");
  const fileEl = $("#vaultFile");
  const tagEl = $("#vaultTag");
  const contentEl = $("#vaultContent");
  const copyFileBtn = $("#vaultCopy");
  let activeIndex = 0;

  function selectFile(i) {
    activeIndex = i;
    const item = vault[i];
    if (!item) return;
    $$(".vault-tab").forEach((b, idx) => {
      b.setAttribute("aria-selected", String(idx === i));
      b.tabIndex = idx === i ? 0 : -1;
    });
    if (fileEl) fileEl.textContent = item.name;
    if (tagEl) tagEl.textContent = item.tag;
    if (contentEl) contentEl.textContent = item.content;
    if (copyFileBtn) copyFileBtn.textContent = "Copy file";
    copyFileBtn && copyFileBtn.classList.remove("is-done");
  }

  if (tabsEl && vault.length) {
    vault.forEach((item, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "vault-tab";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(i === 0));
      b.tabIndex = i === 0 ? 0 : -1;
      b.innerHTML = "<span>" + item.name + "</span>" + (item.note ? '<span class="tab-note">' + item.note + "</span>" : "");
      b.addEventListener("click", () => selectFile(i));
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const next = (i + (e.key === "ArrowDown" ? 1 : vault.length - 1)) % vault.length;
        selectFile(next);
        const nextBtn = tabsEl.querySelectorAll(".vault-tab")[next];
        if (nextBtn) nextBtn.focus();
      });
      tabsEl.appendChild(b);
    });
    selectFile(0);
  }

  if (copyFileBtn && contentEl) {
    copyFileBtn.addEventListener("click", () => {
      copyText(contentEl.textContent, copyFileBtn);
    });
  }
})();
