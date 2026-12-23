const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { PROD, DEV, fromPackage, apply } = require("../app/channel");
const pkg = require("../package.json");

test("the source tree and prod package keep the installed Opensky identity", () => {
  assert.equal(pkg.productName, "Opensky");
  assert.equal(pkg.build.appId, "app.opensky.desktop");
  assert.equal(pkg.openskyChannel, undefined);
  assert.deepEqual(fromPackage(pkg), PROD);
  assert.deepEqual(fromPackage({ productName: "Opensky" }), PROD);
});

test("a packaged dev build is Opensky Dev with its own ID and settings folder", () => {
  assert.deepEqual(
    fromPackage({
      productName: "Opensky Dev",
      openskyChannel: "dev",
    }),
    DEV,
  );
  const calls = [];
  const app = {
    setName: (name) => calls.push(["setName", name]),
    getPath: (name) => {
      assert.equal(name, "appData");
      return "/Users/johnny/Library/Application Support";
    },
    setPath: (name, value) => calls.push(["setPath", name, value]),
  };
  assert.equal(apply(app, { openskyChannel: "dev" }), DEV);
  assert.deepEqual(calls, [
    ["setName", "Opensky Dev"],
    [
      "setPath",
      "userData",
      path.join("/Users/johnny/Library/Application Support", "Opensky Dev"),
    ],
  ]);
});

test("prod apply leaves Electron’s default name and settings folder alone", () => {
  const app = {
    setName: () => {
      throw Error("prod must keep the current app name");
    },
    getPath: () => {
      throw Error("prod must keep the current settings folder");
    },
    setPath: () => {
      throw Error("prod must keep the current settings folder");
    },
  };
  assert.equal(apply(app, pkg), PROD);
});

test("prod packaging publishes updates from this fork", () => {
  assert.equal(
    pkg.build.publish.url,
    "https://github.com/johnnypr/opensky/releases/latest/download/",
  );
  assert.equal(
    pkg.repository.url,
    "git+https://github.com/saadkamal/opensky.git",
  );
});

test("dev and prod builds are packed as separate apps", () => {
  assert.match(pkg.scripts.pack, /scripts\/build\.js dev --dir/);
  assert.match(pkg.scripts["dist:dev"], /scripts\/build\.js dev/);
  assert.match(pkg.scripts.dist, /scripts\/build\.js prod/);
  assert.match(pkg.scripts["pack:prod"], /scripts\/build\.js prod --dir/);
  const build = require("node:fs").readFileSync(
    require("node:path").join(__dirname, "../scripts/build.js"),
    "utf8",
  );
  assert.match(build, /app\.opensky\.desktop\.dev/);
  assert.match(build, /Opensky Dev/);
  assert.match(build, /openskyChannel=dev/);
});
