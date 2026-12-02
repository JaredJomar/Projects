const { createPanelDrawer } = require("../src/panelDrawer.js");

describe("panel drawer", () => {
  let state;
  let siteStore;
  let drawer;
  let selectedSiteId;

  beforeEach(() => {
    document.body.innerHTML = `
      <main id="list-panel"></main>
      <section id="panel-drawer" hidden>
        <button id="pin-sidebar"></button>
      </section>
      <section id="website-view" hidden></section>
      <iframe id="website-frame"></iframe>
    `;
    state = { open: false, pinned: false, selectedSiteId: "", width: 360 };
    siteStore = {
      updatePanelUiSettings: vi.fn(async (partial) => {
        state = { ...state, ...partial, open: partial.pinned === true ? true : (partial.open ?? state.open) };
        return state;
      }),
      resolveSiteViewMode: vi.fn(() => "desktop")
    };
    drawer = createPanelDrawer({
      documentRef: document,
      windowRef: window,
      siteStore,
      onSelectedSiteId: (value) => {
        selectedSiteId = value;
      }
    });
  });

  test("owns drawer state transitions and respects a pinned drawer", async () => {
    drawer.applyPanelUi({ ...state, selectedSiteId: "saved-1" });
    expect(selectedSiteId).toBe("saved-1");

    await drawer.openDrawer();
    expect(document.getElementById("panel-drawer").hidden).toBe(false);
    expect(document.getElementById("panel-drawer").dataset.mode).toBe("controls");

    await drawer.handlePinSidebar();
    expect(document.getElementById("pin-sidebar").getAttribute("aria-pressed")).toBe("true");
    await drawer.handleCloseSidebar();
    expect(document.getElementById("panel-drawer").hidden).toBe(false);

    await drawer.handlePinSidebar();
    await drawer.handleCloseSidebar();
    expect(document.getElementById("panel-drawer").hidden).toBe(true);
  });

  test("clamps and persists drawer width through the store", async () => {
    drawer.applyPanelUi(state);

    await drawer.handleResizeTo(900);
    expect(siteStore.updatePanelUiSettings).toHaveBeenCalledWith({ width: 640, open: true });
    expect(drawer.getPanelUi().width).toBe(640);
    expect(document.getElementById("panel-drawer").style.getPropertyValue("--drawer-width")).toBe("640px");
  });

  test("switches to controls and website display modes", () => {
    const websiteView = document.getElementById("website-view");
    const websiteFrame = document.getElementById("website-frame");
    const site = { url: "https://example.com" };

    drawer.showWebsiteMode(site, { globalViewMode: "desktop" });
    expect(document.getElementById("panel-drawer").dataset.mode).toBe("website");
    expect(websiteView.hidden).toBe(false);
    expect(websiteFrame.src).toBe("https://example.com/");
    expect(websiteFrame.dataset.viewMode).toBe("desktop");

    drawer.showControlsMode();
    expect(websiteView.hidden).toBe(true);
  });
});
