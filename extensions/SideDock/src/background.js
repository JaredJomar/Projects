((root) => {
  if (!root.SideBarNavigationStrategy && typeof importScripts === "function") {
    importScripts("./constants.js", "./browserApi.js", "./urlValidator.js", "./siteStore.js", "./navigationStrategy.js");
  }

  const { configureDefaultPanel, navigateSidePanel, openInTab, resetPanelToList, shouldUseDirectPanel } =
    root.SideBarNavigationStrategy;
  const { getCommandsApi, getRuntimeApi, getSidePanelApi } = root.SideBarBrowserApi;
  const { listSites, readLastOpenedSiteId, rememberLastOpenedSite } = root.SideBarSiteStore;
  const RETURN_TO_RAIL_COMMAND = "return-to-rail";
  let startupRestore = Promise.resolve();
  let railRequested = false;

  function configurePanel() {
    const sidePanel = getSidePanelApi();

    return sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true })?.catch?.(() => undefined);
  }

  async function openSavedSite({ url, viewMode, siteId }) {
    const result = await navigateSidePanel(url, { viewMode, panelAlreadyOpen: true });
    if (result.ok) {
      await rememberLastOpenedSite(siteId);
    }
    return result;
  }

  async function restoreLastOpenedSite() {
    if (!shouldUseDirectPanel()) {
      return configureDefaultPanel();
    }
    const [siteId, sites] = await Promise.all([readLastOpenedSiteId(), listSites()]);
    if (railRequested) {
      return;
    }
    const site = sites.find((entry) => entry.id === siteId);
    return site ? navigateSidePanel(site.url, { panelAlreadyOpen: true }) : configureDefaultPanel();
  }

  function startRestore() {
    startupRestore = restoreLastOpenedSite().catch(() => undefined);
    return startupRestore;
  }

  function handleMessage(message, _sender, sendResponse) {
    if (!message || typeof message !== "object") {
      return false;
    }

    if (message.type === "navigate-side-panel") {
      navigateSidePanel(message.url).then(sendResponse, (error) => sendResponse({ ok: false, message: error.message }));
      return true;
    }

    if (message.type === "open-saved-site") {
      startupRestore.then(() => openSavedSite(message))
        .then(sendResponse, (error) => sendResponse({ ok: false, message: error.message }));
      return true;
    }

    if (message.type === "open-in-tab") {
      openInTab(message.url).then(sendResponse, (error) => sendResponse({ ok: false, message: error.message }));
      return true;
    }

    if (message.type === "reset-panel") {
      resetPanelToList().then(sendResponse, (error) => sendResponse({ ok: false, message: error.message }));
      return true;
    }

    return false;
  }

  function registerHandlers() {
    const commands = getCommandsApi();
    const runtime = getRuntimeApi();

    runtime?.onMessage?.addListener?.(handleMessage);
    runtime?.onInstalled?.addListener?.(startRestore);
    runtime?.onStartup?.addListener?.(startRestore);
    commands?.onCommand?.addListener?.((command, tab) => {
      if (command === RETURN_TO_RAIL_COMMAND) {
        railRequested = true;
        return resetPanelToList(tab?.windowId).catch(() => undefined);
      }

      return undefined;
    });
  }

  configurePanel();
  registerHandlers();

  root.SideBarBackground = { RETURN_TO_RAIL_COMMAND, configurePanel, handleMessage, registerHandlers };
})(globalThis);
