((root) => {
  const constants = root.SideBarConstants ?? require("./constants.js");

  const EMPTY_STATE_TEXT = "No sites yet. Add a website to open it from the sidebar.";
  const { DEFAULT_SITE_VIEW_MODE, SITE_VIEW_MODES } = constants;

  function createElement(documentRef, tagName, attributes = {}, textContent = "") {
    const element = documentRef.createElement(tagName);

    for (const [name, value] of Object.entries(attributes)) {
      if (name === "className") {
        element.className = value;
      } else if (name.startsWith("aria-") || name.startsWith("data-")) {
        element.setAttribute(name, value);
      } else {
        element[name] = value;
      }
    }

    if (textContent) {
      element.textContent = textContent;
    }

    return element;
  }

  function createSiteIcon(documentRef, site) {
    const iconWrapper = createElement(documentRef, "div", { className: "site-list__icon" });

    if (!site.iconUrl) {
      iconWrapper.textContent = (site.title || site.url || "S").slice(0, 1).toUpperCase();
      return iconWrapper;
    }

    const icon = createElement(documentRef, "img", {
      alt: "",
      className: "site-list__icon-image",
      loading: "lazy",
      referrerPolicy: "no-referrer",
      src: site.iconUrl
    });

    icon.addEventListener("error", () => {
      iconWrapper.replaceChildren((site.title || site.url || "S").slice(0, 1).toUpperCase());
    });
    iconWrapper.appendChild(icon);

    return iconWrapper;
  }

  function createPanelSiteList(options = {}) {
    const documentRef = options.documentRef ?? globalThis.document;
    const list = options.list ?? documentRef.getElementById("site-list");
    const emptyState = options.emptyState ?? documentRef.getElementById("empty-state");
    const selectedSiteDetails = options.selectedSiteDetails ?? documentRef.getElementById("selected-site-details");
    let draggedSiteId = "";

    function createSiteViewModeSelect(site) {
      const label = createElement(documentRef, "label", { className: "site-list__view-mode" });
      const labelText = createElement(documentRef, "span", {}, "View");
      const select = createElement(documentRef, "select", { className: "site-list__select" });
      const viewModes = [
        [SITE_VIEW_MODES.default, "Use default"],
        [SITE_VIEW_MODES.mobile, "Mobile"],
        [SITE_VIEW_MODES.desktop, "Desktop"]
      ];

      for (const [value, text] of viewModes) {
        select.appendChild(createElement(documentRef, "option", { value }, text));
      }

      select.value = site.viewMode || DEFAULT_SITE_VIEW_MODE;
      select.addEventListener("change", () => options.onChangeViewMode?.(site.id, select.value));
      label.append(labelText, select);

      return label;
    }

    function renderSelectedSite(site) {
      if (!selectedSiteDetails) {
        return;
      }

      selectedSiteDetails.replaceChildren();

      if (!site) {
        selectedSiteDetails.appendChild(
          createElement(documentRef, "p", { className: "selected-site-details__hint" }, "Select a saved site from the rail.")
        );
        return;
      }

      const main = createElement(documentRef, "div", { className: "selected-site-details__main" });
      const details = createElement(documentRef, "div", { className: "site-list__details" });
      const title = createElement(documentRef, "span", { className: "site-list__title" }, site.title || site.url);
      const url = createElement(documentRef, "span", { className: "site-list__url" }, site.url);
      const actions = createElement(documentRef, "div", { className: "site-list__actions" });
      const openButton = createElement(documentRef, "button", { type: "button", className: "site-list__button" }, "Open");
      const removeButton = createElement(
        documentRef,
        "button",
        { type: "button", className: "site-list__button site-list__button--danger" },
        "Remove"
      );

      openButton.addEventListener("click", () => options.onOpenSite?.(site));
      removeButton.addEventListener("click", () => options.onRemoveSite?.(site.id));
      details.append(title, url);
      main.append(createSiteIcon(documentRef, site), details);
      actions.append(createSiteViewModeSelect(site), openButton, removeButton);
      selectedSiteDetails.append(main, actions);
    }

    function renderSites(sites, selectedSiteId = "") {
      list.replaceChildren();
      emptyState.textContent = EMPTY_STATE_TEXT;
      emptyState.hidden = sites.length > 0;

      if (sites.length === 0) {
        renderSelectedSite(null);
        return "";
      }

      const resolvedSelectedSiteId = sites.some((site) => site.id === selectedSiteId) ? selectedSiteId : sites[0].id;

      for (const site of sites) {
        const selected = site.id === resolvedSelectedSiteId;
        const item = createElement(documentRef, "li", {
          className: "site-list__item",
          draggable: true,
          "data-site-id": site.id
        });
        const railButton = createElement(documentRef, "button", {
          type: "button",
          className: selected ? "site-list__rail-button site-list__rail-button--selected" : "site-list__rail-button",
          "aria-label": `Open ${site.title || site.url}`,
          title: site.title || site.url
        });

        if (selected) {
          railButton.setAttribute("aria-current", "true");
        }

        railButton.appendChild(createSiteIcon(documentRef, site));
        item.addEventListener("dragstart", (event) => {
          draggedSiteId = site.id;
          event?.dataTransfer?.setData?.("text/plain", site.id);
        });
        item.addEventListener("dragover", (event) => event?.preventDefault?.());
        item.addEventListener("drop", (event) => {
          event?.preventDefault?.();
          const sourceSiteId = event?.dataTransfer?.getData?.("text/plain") || draggedSiteId;
          draggedSiteId = "";
          options.onReorder?.(sourceSiteId, site.id);
        });
        railButton.addEventListener("click", () => options.onSelectSite?.(site));
        item.appendChild(railButton);
        list.appendChild(item);
      }

      renderSelectedSite(sites.find((site) => site.id === resolvedSelectedSiteId));
      return resolvedSelectedSiteId;
    }

    return Object.freeze({ renderSites });
  }

  const panelSiteList = Object.freeze({ EMPTY_STATE_TEXT, createPanelSiteList });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = panelSiteList;
  }

  root.SideBarPanelSiteList = panelSiteList;
})(globalThis);
