const assert = require("node:assert/strict");
const test = require("node:test");
const navigation = require("../navigation.js");

const validView = (view) => ["home", "tasks", "quality"].includes(view);

function createHistory(initialState = null) {
  const calls = [];
  return {
    state: initialState,
    calls,
    replaceState(state, title, href) {
      calls.push(["replace", state, title, href]);
      this.state = state;
    },
    pushState(state, title, href) {
      calls.push(["push", state, title, href]);
      this.state = state;
    },
  };
}

test("initializes a boundary and a guard only once", () => {
  const history = createHistory();

  assert.equal(navigation.initializeHistory(history, "/workbench"), true);
  assert.deepEqual(history.calls.map(([method]) => method), ["replace", "push"]);
  assert.equal(history.calls[0][1].boundary, true);
  assert.equal(history.calls[1][1].guard, true);
  assert.equal(navigation.initializeHistory(history, "/workbench"), false);
  assert.equal(history.calls.length, 2);
});

test("an entry from outside the workbench is replaced by a guard", () => {
  const current = navigation.createEntry("tasks", "tasks", "home", { focusDepth: 1 });
  const transition = navigation.planPopState(null, current, validView);

  assert.equal(transition.boundary, false);
  assert.deepEqual(transition.push, transition.restore);
  assert.equal(transition.restore.view, "tasks");
  assert.equal(transition.restore.focusedView, "tasks");
  assert.equal(transition.restore.focusDepth, 1);
  assert.equal(transition.restore.guard, true);
});

test("the home boundary is restored and followed by a guard", () => {
  const boundary = navigation.createEntry("home", null, null, { boundary: true });
  const transition = navigation.planPopState(boundary, navigation.createEntry("quality", "quality", "home"), validView);
  const guard = navigation.boundaryGuard(transition.restore, validView);

  assert.equal(transition.boundary, true);
  assert.equal(transition.push, null);
  assert.equal(transition.restore.view, "home");
  assert.equal(guard.view, "home");
  assert.equal(guard.guard, true);
  assert.equal(guard.boundary, undefined);
});

test("unknown views and focused views are normalized to safe routes", () => {
  const entry = navigation.createEntry("unknown", "removed-module", "quality", {
    focusDepth: "3",
    boundary: true,
  });
  const normalized = navigation.normalizeEntry(entry, validView);

  assert.equal(normalized.view, "home");
  assert.equal(normalized.focusedView, null);
  assert.equal(normalized.focusOrigin, "quality");
  assert.equal(normalized.focusDepth, 3);
  assert.equal(normalized.boundary, true);
});

test("closing a module returns to its origin using the saved focus depth", () => {
  assert.equal(navigation.historySteps({ focusDepth: "4" }), 4);
  assert.equal(navigation.historySteps({}, 2), 2);
  assert.equal(navigation.historySteps({ focusDepth: 0 }, 0), 1);
});
