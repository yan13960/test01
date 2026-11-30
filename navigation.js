(function (root, factory) {
  const helpers = factory();
  if (typeof module === "object" && module.exports) module.exports = helpers;
  else root.WeavingNavigation = helpers;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const KEY = "__weavingCloudWorkbench";

  function isEntry(entry) {
    return Boolean(entry && entry[KEY] === 1);
  }

  function createEntry(view, focusedView, focusOrigin, flags = {}) {
    const focused = focusedView || null;
    return {
      [KEY]: 1,
      view: view || "home",
      focusedView: focused,
      focusOrigin: focusOrigin || null,
      focusDepth: focused ? 1 : 0,
      ...flags,
    };
  }

  function normalizeEntry(entry, isValidView, fallback = "home") {
    const source = isEntry(entry) ? entry : {};
    const valid = (view) => Boolean(view && isValidView(view));
    const focusedView = valid(source.focusedView) ? source.focusedView : null;
    return {
      [KEY]: 1,
      view: valid(source.view) ? source.view : fallback,
      focusedView,
      focusOrigin: valid(source.focusOrigin) ? source.focusOrigin : null,
      focusDepth: Math.max(0, Number(source.focusDepth) || 0),
      ...(source.boundary ? { boundary: true } : {}),
      ...(source.guard ? { guard: true } : {}),
    };
  }

  function createGuard(entry, isValidView, fallback = "home") {
    const normalized = normalizeEntry(entry, isValidView, fallback);
    return createEntry(normalized.view, normalized.focusedView, normalized.focusOrigin, {
      focusDepth: normalized.focusDepth,
      guard: true,
    });
  }

  function initializeHistory(history, href) {
    if (isEntry(history.state)) return false;
    history.replaceState(createEntry("home", null, null, { boundary: true }), "", href);
    history.pushState(createEntry("home", null, null, { guard: true }), "", href);
    return true;
  }

  function planPopState(entry, currentEntry, isValidView, fallback = "home") {
    if (!isEntry(entry)) {
      const guard = createGuard(currentEntry, isValidView, fallback);
      return { restore: guard, push: guard, boundary: false };
    }
    const restore = normalizeEntry(entry, isValidView, fallback);
    return { restore, push: null, boundary: Boolean(restore.boundary) };
  }

  function boundaryGuard(entry, isValidView, fallback = "home") {
    return createGuard(entry, isValidView, fallback);
  }

  function historySteps(entry, fallbackDepth = 1) {
    return Math.max(1, Number(entry?.focusDepth) || Number(fallbackDepth) || 1);
  }

  return {
    KEY,
    isEntry,
    createEntry,
    normalizeEntry,
    createGuard,
    initializeHistory,
    planPopState,
    boundaryGuard,
    historySteps,
  };
});
