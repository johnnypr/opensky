const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseArgs, promote } = require("../scripts/promote-dev-to-prod");

function git(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (result.status !== 0)
    throw Error(result.stderr || result.stdout || "git failed");
  return (result.stdout || "").trim();
}

function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "opensky-promote-"));
  const remote = path.join(root, "remote.git");
  const local = path.join(root, "local");
  fs.mkdirSync(local);
  git(root, ["init", "--bare", remote]);
  git(local, ["init"]);
  git(local, ["config", "user.name", "Johnny Pérez"]);
  git(local, ["config", "user.email", "johnny@example.test"]);
  fs.writeFileSync(path.join(local, "README"), "prod\n");
  git(local, ["add", "README"]);
  git(local, ["commit", "-m", "Start prod"]);
  git(local, ["branch", "-M", "main"]);
  git(local, ["checkout", "-b", "dev"]);
  fs.writeFileSync(path.join(local, "README"), "dev\n");
  git(local, ["add", "README"]);
  git(local, ["commit", "-m", "Work on dev"]);
  git(local, ["remote", "add", "origin", remote]);
  git(local, ["push", "-u", "origin", "main", "dev"]);
  git(local, ["checkout", "main"]);
  return { root, local };
}

test("promotion arguments stay explicit", () => {
  assert.deepEqual(parseArgs([]), { push: false, help: false });
  assert.deepEqual(parseArgs(["--push"]), { push: true, help: false });
  assert.throws(() => parseArgs(["--force"]), /Unknown argument/);
  assert.throws(() => parseArgs(["--rebase"]), /Unknown argument/);
});

test("promotion refuses a dirty tree and failed tests", () => {
  const { root, local } = repo();
  try {
    fs.writeFileSync(path.join(local, "scratch"), "nope\n");
    assert.throws(
      () =>
        promote({
          cwd: local,
          testCommand: ["node", "-e", "process.exit(0)"],
        }),
      /local changes/,
    );
    fs.rmSync(path.join(local, "scratch"));
    const before = git(local, ["rev-parse", "main"]);
    assert.throws(
      () =>
        promote({
          cwd: local,
          testCommand: ["node", "-e", "process.exit(1)"],
        }),
      /failed/,
    );
    assert.equal(git(local, ["rev-parse", "main"]), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("promotion merges tested dev into main without rewriting history", () => {
  const { root, local } = repo();
  try {
    const prod = git(local, ["rev-parse", "main"]);
    const dev = git(local, ["rev-parse", "dev"]);
    const result = promote({
      cwd: local,
      testCommand: ["node", "-e", "process.exit(0)"],
    });
    assert.equal(result.pushed, false);
    const parents = git(local, ["rev-list", "--parents", "-n", "1", "main"]);
    assert.equal(parents.split(" ").length, 3);
    git(local, ["merge-base", "--is-ancestor", prod, "main"]);
    git(local, ["merge-base", "--is-ancestor", dev, "main"]);
    assert.equal(git(local, ["rev-parse", "origin/main"]), prod);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("promotion pushes main only when asked", () => {
  const { root, local } = repo();
  try {
    promote({
      cwd: local,
      push: true,
      testCommand: ["node", "-e", "process.exit(0)"],
    });
    assert.equal(
      git(local, ["rev-parse", "origin/main"]),
      git(local, ["rev-parse", "main"]),
    );
    git(local, ["merge-base", "--is-ancestor", "origin/dev", "origin/main"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
