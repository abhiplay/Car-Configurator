import { useEffect, useRef, useState, type ReactNode } from "react";
import { isDefault } from "../domain/configuration";
import { formatOptionPrice, formatPrice } from "../domain/pricing";
import { useConfigStore } from "../state/configStore";
import { photoSupported, slowShaderCompile, useViewerStore, type CameraPreset } from "../viewer/viewerStore";
import { Caret, Crosshair, Expand, LinkOut, Rotate, Sparkle } from "./icons";

export function Header() {
  const notify = useConfigStore((s) => s.notify);
  const requestResetAll = useConfigStore((s) => s.requestResetAll);
  const vehicle = useConfigStore((s) => s.vehicle);
  const selections = useConfigStore((s) => s.selections);
  const browse = () =>
    notify("info", "Browsing other vehicles is not part of this prototype.");
  return (
    <header className="header">
      <span className="header__logo" aria-label="Nissan">
        NISSAN
      </span>
      <nav className="header__nav" aria-label="Vehicle range">
        {["City", "Sports", "Super sports"].map((label) => (
          <button
            key={label}
            type="button"
            className="header__link"
            onClick={browse}
          >
            {label} <Caret />
          </button>
        ))}
      </nav>
      <div className="header__actions">
        <span
          className="header__status"
          title="Your configuration is saved on this device and restored next visit."
        >
          Draft saved
        </span>
        <button
          type="button"
          className="header__link"
          onClick={requestResetAll}
          disabled={isDefault(vehicle, selections)}
        >
          Reset all
        </button>
        <button
          type="button"
          className="header__link"
          onClick={() =>
            notify(
              "info",
              "The virtual store is not connected in this prototype.",
            )
          }
        >
          Back to virtual store <LinkOut />
        </button>
      </div>
    </header>
  );
}

/** Camera views offered per tab: outside views on Exterior/Performance, cabin views on Interior. */
const EXTERIOR_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: "front", label: "Front" },
  { id: "side", label: "Side" },
  { id: "rear", label: "Rear" },
];
const INTERIOR_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: "interior", label: "Dashboard" },
  { id: "seats", label: "Seats" },
];

export function CameraControls() {
  const setPreset = useViewerStore((s) => s.setPreset);
  const preset = useViewerStore((s) => s.preset);
  const autoRotate = useViewerStore((s) => s.autoRotate);
  const toggleAutoRotate = useViewerStore((s) => s.toggleAutoRotate);
  const setPanel = useConfigStore((s) => s.setPanel);
  const inside = useConfigStore((s) => s.activeTab) === "interior";
  const presets = inside ? INTERIOR_PRESETS : EXTERIOR_PRESETS;
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        setPanel("collapsed");
      }
    } catch {
      /* fullscreen not permitted — ignore */
    }
  };

  return (
    <>
      <div
        className="camera-controls"
        role="toolbar"
        aria-label={inside ? "Interior camera" : "Exterior camera"}
      >
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`camera-btn ${preset === p.id && !autoRotate ? "is-active" : ""}`}
            onClick={() => setPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {/* View tools sit in a row under the logo, apart from the camera angles. */}
      <div className="view-tools" role="toolbar" aria-label="View">
        {/* Turntable rotation is an outside view only. */}
        {!inside && (
          <button
            type="button"
            className={`camera-btn ${autoRotate ? "is-active" : ""}`}
            aria-pressed={autoRotate}
            onClick={toggleAutoRotate}
            title="Rotate automatically"
          >
            <Rotate width={16} height={16} /> 360°
          </button>
        )}
        <button
          type="button"
          className="camera-btn"
          onClick={() => setPreset(inside ? "interior" : "hero")}
          title={`Reset view (or double-click the ${inside ? "cabin" : "car"})`}
        >
          <Crosshair width={16} height={16} />
          <span className="sr-only">Reset view</span>
        </button>
        <button
          type="button"
          className="camera-btn"
          onClick={toggleFullscreen}
          aria-pressed={fullscreen}
          title="Fullscreen"
        >
          <Expand width={16} height={16} />
          <span className="sr-only">
            {fullscreen ? "Exit fullscreen" : "Fullscreen"}
          </span>
        </button>
        <PhotoToggle />
      </div>
    </>
  );
}

/**
 * Photo mode switch: when on, the car is path traced (photo-real) whenever the view is still.
 * Shows progress while the image refines. Only offered on mouse/trackpad devices.
 */
