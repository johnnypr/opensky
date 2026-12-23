const path = require("node:path");

// Prod keeps the installed app’s identity. Dev is a second app that can sit
// beside it, with its own name, ID and settings folder.
const PROD = {
  id: "prod",
  name: "Opensky",
  appId: "app.opensky.desktop",
  userDataName: "Opensky",
  linuxDesktop: "opensky.desktop",
  linuxExecutable: "opensky",
};

const DEV = {
  id: "dev",
  name: "Opensky Dev",
  appId: "app.opensky.desktop.dev",
  userDataName: "Opensky Dev",
  linuxDesktop: "opensky-dev.desktop",
  linuxExecutable: "opensky-dev",
};

function fromPackage(pkg) {
  if (pkg && (pkg.openskyChannel === "dev" || pkg.productName === DEV.name))
    return DEV;
  return PROD;
}

function current(pkg = require("../package.json")) {
  return fromPackage(pkg);
}

// Call this before the single-instance lock or any settings read. Prod is left
// alone so an existing install keeps the same folder.
function apply(app, pkg = require("../package.json")) {
  const channel = fromPackage(pkg);
  if (channel.id !== "dev") return channel;
  app.setName(channel.name);
  app.setPath(
    "userData",
    path.join(app.getPath("appData"), channel.userDataName),
  );
  return channel;
}

module.exports = { PROD, DEV, fromPackage, current, apply };
