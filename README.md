# omp-resume-all-projects

An [Oh My Pi](https://github.com/can1357/oh-my-pi) (OMP) extension that makes `/resume` open on **All projects** instead of the current folder.

OMP's session picker always starts with only the current folder's sessions, and there is no setting to change that. If you work across several folders, you end up pressing Tab or clicking **All projects** every time. This extension does it for you.

## Install

```sh
omp plugin install github:poog26/omp-resume-all-projects
```

Then restart OMP, or run `/reload` in a session that is already open. There is nothing to configure.

<details>
<summary>Install by hand instead</summary>

Save [`src/index.ts`](src/index.ts) as `~/.omp/agent/extensions/resume-all-projects.ts`, then restart OMP or run `/reload`. Use one method or the other, not both.

</details>

## Use

Run `/resume` as usual. To see only the current folder's sessions, press Tab or click **This folder**.

## Limitations

- **`omp --resume` from a shell** still opens on the current folder. That picker runs before OMP loads extensions.
- **After you delete the current session with a slash command**, the picker OMP reopens starts on the current folder.
- **Import pickers** (`/resume @claude`, `@codex`, `@agy`) are left unchanged on purpose.

## Compatibility

Tested with OMP 19.8.14 on Windows, in the terminal interface. Nothing in it is specific to Windows.

OMP has no public API for this, so the extension relies on internals that an update could change. It checks for each one before using it. If something has moved, `/resume` should open on the current folder as it normally does, and a warning starting with `resume-all-projects` goes to the log in `~/.omp/logs`. If that happens, please [open an issue](https://github.com/poog26/omp-resume-all-projects/issues) with your `omp --version`.

## How it works

The extension wraps the method that opens the session picker. When the picker appears, it triggers the picker's own scope action once, which is the same thing the **All projects** button does. It does not modify OMP's files or read your sessions, and it makes no network requests.

## Uninstall

```sh
omp plugin uninstall omp-resume-all-projects
```

If you installed it by hand, delete the file instead.

## Development

Requires [Bun](https://bun.sh).

```sh
bun install
bun test
bun run typecheck
```

To try a local checkout, run `omp -e ./src/index.ts`.

## License

[MIT](LICENSE)
