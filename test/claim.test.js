const test = require("node:test");
const assert = require("node:assert/strict");
const { claimFocus, mostlyOn } = require("../app/controls/claim");

const bounds = { x: 0, y: 0, width: 1000, height: 1000 };
const point = { x: 500, y: 500 };
const { signal } = new AbortController();

test("a window counts as on the shared screen when more than half of it is there", () => {
  assert.equal(
    mostlyOn({ x: 100, y: 100, width: 400, height: 400 }, bounds),
    true,
  );
  assert.equal(
    mostlyOn({ x: 800, y: 100, width: 400, height: 400 }, bounds),
    false,
  );
  assert.equal(mostlyOn(null, bounds), false);
});

test("claimFocus raises the window and waits until the shared screen has the keyboard", async () => {
  let away = true;
  const raised = [];
  const ok = await claimFocus({
    raise: async (at, area) => {
      raised.push([at, area]);
      away = false;
      return true;
    },
    otherScreen: async () => away,
    check: async () => {},
    delay: async () => {},
    signal,
    point,
    bounds,
  });
  assert.equal(ok, true);
  assert.deepEqual(raised, [[point, bounds]]);
});

test("claimFocus falls back when there is no window or the raise does not stick", async () => {
  const none = await claimFocus({
    raise: async () => false,
    otherScreen: async () => true,
    check: async () => {},
    delay: async () => {},
    signal,
    point,
    bounds,
  });
  assert.equal(none, false);
  const stuck = await claimFocus({
    raise: async () => true,
    otherScreen: async () => true,
    check: async () => {},
    delay: async () => {},
    signal,
    point,
    bounds,
  });
  assert.equal(stuck, false);
  const missing = await claimFocus({
    otherScreen: async () => false,
    check: async () => {},
    delay: async () => {},
    signal,
    point,
    bounds,
  });
  assert.equal(missing, false);
});

test("claimFocus still stops when the person takes control", async () => {
  await assert.rejects(
    claimFocus({
      raise: async () => {
        throw Error("Paused · You took control");
      },
      otherScreen: async () => true,
      check: async () => {},
      delay: async () => {},
      signal,
      point,
      bounds,
    }),
    /You took control/,
  );
  let raised = false;
  await assert.rejects(
    claimFocus({
      raise: async () => {
        raised = true;
        return true;
      },
      otherScreen: async () => false,
      check: async () => {
        throw Error("Paused · You took control");
      },
      delay: async () => {},
      signal,
      point,
      bounds,
    }),
    /You took control/,
  );
  assert.equal(raised, false);
});
