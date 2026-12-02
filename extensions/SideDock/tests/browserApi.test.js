const browserApi = require("../src/browserApi.js");

describe("browser API async adapter", () => {
  const originalChrome = globalThis.chrome;

  afterEach(() => {
    if (originalChrome === undefined) {
      delete globalThis.chrome;
    } else {
      globalThis.chrome = originalChrome;
    }
  });

  test("resolves callback-based Chrome methods", async () => {
    globalThis.chrome = { runtime: { lastError: undefined } };
    const method = vi.fn((value, callback) => callback(value.toUpperCase()));

    await expect(browserApi.callChromeMethod(method, null, ["side dock"])).resolves.toBe("SIDE DOCK");
    expect(method).toHaveBeenCalledTimes(1);
  });

  test("reads runtime.lastError from callback-based Chrome methods", async () => {
    globalThis.chrome = { runtime: { lastError: { message: "Chrome call failed" } } };
    const method = vi.fn((_value, callback) => callback(undefined));

    await expect(browserApi.callChromeMethod(method, null, ["value"])).rejects.toThrow("Chrome call failed");
  });

  test("supports Promise-based methods and normalizes rejected values", async () => {
    globalThis.chrome = { runtime: {} };

    await expect(browserApi.callChromeMethod(() => Promise.resolve("saved"), null)).resolves.toBe("saved");
    await expect(browserApi.callChromeMethod(() => Promise.reject({ message: "storage failed" }), null)).rejects.toThrow(
      "storage failed"
    );
  });
});
