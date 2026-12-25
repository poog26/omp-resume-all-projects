import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

/**
 * /resume opens on "All projects" instead of the current folder.
 *
 * OMP hardcodes the picker's starting scope and has no setting for it (checked
 * in 19.8.14). This lets the picker open normally, then fires its own "scope"
 * action once: exactly what clicking "All projects" (or pressing Tab) does.
 * The button and Tab still switch back to the current folder.
 *
 * Every internal it touches is checked first. If an update moves one, /resume
 * simply opens on the current folder again and a warning goes to the OMP log.
 *
 * Not covered: `omp --resume` from a shell, whose picker runs before extensions
 * load. The @claude/@codex/@agy import pickers are left alone.
 */
const ORIGINAL = Symbol.for("omp-resume-all-projects.original");
const ARMED = Symbol.for("omp-resume-all-projects.armed");
const PICKER_ROLE = "omp.picker.sessions";

interface UiNode {
	props?: () => { role?: string };
	children?: () => UiNode[];
	handlers?: { onAction?: (act: string) => void };
}

interface Overlays {
	show?: (this: unknown, ...args: unknown[]) => { node?: UiNode } | undefined;
	[ARMED]?: boolean;
}

type ShowSessionSelector = (this: { shell?: { overlays?: Overlays } }, source?: string) => unknown;

interface PickerHost {
	showSessionSelector?: ShowSessionSelector;
	[ORIGINAL]?: ShowSessionSelector;
}

function findPicker(node: UiNode | undefined): UiNode | undefined {
	if (!node) return undefined;
	if (node.props?.().role === PICKER_ROLE) return node;
	for (const child of node.children?.() ?? []) {
		const found = findPicker(child);
		if (found) return found;
	}
	return undefined;
}

export default function resumeAllProjects(pi: ExtensionAPI): void {
	// Unchecked cast: these are OMP internals without public types; each is tested before use.
	const proto = pi.pi?.InteractiveMode?.prototype as unknown as PickerHost | undefined;
	const original = proto?.[ORIGINAL] ?? proto?.showSessionSelector;
	if (!proto || typeof original !== "function") {
		pi.logger.warn("resume-all-projects skipped: session picker entry point not found");
		return;
	}

	/** Watch this window's overlays for the session picker; acts only when armed. */
	const watch = (overlays: Overlays | undefined): overlays is Overlays => {
		const show = overlays?.show;
		if (!overlays || typeof show !== "function") return false;
		if (ARMED in overlays) return true;
		overlays[ARMED] = false;
		overlays.show = function (this: unknown, ...args: unknown[]) {
			const handle = show.apply(this, args);
			if (!overlays[ARMED]) return handle;
			try {
				const picker = findPicker(handle?.node);
				if (picker) {
					overlays[ARMED] = false;
					if (picker.handlers?.onAction) picker.handlers.onAction("scope");
					else pi.logger.warn("resume-all-projects: picker has no action handler");
				}
			} catch (error) {
				overlays[ARMED] = false;
				pi.logger.warn("resume-all-projects: could not switch scope", { error: String(error) });
			}
			return handle;
		};
		return true;
	};

	// Keep the stock method so /reload replaces this wrapper instead of stacking it.
	proto[ORIGINAL] = original;
	proto.showSessionSelector = function (source) {
		const overlays = this.shell?.overlays;
		if (watch(overlays)) overlays[ARMED] = source === undefined;
		else pi.logger.warn("resume-all-projects: overlay host not found");
		return original.call(this, source);
	};
}