function PhotoToggle() {
  const enabled = useViewerStore((s) => s.photoEnabled);
  const setEnabled = useViewerStore((s) => s.setPhotoEnabled);
  const photo = useViewerStore((s) => s.photo);
  const progress = useViewerStore((s) => s.photoProgress);
  const lowPerformance = useViewerStore((s) => s.lowPerformance);
  const inside = useConfigStore((s) => s.activeTab) === "interior";
  const [supported] = useState(photoSupported);
  if (!supported || lowPerformance || inside) return null;
  const status =
    !enabled ? "" : photo === "preparing" ? " …" : photo === "refining" ? ` ${Math.round(progress * 100)}%` : photo === "ready" ? " ✓" : "";
  return (
    <button
      type="button"
      className={`camera-btn camera-btn--photo ${enabled ? "is-active" : ""}`}
      aria-pressed={enabled}
      onClick={() => setEnabled(!enabled)}
      title={
        enabled
          ? "Photo mode on: the car is rendered photo-realistically whenever you stop moving it. Click to turn off."
          : slowShaderCompile()
            ? "Photo mode off. Click to render the car photo-realistically whenever you stop moving it. The first time on this computer it takes about a minute to prepare and the page may pause for a few seconds."
            : "Photo mode off. Click to render the car photo-realistically whenever you stop moving it."
      }
    >
      <Sparkle width={16} height={16} /> Photo
      <span className="camera-btn__status" aria-hidden="true">{status}</span>
    </button>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="modal-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Compatibility alert, dependency confirmation and reset confirmation. */
export function Dialogs() {
  const s = useConfigStore();
  const fmt = (n: number) => formatPrice(n, s.vehicle.currency);
  const optionName = (id: string) =>
    s.vehicle.options.find((o) => o.id === id)?.name ?? id;

  if (s.pending) {
    return (
      <Modal
        title={`Add ${optionName(s.pending.optionId)}?`}
        onClose={s.cancelPending}
      >
        <p>{s.pending.reason}</p>
        <ul className="modal__list">
          {s.pending.additions.map((a) => (
            <li key={a.id}>
              {a.name}{" "}
              <span>{formatOptionPrice(a.price, s.vehicle.currency)}</span>
            </li>
          ))}
        </ul>
        <p>
          This changes your total by{" "}
          <strong>
            {s.pending.extraCost >= 0 ? "+" : ""}
            {fmt(s.pending.extraCost)}
          </strong>{" "}
          on top of the selected option.
        </p>
        <div className="modal__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={s.cancelPending}
            data-autofocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--dark"
            onClick={s.confirmPending}
          >
            {s.pending.additions.length > 1 ? "Add all" : "Add both"}
          </button>
        </div>
      </Modal>
    );
  }

  if (s.blocked) {
    const blocked = s.blocked;
    return (
      <Modal
        title={`${optionName(blocked.optionId)} is unavailable`}
        onClose={s.dismissBlocked}
      >
        <p>{blocked.reason}</p>
        <p>
          It conflicts with:{" "}
          <strong>{blocked.conflicts.map((c) => c.name).join(", ")}</strong>.
        </p>
        {blocked.alternatives.length > 0 && (
          <>
            <p>Compatible alternatives:</p>
            <div className="modal__actions modal__actions--wrap">
              {blocked.alternatives.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    s.dismissBlocked();
                    s.select(blocked.category, a.id);
                  }}
                >
                  {a.name} · {formatOptionPrice(a.price, s.vehicle.currency)}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="modal__actions">
          <button
            type="button"
            className="btn btn--dark"
            onClick={s.dismissBlocked}
            data-autofocus
          >
            Keep current selection
          </button>
        </div>
      </Modal>
    );
  }

  if (s.confirmingResetAll) {
    return (
      <Modal title="Reset the whole configuration?" onClose={s.cancelResetAll}>
        <p>
          All options return to the standard specification. Paid upgrades will
          be removed from your total.
        </p>
        <div className="modal__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={s.cancelResetAll}
            data-autofocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--dark"
            onClick={s.confirmResetAll}
          >
            Reset all
          </button>
        </div>
      </Modal>
    );
  }
  return null;
}

export function Toasts() {
  const toasts = useConfigStore((s) => s.toasts);
  const dismiss = useConfigStore((s) => s.dismissToast);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`}>
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
