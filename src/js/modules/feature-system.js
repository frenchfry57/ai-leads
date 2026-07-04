class FeatureManager {
  constructor() {
    this.features = new Map();
    this.enabled = new Set();
  }

  /**
   * Register a new feature.
   * @param {object} feature - Feature definition { name, id, init?, destroy?, render? }
   */
  register(feature) {
    if (!feature.id || !feature.name) {
      console.error("Feature must have 'id' and 'name' properties.");
      return;
    }
    if (this.features.has(feature.id)) {
      console.warn(`Feature '${feature.id}' already registered.`);
      return;
    }
    this.features.set(feature.id, feature);
    // Automatically enable if it has an init function
    if (typeof feature.init === "function") {
      try {
        feature.init();
      } catch (err) {
        console.error(`Failed to init feature '${feature.id}':`, err);
      }
    }
  }

  /**
   * Enable a feature by its id.
   * @param {string} id
   */
  enable(id) {
    if (!this.features.has(id)) {
      console.warn(`Feature '${id}' not registered.`);
      return false;
    }
    this.enabled.add(id);
    return true;
  }

  /**
   * Disable a feature by its id.
   * @param {string} id
   */
  disable(id) {
    if (!this.enabled.has(id)) {
      return false;
    }
    this.enabled.delete(id);
    return true;
  }

  /**
   * Render all enabled features into the given container.
   * @param {HTMLElement} container
   */
  renderAll(container) {
    if (!(container instanceof Element)) {
      console.error("renderAll requires an HTMLElement container.");
      return;
    }

    for (const [id] of this.features) {
      if (!this.enabled.has(id)) continue;

      const feature = this.features.get(id);
      // Section wrapper for each feature
      const section = document.createElement("section");
      section.className = `feature feature--${id}`;
      section.setAttribute("data-feature-id", id);

      const heading = document.createElement("h2");
      heading.textContent = feature.name;
      section.appendChild(heading);

      const content = document.createElement("div");
      content.className = "feature-content";
      section.appendChild(content);

      container.appendChild(section);

      if (typeof feature.render === "function") {
        try {
          feature.render(content);
        } catch (err) {
          console.error(`Failed to render feature '${id}':`, err);
          content.textContent = `Error rendering ${feature.name}.`;
        }
      } else {
        content.textContent = `${feature.name} is active.`;
      }
    }
  }

  /**
   * Get a Set of all enabled feature ids.
   * @returns {Set<string>}
   */
  getEnabled() {
    return new Set(this.enabled);
  }

  /**
   * Get the full map of all registered features.
   * @returns {Map<string, object>}
   */
  getFeatures() {
    return new Map(this.features);
  }
}

// ─── Example Usage ──────────────────────────────────────────────

// 1. Create the manager instance
const fm = new FeatureManager();

// 2. Define a "Clock" feature
const clockFeature = {
  name: "Live Clock",
  id: "clock",
  init() {
    this._interval = setInterval(() => {
      this._display?.textContent = new Date().toLocaleTimeString();
    }, 1000);
  },
  destroy() {
    clearInterval(this._interval);
  },
  render(container) {
    const timeEl = document.createElement("p");
    timeEl.className = "clock-display";
    timeEl.style.fontSize = "2rem";
    timeEl.style.fontFamily = "monospace";
    this._display = timeEl;
    timeEl.textContent = new Date().toLocaleTimeString();
    container.appendChild(timeEl);
  },
};

// 3. Define a "Quick Notes" feature
const notesFeature = {
  name: "Quick Notes",
  id: "notes",
  render(container) {
    const textarea = document.createElement("textarea");
    textarea.placeholder = "Type your notes here...";
    textarea.style.width = "100%";
    textarea.style.minHeight = "100px";
    textarea.style.padding = "8px";
    textarea.style.fontFamily = "inherit";
    container.appendChild(textarea);

    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save";
    saveBtn.style.marginTop = "8px";
    saveBtn.addEventListener("click", () => {
      localStorage.setItem("quick-notes", textarea.value);
      saveBtn.textContent = "Saved!";
      setTimeout(() => (saveBtn.textContent = "Save"), 1500);
    });
    container.appendChild(saveBtn);

    const saved = localStorage.getItem("quick-notes");
    if (saved) textarea.value = saved;
  },
};

// 4. Register features
fm.register(clockFeature);
fm.register(notesFeature);

// 5. Enable specific features
fm.enable("clock");
fm.enable("notes");

// 6. Render them into a root element on the page
const root = document.querySelector("#app-features-root") ?? document.body;
fm.renderAll(root);

// Export for use as a module
if (typeof module !== "undefined" && module.exports) {
  module.exports = { FeatureManager };
}
