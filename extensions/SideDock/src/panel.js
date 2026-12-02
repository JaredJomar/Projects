((root) => {
  const panelConstants = root.SideBarConstants ?? require("./constants.js");
  const defaultBrowserApi = root.SideBarBrowserApi ?? require("./browserApi.js");
  const defaultSiteStore = root.SideBarSiteStore ?? require("./siteStore.js");
  const defaultNavigationStrategy = root.SideBarNavigationStrategy ?? require("./navigationStrategy.js");
  const defaultPanelSiteList = root.SideBarPanelSiteList ?? require("./panelSiteList.js");
  const defaultPanelDrawer = root.SideBarPanelDrawer ?? require("./panelDrawer.js");

  const EMPTY_STATE_TEXT = defaultPanelSiteList.EMPTY_STATE_TEXT;
  const { DEFAULT_SETTINGS, DEFAULT_SITE_VIEW_MODE, VIEW_MODES } = panelConstants;

  function getInitialSiteList() {
    return panelConstants.INITIAL_SITE_LIST;
  }

  function createPanelApp(options = {}) {
    const documentRef = options.documentRef ?? globalThis.document;
    const windowRef = options.windowRef ?? globalThis;
    const browserApi = options.browserApi ?? defaultBrowserApi;
    const siteStore = options.siteStore ?? defaultSiteStore;
    const navigationStrategy = options.navigationStrategy ?? defaultNavigationStrategy;
    const panelRoot = documentRef.getElementById("list-panel");
    const drawer = documentRef.getElementById("panel-drawer");
    const list = documentRef.getElementById("site-list");
    const emptyState = documentRef.getElementById("empty-state");
    const selectedSiteDetails = documentRef.getElementById("selected-site-details");
    const status = documentRef.getElementById("panel-status");
    const websiteView = documentRef.getElementById("website-view");
    const websiteFrame = documentRef.getElementById("website-frame");
    const addCurrentSiteButton = documentRef.getElementById("add-current-site");
    const railSettingsButton = documentRef.getElementById("rail-settings");
    const closeSidebarButton = documentRef.getElementById("close-sidebar");
    const globalViewModeSelect = documentRef.getElementById("global-view-mode");
    const pinSidebarButton = documentRef.getElementById("pin-sidebar");
    const resizeHandle = documentRef.getElementById("panel-resize-handle");
    let currentSettings = DEFAULT_SETTINGS;
    let currentSites = [];
    let selectedSiteId = "";

    function setStatus(message, tone = "neutral") {
      if (!status) {
        return;
      }
      status.textContent = message;
      status.dataset.tone = tone;
    }

    const drawerController = defaultPanelDrawer.createPanelDrawer({
      documentRef,
      windowRef,
      siteStore,
      panelRoot,
      drawer,
      websiteView,
      websiteFrame,
      pinSidebarButton,
      getSelectedSiteId: () => selectedSiteId,
      onSelectedSiteId: (siteId) => {
        selectedSiteId = siteId;
      }
    });

    const siteListView = defaultPanelSiteList.createPanelSiteList({
      documentRef,
      list,
      emptyState,
      selectedSiteDetails,
      onSelectSite: handleSelectSite,
      onOpenSite: handleOpenSite,
      onRemoveSite: handleRemoveSite,
      onChangeViewMode: handleSiteViewModeChange,
      onReorder: handleReorderSites
    });

    function renderSettings(settings) {
      currentSettings = settings ?? DEFAULT_SETTINGS;
      if (globalViewModeSelect) {
        globalViewModeSelect.value = currentSettings.globalViewMode || VIEW_MODES.mobile;
      }
    }

    function renderSites(sites) {
      currentSites = sites;
      selectedSiteId = siteListView.renderSites(sites, selectedSiteId);
      if (sites.length === 0) {
        drawerController.showControlsMode();
      }
    }

    async function refreshSites() {
      const [sites, settings] = await Promise.all([siteStore.listSites(), siteStore.readSettings()]);
      renderSettings(settings);
      renderSites(sites);
      return sites;
    }

    async function handleRemoveSite(siteId) {
      await siteStore.removeSite(siteId);
      setStatus("Site removed.", "success");
      await refreshSites();
    }

    async function handleOpenSite(site) {
      const viewMode = siteStore.resolveSiteViewMode(site, currentSettings);
      const result = await navigationStrategy.navigateSidePanel(site.url, { viewMode });

      if (result?.ok === false) {
        setStatus(result.message || "Unable to open this site from the sidebar.", "error");
        return result;
      }

      setStatus("Opening site from the sidebar.", "success");
      return result;
    }

    async function handleSelectSite(site) {
      selectedSiteId = site.id;
      renderSites(currentSites);
      await drawerController.updatePanelUi({ open: true, selectedSiteId: site.id });
      await handleOpenSite(site);
    }

    async function handleReorderSites(sourceSiteId, targetSiteId) {
      if (!sourceSiteId || !targetSiteId || sourceSiteId === targetSiteId) {
        return currentSites;
      }

      const orderedSiteIds = currentSites.map((site) => site.id);
      const sourceIndex = orderedSiteIds.indexOf(sourceSiteId);
      const targetIndex = orderedSiteIds.indexOf(targetSiteId);

      if (sourceIndex === -1 || targetIndex === -1) {
        return currentSites;
      }

      orderedSiteIds.splice(sourceIndex, 1);
      orderedSiteIds.splice(targetIndex, 0, sourceSiteId);
      const reorderedSites = await siteStore.reorderSites(orderedSiteIds);
      renderSites(reorderedSites);
      return reorderedSites;
    }

    async function handleAddCurrentSite() {
      try {
        const activeTab = await browserApi.getActiveTab();
        if (!activeTab?.url) {
          throw new Error("Current tab URL is unavailable.");
        }

        const site = await siteStore.addSite({
          url: activeTab.url,
          title: activeTab.title || "",
          iconUrl: activeTab.favIconUrl || "",
          viewMode: DEFAULT_SITE_VIEW_MODE
        });
        selectedSiteId = site.id;
        setStatus("Current page added.", "success");
        await drawerController.updatePanelUi({ open: false, selectedSiteId: site.id });
        await refreshSites();
      } catch (error) {
        setStatus(error.message || "Unable to add the current page.", "error");
      }
    }

    async function handleGlobalViewModeChange() {
      try {
        const settings = await siteStore.updateGlobalViewMode(globalViewModeSelect.value);
        renderSettings(settings);
        setStatus("Default display preference saved.", "success");
      } catch (error) {
        setStatus(error.message || "Unable to save display preference.", "error");
      }
    }

    async function handleSiteViewModeChange(siteId, viewMode) {
      try {
        await siteStore.updateSiteViewMode(siteId, viewMode);
        setStatus("Site display preference saved.", "success");
        await refreshSites();
      } catch (error) {
        setStatus(error.message || "Unable to save site display preference.", "error");
      }
    }

    function handleKeyDown(event) {
      return undefined;
    }

    async function init() {
      const panelUi = await siteStore.readPanelUiSettings();
      drawerController.applyPanelUi({ ...panelUi, open: true, pinned: false });
      addCurrentSiteButton?.addEventListener("click", handleAddCurrentSite);
      railSettingsButton?.addEventListener("click", drawerController.openDrawer);
      closeSidebarButton?.addEventListener("click", drawerController.handleCloseSidebar);
      documentRef.addEventListener?.("keydown", handleKeyDown);
      globalViewModeSelect?.addEventListener("change", handleGlobalViewModeChange);
      pinSidebarButton?.addEventListener("click", drawerController.handlePinSidebar);
      resizeHandle?.addEventListener("mousedown", drawerController.handleResizeStart);
      windowRef.addEventListener?.("resize", drawerController.handleRememberVisibleWidth);
      await refreshSites();
    }

    return Object.freeze({
      init,
      refreshSites,
      renderSites,
      handleAddCurrentSite,
      handleGlobalViewModeChange,
      handleCloseSidebar: drawerController.handleCloseSidebar,
      handleKeyDown,
      handlePinSidebar: drawerController.handlePinSidebar,
      handleRememberVisibleWidth: drawerController.handleRememberVisibleWidth,
      handleReorderSites,
      handleResizeTo: drawerController.handleResizeTo,
      handleSiteViewModeChange,
      handleRemoveSite,
      handleOpenSite,
      setStatus
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { EMPTY_STATE_TEXT, createPanelApp, getInitialSiteList };
  } else {
    const fallbackModule = root.SideBarFallbackPanel;
    const isFallback = fallbackModule?.isFallbackRequest?.(root.location) ?? false;

    if (isFallback) {
      fallbackModule.createFallbackPanelApp().init();
    } else {
      createPanelApp().init();
    }
  }

  root.SideBarPanel = { EMPTY_STATE_TEXT, createPanelApp, getInitialSiteList };
})(globalThis);
