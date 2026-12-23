import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "./Controls";
import "./modal.css";

// Mount only while open. Native showModal makes the background inert, including for keyboard users.
export function Modal({ title, onDismiss, children, actions, sheet = false, wide = false, contentLabel }) {
  const heading = useId();
  const ref = useRef(null);
  const backdrop = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog ref={ref} className="wt-modal" data-sheet={sheet} data-wide={wide} aria-labelledby={heading}
      onCancel={event => { event.preventDefault(); onDismiss?.(); }}
      onPointerDown={event => { backdrop.current = event.target === event.currentTarget; }}
      onClick={event => {
        if (backdrop.current && event.target === event.currentTarget) onDismiss?.();
        backdrop.current = false;
      }}>
      <div className="wt-modal-panel">
        <header>
          <h2 id={heading}>{title}</h2>
          <IconButton icon="close" label="Close" disabled={!onDismiss} onClick={onDismiss} />
        </header>
        <div className="wt-modal-content" role={contentLabel ? "region" : undefined}
          tabIndex={contentLabel ? 0 : undefined} aria-label={contentLabel}>{children}</div>
        {actions && <footer>{actions}</footer>}
      </div>
    </dialog>,
    document.body
  );
}

export function BottomSheet(props) {
  return <Modal {...props} sheet />;
}
