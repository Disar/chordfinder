---
description: Update the README, commit, bump the version tag and push (-k reuses the previous tag)
argument-hint: [-k] [patch|minor|major|X.Y.Z]
allowed-tools: Bash(git:*), Bash(npm test:*), Bash(cargo update:*), Bash(gh release:*), Read, Edit, Write, Glob, Grep
---

Publish the current work of this repository. The user asked for this by running
the command, so committing and pushing is approved for this run.

Arguments: $ARGUMENTS

- `-k`: keep the previous tag — move it to the new commit instead of making a new one.
- `patch` | `minor` | `major` | `X.Y.Z`: how to bump (ignored with `-k`). Default: `minor`.

## 1. Check

- `git status` and `git diff` (staged and unstaged): note what changed since the last tag
  (`git describe --tags --abbrev=0`, then `git log <tag>..HEAD --oneline`).
  If there is nothing new since the last tag and the tree is clean, say so and stop.
- Run `npm test`. If it fails, stop and show the failures — publish nothing.
- Never commit files that look like secrets (`.env`, credentials, `.claude/settings.local.json`).

## 2. Update the README

Read `README.md` and bring its feature bullets in line with the changes since the last tag
(uncommitted ones included). Keep its style: one-line bullets, concise, ♭/♯ in names, no
changelog section. Only add or change what a user would notice; if nothing user-facing changed,
leave it. Don't touch screenshots (mention in the summary if one is now out of date).

## 3. Commit

Stage the changes (README included) and commit them with a message in the style of
`git log` here: a short imperative subject (e.g. "Add a piano view, a count-in toggle and …"),
optional wrapped body. If the work is clearly several unrelated changes, split it into a few
commits. Skip this if there is nothing to commit.

## 4. Tag

**Without `-k`:**
1. Current version = `version` in `tauri.conf.json` (CI requires the tag to match it).
   Compute the new one from the argument.
2. Set it in `tauri.conf.json` and the `[package]` `version` in `Cargo.toml`, then refresh the
   lock with `cargo update -w --offline` (only the chordfinder entry in `Cargo.lock` should change).
3. Commit those three files as `Release X.Y.Z` with a one- or two-sentence body summing up the
   release's user-facing changes (see `git show v0.8.0`).
4. `git tag vX.Y.Z` (check the tag doesn't already exist).

**With `-k`:**
1. Tag = `git describe --tags --abbrev=0`. Its version must still equal `tauri.conf.json`'s;
   no version bump, no Release commit.
2. Move it: `git tag -f <tag>` on HEAD.

## 5. Push

- `git push origin main` (if rejected, stop and report — never force-push the branch).
- New tag: `git push origin vX.Y.Z`.
- `-k`: `git push -f origin <tag>`. The CI release job then runs again; if
  `gh release view <tag>` shows an existing draft, mention that the new build's assets go to
  it (or a second draft may appear), so the user can check the Releases page.

## 6. Report

A short summary: commits made, README changes, the tag (new or moved) and that CI builds the
draft release from it: https://github.com/Disar/chordfinder/actions
