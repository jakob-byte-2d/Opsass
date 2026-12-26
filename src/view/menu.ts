const RESTART = 'Nytt kart';
const CONFIRM = 'Trykk igjen for nytt kart';

/** Menyen med pause, nytt kart og hjelp. Spillet står stille mens den er åpen. */
export function attachMenu(actions: {
  onOpen: () => void;
  onClose: () => void;
  onRestart: () => void;
}): void {
  const menu = document.querySelector<HTMLDialogElement>('#menu')!;
  const restart = document.querySelector<HTMLButtonElement>('#menu-restart')!;
  document.querySelector('#menu-open')!.addEventListener('click', () => {
    restart.textContent = RESTART;
    actions.onOpen();
    menu.showModal();
    menu.scrollTop = 0;
  });
  document.querySelector('#menu-close')!.addEventListener('click', () => menu.close());
  // Et trykk utenfor menyen treffer selve dialogen, ikke innholdet.
  menu.addEventListener('click', (e) => {
    const box = menu.getBoundingClientRect();
    const isInside =
      e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (e.target === menu && !isInside) menu.close();
  });
  // Et nytt kart kan ikke angres, så det krever to trykk.
  restart.addEventListener('click', () => {
    if (restart.textContent !== CONFIRM) {
      restart.textContent = CONFIRM;
      return;
    }
    menu.close();
    actions.onRestart();
  });
  menu.addEventListener('close', actions.onClose);
}
