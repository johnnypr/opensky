// Promote origin/dev onto origin/main after the tests pass. This never
// rewrites history, never force-pushes, and never runs unless someone asks.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: options.stdio ?? "pipe",
    cwd: options.cwd,
    env: options.env ?? process.env,
  });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    throw Error(
      command +
        " " +
        args.join(" ") +
        " failed" +
        (detail ? ":\n" + detail : ""),
    );
  }
  return (result.stdout || "").trim();
}

function git(args, options) {
  return run("git", args, options);
}

function parseArgs(argv) {
  const options = { push: false, help: false };
  for (const arg of argv) {
    if (arg === "--push") options.push = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw Error("Unknown argument: " + arg);
  }
  return options;
}

function help() {
  return [
    "Promote the tested dev branch to prod (main).",
    "",
    "  node scripts/promote-dev-to-prod.js",
    "  node scripts/promote-dev-to-prod.js --push",
    "",
    "The script fetches origin, runs the tests, then merges origin/dev into",
    "main with a merge commit. It does not rebase, reset, or force-push.",
    "Pass --push to update origin/main after the merge. Without --push, the",
    "merge stays on this computer so you can inspect it first.",
  ].join("\n");
}

function assertClean(cwd) {
  const status = git(["status", "--porcelain"], { cwd });
  if (status) throw Error("Commit or stash local changes before promoting.");
}

function isAncestor(cwd, maybeAncestor, rev) {
  const result = spawnSync(
    "git",
    ["merge-base", "--is-ancestor", maybeAncestor, rev],
    { cwd, encoding: "utf8" },
  );
  return result.status === 0;
}

function promote({
  cwd = process.cwd(),
  push = false,
  testCommand = ["npm", "run", "check"],
  remote = "origin",
} = {}) {
  git(["rev-parse", "--git-dir"], { cwd });
  assertClean(cwd);
  git(["fetch", remote, "main", "dev"], { cwd });
  const previous = git(["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
  const restore = () => {
    try {
      git(["merge", "--abort"], { cwd });
    } catch {
      // No merge was in progress.
    }
    if (previous && previous !== "HEAD") {
      try {
        git(["checkout", previous], { cwd });
      } catch {
        // Leave the checkout as it is if restore fails.
      }
    }
  };
  try {
    git(["checkout", "--detach", remote + "/dev"], { cwd });
    run(testCommand[0], testCommand.slice(1), { cwd, stdio: "inherit" });
    try {
      git(["checkout", "main"], { cwd });
    } catch {
      git(["checkout", "-b", "main", remote + "/main"], { cwd });
    }
    if (!isAncestor(cwd, remote + "/main", "main")) {
      if (!isAncestor(cwd, "main", remote + "/main"))
        throw Error(
          "Local main and origin/main have diverged. Merge origin/main first.",
        );
      git(["merge", "--ff-only", remote + "/main"], { cwd });
    }
    if (!isAncestor(cwd, remote + "/dev", "main"))
      git(
        [
          "merge",
          "--no-ff",
          "--no-edit",
          "-m",
          "Promote tested dev to prod",
          remote + "/dev",
        ],
        { cwd },
      );
    if (push) git(["push", remote, "main"], { cwd });
    return {
      previous,
      pushed: push,
      main: git(["rev-parse", "HEAD"], { cwd }),
    };
  } catch (error) {
    restore();
    throw error;
  }
}

if (require.main === module) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(help());
      process.exit(0);
    }
    const result = promote({ push: options.push });
    console.log(
      result.pushed
        ? "Promoted tested dev to origin/main."
        : "Merged tested dev into local main. Run again with --push to update origin/main.",
    );
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { parseArgs, help, promote, assertClean };
