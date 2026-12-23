// Build the prod app or the side-by-side dev app. Extra arguments go to
// electron-builder, including --publish never.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const channel = process.argv[2];
if (channel !== "dev" && channel !== "prod") {
  console.error(
    "Use: node scripts/build.js <prod|dev> [--dir] [electron-builder args]",
  );
  process.exit(1);
}

const rest = process.argv.slice(3);
const dir = rest.includes("--dir");
const forwarded = rest.filter((arg) => arg !== "--dir");
const args = [];
if (dir) args.push("--dir");
if (channel === "dev") {
  args.push(
    "--config.appId=app.opensky.desktop.dev",
    "--config.productName=Opensky Dev",
    "--config.extraMetadata.productName=Opensky Dev",
    "--config.extraMetadata.openskyChannel=dev",
    "--config.mac.extendInfo.CFBundleDisplayName=Opensky Dev",
    "--config.mac.extendInfo.CFBundleName=Opensky Dev",
    "--config.linux.executableName=opensky-dev",
    "--config.artifactName=Opensky-Dev-${version}-${os}-${arch}.${ext}",
    "--config.nsis.artifactName=Opensky-Dev-${version}-win-${arch}-Setup.exe",
  );
}
args.push(...forwarded);

const cli = path.join(
  path.dirname(require.resolve("electron-builder/package.json")),
  "cli.js",
);
const result = spawnSync(process.execPath, [cli, ...args], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
