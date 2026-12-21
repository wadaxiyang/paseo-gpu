# Contributing

Paseo GPU is a TypeScript plugin for Paseo 0.11.0 and newer, including beta releases after 0.11.0. Its React Native client shows readings from a Node.js daemon component on macOS or Linux. Report unavailable readings explicitly.

## Development setup

Use **Node.js 22.12.0 or newer** and npm. From the repository root:

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run check        # typecheck, then the full test suite
```

Parser tests use captures and targeted samples of kernel and command output.
The live suites exercise the collectors on macOS and Linux, including a TCP
listener the test opens and closes. Cleanup checks only produce a plan, and
process termination tests assert refusals. Install `iproute2` on Linux so the
live port test can use `ss`.

The development SDK is pinned to 0.20.0. Verify the plugin in Paseo 0.21.5 when changing client integrations.

Typechecking runs TypeScript 7, the native compiler. Its npm package ships no `tsserver` and no `lib` files, so an editor set to use the workspace's TypeScript shows no types; let the editor use its bundled TypeScript. `@types/node` stays at the major of the oldest Node.js in the CI matrix, 22, so typechecking catches an API that Node lacks, and Dependabot leaves its majors alone. `vite` is a direct development dependency because Vitest 5 requires it as a peer, and the `--legacy-peer-deps` install in CI skips peers under npm 11 (Node 24).

Server and client code must not import `@getpaseo/client` or `@getpaseo/protocol` directly, even for types: they are development dependencies and are absent from an npm installation.

## Packaging

Run `npm run build` to prepare and verify the local installation package. Keep `package.json`, `package-lock.json` and `CHANGELOG.md` in sync. The original project's npm publishing configuration belongs to its maintainer.

## Live validation

Run the checks, then reload the plugin rather than restarting the daemon:

```sh
paseo plugin reload paseo-gpu
paseo plugin ls          # expect: running
paseo plugin logs paseo-gpu
```

`running` covers the daemon half only. The app checks its own version before it runs the client half, so check the screen, the sidebar item and the pill in the app as well, in light and dark themes and on a compact window. Report automated checks separately from what you saw in the app.

## Paseo compatibility

The daily [compatibility workflow](.github/workflows/paseo-compat.yml) tests npm's stable Paseo release on macOS and Linux. It checks both manifest ranges, runs type checks and tests with that SDK, then starts an isolated loopback daemon and waits for the plugin to load. For a local run use a disposable checkout. Run `npm ci --ignore-scripts`, `npm run build --if-present`, then `node scripts/paseo-compat.mjs`. This replaces the checkout's installed SDK without changing the lockfile.
