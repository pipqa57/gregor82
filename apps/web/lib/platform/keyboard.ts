export function isGameShortcutAllowed(
  event: KeyboardEvent,
): boolean {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return false;
  }

  if (
    document.hidden ||
    !document.hasFocus()
  ) {
    return false;
  }

  if (
    document.querySelector(
      'dialog[open], [role="dialog"][aria-modal="true"]',
    )
  ) {
    return false;
  }

  const target = event.target;

  if (
    target instanceof HTMLElement &&
    (
      target.isContentEditable ||
      target.closest(
        [
          "input",
          "textarea",
          "select",
          "button",
          "a",
          "[contenteditable]",
          '[role="textbox"]',
          '[role="button"]',
          '[role="slider"]',
        ].join(","),
      )
    )
  ) {
    return false;
  }

  return true;
}
