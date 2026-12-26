/** Et vindu over spillet. Det lukkes med et trykk utenfor, tilbakeknappen eller `close()`. */
export function attachDialog(id: string, onClose: () => void): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>(`#${id}`)!;
  // Et trykk utenfor vinduet treffer selve dialogen, ikke innholdet.
  dialog.addEventListener('click', (e) => {
    const box = dialog.getBoundingClientRect();
    const isInside =
      e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (e.target === dialog && !isInside) dialog.close();
  });
  dialog.addEventListener('close', onClose);
  return dialog;
}

export function openDialog(dialog: HTMLDialogElement): void {
  dialog.showModal();
  dialog.scrollTop = 0;
}
