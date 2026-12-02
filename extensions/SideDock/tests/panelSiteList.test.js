const { createPanelSiteList } = require("../src/panelSiteList.js");

describe("panel site list", () => {
  let callbacks;
  let view;

  beforeEach(() => {
    document.body.innerHTML = `
      <ul id="site-list"></ul>
      <p id="empty-state"></p>
      <div id="selected-site-details"></div>
    `;
    callbacks = {
      onSelectSite: vi.fn(),
      onOpenSite: vi.fn(),
      onRemoveSite: vi.fn(),
      onChangeViewMode: vi.fn(),
      onReorder: vi.fn()
    };
    view = createPanelSiteList({ documentRef: document, ...callbacks });
  });

  test("renders the empty state and clears selected details", () => {
    expect(view.renderSites([], "missing")).toBe("");

    expect(document.getElementById("empty-state").hidden).toBe(false);
    expect(document.getElementById("selected-site-details").textContent).toContain("Select a saved site");
    expect(document.querySelectorAll("#site-list li")).toHaveLength(0);
  });

  test("renders a selected site and routes its actions through callbacks", () => {
    const site = {
      id: "saved-1",
      title: "Example",
      url: "https://example.com",
      iconUrl: "",
      viewMode: "default"
    };

    expect(view.renderSites([site], "saved-1")).toBe("saved-1");
    expect(document.querySelector("#site-list [aria-current='true']")).not.toBeNull();
    expect(document.getElementById("selected-site-details").textContent).toContain("Example");

    document.querySelector("#site-list button").click();
    document.querySelector(".site-list__button").click();
    document.querySelector(".site-list__button--danger").click();
    const viewMode = document.querySelector(".site-list__select");
    viewMode.value = "desktop";
    viewMode.dispatchEvent(new Event("change", { bubbles: true }));

    expect(callbacks.onSelectSite).toHaveBeenCalledWith(site);
    expect(callbacks.onOpenSite).toHaveBeenCalledWith(site);
    expect(callbacks.onRemoveSite).toHaveBeenCalledWith(site.id);
    expect(callbacks.onChangeViewMode).toHaveBeenCalledWith(site.id, "desktop");
  });

  test("sends drag-and-drop reorder intent to the panel composition module", () => {
    const sites = [
      { id: "first", title: "First", url: "https://first.example", iconUrl: "", viewMode: "default" },
      { id: "second", title: "Second", url: "https://second.example", iconUrl: "", viewMode: "default" }
    ];
    view.renderSites(sites);

    const firstItem = document.querySelector("[data-site-id='first']");
    const secondItem = document.querySelector("[data-site-id='second']");
    const dragStart = new Event("dragstart", { bubbles: true });
    Object.defineProperty(dragStart, "dataTransfer", {
      value: { setData: vi.fn(), getData: vi.fn(() => "first") }
    });
    firstItem.dispatchEvent(dragStart);

    const drop = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(drop, "dataTransfer", { value: dragStart.dataTransfer });
    secondItem.dispatchEvent(drop);

    expect(callbacks.onReorder).toHaveBeenCalledWith("first", "second");
  });
});
