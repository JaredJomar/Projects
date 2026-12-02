((root) => {
  const constants = root.SideBarConstants ?? require("./constants.js");
  const defaultSiteStore = root.SideBarSiteStore ?? require("./siteStore.js");

  const { DEFAULT_PANEL_UI, PANEL_UI_WIDTH, VIEW_MODES } = constants;

  function createPanelDrawer(options = {}) {
    const documentRef = options.documentRef ?? globalThis.document;
    const windowRef = options.windowRef ?? globalThis;
    const siteStore = options.siteStore ?? defaultSiteStore;
    const panelRoot = options.panelRoot ?? documentRef.getElementById("list-panel");
    const drawer = options.drawer ?? documentRef.getElementById("panel-drawer");
    const websiteView = options.websiteView ?? documentRef.getElementById("website-view");
    const websiteFrame = options.websiteFrame ?? documentRef.getElementById("website-frame");
    const pinSidebarButton = options.pinSidebarButton ?? documentRef.getElementById("pin-sidebar");
    let panelUi = DEFAULT_PANEL_UI;

    function getPanelUi() {
      return panelUi;
    }

    function applyPanelUi(nextPanelUi) {
      panelUi = nextPanelUi ?? DEFAULT_PANEL_UI;
      const selectedSiteId =
        typeof panelUi.selectedSiteId === "string" ? panelUi.selectedSiteId : options.getSelectedSiteId?.() ?? "";
      options.onSelectedSiteId?.(selectedSiteId);
      const drawerOpen = panelUi.open === true || panelUi.pinned === true;

      if (drawer) {
        drawer.hidden = !drawerOpen;
        drawer.style.setProperty("--drawer-width", `${panelUi.width}px`);
      }

      if (panelRoot) {
        panelRoot.dataset.drawerOpen = drawerOpen ? "true" : "false";
        panelRoot.dataset.sidebarPinned = panelUi.pinned ? "true" : "false";
      }

      if (pinSidebarButton) {
        pinSidebarButton.setAttribute("aria-pressed", panelUi.pinned ? "true" : "false");
        pinSidebarButton.textContent = panelUi.pinned ? "Unpin" : "Pin";
      }
    }

    async function updatePanelUi(partialSettings) {
      const nextPanelUi = await siteStore.updatePanelUiSettings(partialSettings);
      applyPanelUi(nextPanelUi);
      return nextPanelUi;
    }

    function showControlsMode() {
      if (drawer) {
        drawer.dataset.mode = "controls";
      }
      if (websiteView) {
        websiteView.hidden = true;
      }
    }

    function showWebsiteMode(site, settings) {
      const viewMode = siteStore.resolveSiteViewMode(site, settings);

      if (drawer) {
        drawer.dataset.mode = "website";
      }
      if (websiteView) {
        websiteView.hidden = false;
      }
      if (websiteFrame) {
        websiteFrame.src = site.url;
        websiteFrame.dataset.viewMode = viewMode;
      }
    }

    async function openDrawer() {
      showControlsMode();
      return updatePanelUi({ open: true });
    }

    async function handlePinSidebar() {
      return updatePanelUi({ pinned: !panelUi.pinned, open: true });
    }

    async function handleCloseSidebar() {
      if (panelUi.pinned) {
        return panelUi;
      }
      return updatePanelUi({ open: false });
    }

    function clampWidth(width) {
      const numericWidth = Number(width);

      if (!Number.isFinite(numericWidth)) {
        return panelUi.width;
      }
      return Math.min(PANEL_UI_WIDTH.max, Math.max(PANEL_UI_WIDTH.min, Math.round(numericWidth)));
    }

    function getVisibleDrawerWidth() {
      if (drawer?.hidden || typeof windowRef.innerWidth !== "number") {
        return panelUi.width;
      }
      return clampWidth(windowRef.innerWidth - 64);
    }

    async function handleResizeTo(width) {
      return updatePanelUi({ width: clampWidth(width), open: true });
    }

    async function handleRememberVisibleWidth() {
      if (panelUi.open !== true && panelUi.pinned !== true) {
        return panelUi;
      }
      return updatePanelUi({ width: getVisibleDrawerWidth() });
    }

    function handleResizeStart(event) {
      event?.preventDefault?.();
      const startX = event?.clientX ?? 0;
      const startWidth = panelUi.width;

      const handleMove = (moveEvent) => {
        const nextWidth = clampWidth(startWidth + startX - (moveEvent?.clientX ?? startX));
        panelUi = { ...panelUi, width: nextWidth };
        if (drawer) {
          drawer.style.setProperty("--drawer-width", `${nextWidth}px`);
        }
      };

      const handleEnd = async () => {
        documentRef.removeEventListener("mousemove", handleMove);
        documentRef.removeEventListener("mouseup", handleEnd);
        await handleResizeTo(panelUi.width);
      };

      documentRef.addEventListener("mousemove", handleMove);
      documentRef.addEventListener("mouseup", handleEnd);
    }

    return Object.freeze({
      applyPanelUi,
      getPanelUi,
      handleCloseSidebar,
      handlePinSidebar,
      handleRememberVisibleWidth,
      handleResizeStart,
      handleResizeTo,
      openDrawer,
      showControlsMode,
      showWebsiteMode,
      updatePanelUi
    });
  }

  const panelDrawer = Object.freeze({ createPanelDrawer });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = panelDrawer;
  }

  root.SideBarPanelDrawer = panelDrawer;
})(globalThis);
