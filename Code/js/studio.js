(() => {
  "use strict";

  const studio = globalThis.GuitarStudio;
  let toastTimer;
  let currentPage = "fretboard";

  function notify(message, error = false) {
    const toast = document.getElementById("studioToast");
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.toggle("is-error", error);
    toast.setAttribute("role", error ? "alert" : "status");
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, error ? 9000 : 5000);
  }

  function report(error) {
    console.error("Guitar Studio:", error);
    notify(error instanceof Error ? error.message : String(error), true);
  }

  function listen(element, event, action) {
    if (!element) throw new Error(`Missing control for ${event}.`);
    element.addEventListener(event, eventObject => {
      try {
        const result = action(eventObject);
        if (result && typeof result.catch === "function") result.catch(report);
      } catch (error) {
        report(error);
      }
    });
  }

  const store = {
    read(key, fallback, validate = () => true) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return structuredClone(fallback);
        const value = JSON.parse(raw);
        if (!validate(value)) throw new SyntaxError(`Invalid saved data for ${key}`);
        return value;
      } catch (error) {
        if (!(error instanceof SyntaxError) && error.name !== "SecurityError") throw error;
        console.warn("Guitar Studio storage:", key, error);
        notify(error.name === "SecurityError"
          ? "Browser storage is blocked. Changes cannot be saved on this device."
          : "Some saved settings could not be read. Defaults are being used; your other data is unchanged.", true);
        return structuredClone(fallback);
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (error) {
        if (!["QuotaExceededError", "SecurityError"].includes(error.name)) throw error;
        console.warn("Guitar Studio storage:", key, error);
        notify("This change could not be saved. Browser storage is full or unavailable.", true);
        return false;
      }
    }
  };

  const backupKeys = [
    "noteColorPicker.v4",
    "noteColorPicker.settings.v3",
    "esguitar.instrument.v1",
    "esguitar.views.v1",
    "esguitar.practice.v1",
    "esguitar.sessions.v1",
    "esguitar.timer.v1",
    "esguitar.training.v1",
    "esguitar.lessons.v1",
    "esguitar.care.v1",
    "esguitar.tuner.v1",
    "esguitar.progression.v1"
  ];

  function exportData() {
    const data = { app: "ES Guitar", version: 1, exportedAt: new Date().toISOString(), values: {} };
    backupKeys.forEach(key => {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try { data.values[key] = JSON.parse(raw); } catch { /* Skip malformed saved data. */ }
      }
    });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `es-guitar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify("Saved data exported.");
  }

  async function importData(file) {
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error("That file is not valid JSON.");
    }
    if (!backup || backup.app !== "ES Guitar" || backup.version !== 1 ||
      !backup.values || typeof backup.values !== "object" || Array.isArray(backup.values)) {
      throw new Error("This is not a supported ES Guitar backup.");
    }
    const keys = Object.keys(backup.values).filter(key => backupKeys.includes(key));
    if (!keys.length) throw new Error("The backup contains no recognized ES Guitar settings.");
    const count = keys.length;
    if (!globalThis.confirm(`Restore ${count} saved data group${count === 1 ? "" : "s"}? Existing recognized settings will be replaced. Unrecognized data is ignored.`)) return;
    keys.forEach(key => localStorage.setItem(key, JSON.stringify(backup.values[key])));
    notify(`Restored ${count} saved data group${count === 1 ? "" : "s"}. Reloading settings.`);
    setTimeout(() => location.reload(), 500);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function options(select, values, selected) {
    select.replaceChildren(...values.map(item => {
      const option = element("option", item.label);
      option.value = String(item.value);
      return option;
    }));
    if (selected !== undefined) select.value = String(selected);
  }

  function roots(select, selected = 0) {
    options(select, studio.music.names.map((label, value) => ({ label, value })), selected);
  }

  function number(input, label, min, max) {
    const value = input.valueAsNumber;
    if (!Number.isFinite(value) || value < min || value > max || !Number.isInteger(value)) {
      input.focus();
      throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
    }
    return value;
  }

  function route(focus = false) {
    const id = location.hash.slice(1) || "fretboard";
    const page = document.querySelector(`[data-page="${CSS.escape(id)}"]`);
    if (!page) {
      notify("That section does not exist. Returning to the fretboard.", true);
      location.replace("#fretboard");
      return;
    }
    currentPage = id;
    document.querySelectorAll("[data-page]").forEach(section => {
      section.hidden = section !== page;
    });
    document.querySelectorAll("[data-nav]").forEach(link => {
      if (link.dataset.nav === id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const heading = page.querySelector("h1");
    document.getElementById("sectionLabel").textContent = page.dataset.title;
    document.title = `${page.dataset.title} | ES Guitar`;
    if (focus) {
      heading.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    window.dispatchEvent(new CustomEvent("studio:pagechange", { detail: { page: id } }));
  }

  function navigate(id) {
    if (location.hash === `#${id}`) route(true);
    else location.hash = id;
  }

  function explore(root, type, id) {
    studio.fretboard.explore({ root, type, id });
    navigate("fretboard");
  }

  function pressed(button, value) {
    button.classList.toggle("active", value);
    button.setAttribute("aria-pressed", String(value));
  }

  Object.assign(studio, {
    notify, report, listen, store, element, options, roots, number,
    navigate, explore, pressed, exportData, importData
  });
  Object.defineProperty(studio, "page", { get: () => currentPage });

  listen(document.getElementById("skipLink"), "click", event => {
    event.preventDefault();
    document.getElementById("main-content").focus();
  });
  listen(document.getElementById("stopAudio"), "click", () => {
    window.dispatchEvent(new Event("studio:stop-audio"));
    studio.audio.stopAll();
    notify("Audio stopped.");
  });
  listen(document.getElementById("exportData"), "click", exportData);
  listen(document.getElementById("importData"), "click", () => {
    document.getElementById("importFile").click();
  });
  listen(document.getElementById("importFile"), "change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    await importData(file);
    event.target.value = "";
  });
  window.addEventListener("hashchange", () => route(true));
  document.addEventListener("DOMContentLoaded", () => route());
})();
