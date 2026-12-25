import { beforeEach, expect, test } from "bun:test";
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import resumeAllProjects from "../src/index.ts";

/** Minimal stand-ins for the OMP internals the extension touches. */
function createHost(options: { role?: string; onAction?: ((act: string) => void) | null } = {}) {
	const actions: string[] = [];
	const warnings: string[] = [];
	const onAction = options.onAction === undefined ? (act: string) => void actions.push(act) : options.onAction;
	const picker = {
		props: () => ({ role: options.role ?? "omp.picker.sessions" }),
		children: () => [],
		handlers: onAction ? { onAction } : {},
	};
	const handle = { node: { props: () => ({}), children: () => [picker] } };

	class InteractiveMode {
		shell: { overlays?: { show(): typeof handle } } = { overlays: { show: () => handle } };
		async showSessionSelector(_source?: string) {
			await Promise.resolve();
			return this.shell.overlays?.show();
		}
	}

	const pi = {
		pi: { InteractiveMode },
		logger: { warn: (message: string) => void warnings.push(message) },
	} as unknown as ExtensionAPI; // Only the members the extension reads.
	return { InteractiveMode, actions, handle, pi, warnings };
}

let host: ReturnType<typeof createHost>;
beforeEach(() => {
	host = createHost();
});

test("switches the picker to all projects once per open", async () => {
	resumeAllProjects(host.pi);
	const mode = new host.InteractiveMode();
	expect(await mode.showSessionSelector()).toBe(host.handle);
	expect(host.actions).toEqual(["scope"]);
	await mode.showSessionSelector();
	expect(host.actions).toEqual(["scope", "scope"]);
	expect(host.warnings).toEqual([]);
});

test("loading twice does not toggle twice", async () => {
	resumeAllProjects(host.pi);
	resumeAllProjects(host.pi);
	await new host.InteractiveMode().showSessionSelector();
	expect(host.actions).toEqual(["scope"]);
});

test("leaves import pickers alone", async () => {
	resumeAllProjects(host.pi);
	await new host.InteractiveMode().showSessionSelector("claude");
	expect(host.actions).toEqual([]);
});

test("ignores other overlays", async () => {
	host = createHost({ role: "omp.picker.models" });
	resumeAllProjects(host.pi);
	await new host.InteractiveMode().showSessionSelector();
	expect(host.actions).toEqual([]);
});

test("still opens the picker when its action handler is missing or throws", async () => {
	const failing = () => {
		throw new Error("changed");
	};
	for (const onAction of [null, failing]) {
		host = createHost({ onAction });
		resumeAllProjects(host.pi);
		expect(await new host.InteractiveMode().showSessionSelector()).toBe(host.handle);
		expect(host.warnings).toHaveLength(1);
	}
});

test("does nothing but warn when OMP's internals are not there", async () => {
	const mode = new host.InteractiveMode();
	mode.shell = {};
	resumeAllProjects(host.pi);
	await mode.showSessionSelector();
	expect(host.warnings).toHaveLength(1);

	const warnings: string[] = [];
	const bare = { pi: {}, logger: { warn: (m: string) => void warnings.push(m) } } as unknown as ExtensionAPI;
	resumeAllProjects(bare);
	expect(warnings).toHaveLength(1);
});
