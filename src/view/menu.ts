import { attachDialog, openDialog } from './dialog';

const RESTART = 'New map';
const CONFIRM = 'Tap again for a new map';

/** Menyen med pause, lyd, nytt kart og hjelp. Spillet står stille mens den er åpen. */
export function attachMenu(actions: {
  onOpen: () => void;
  onClose: () => void;
  onRestart: () => void;
  /** Slår lyden av eller på, og sier hva den er etterpå. */
  onSound: () => boolean;
  isSoundOn: boolean;
}): void {
  const menu = attachDialog('menu', actions.onClose);
  const restart = document.querySelector<HTMLButtonElement>('#menu-restart')!;
  const sound = document.querySelector<HTMLButtonElement>('#menu-sound')!;
  const showSound = (on: boolean) => (sound.textContent = `Sound: ${on ? 'on' : 'off'}`);
  showSound(actions.isSoundOn);
  sound.addEventListener('click', () => showSound(actions.onSound()));
  document.querySelector('#menu-open')!.addEventListener('click', () => {
    restart.textContent = RESTART;
    actions.onOpen();
    openDialog(menu);
  });
  document.querySelector('#menu-close')!.addEventListener('click', () => menu.close());
  // Et nytt kart kan ikke angres, så det krever to trykk.
  restart.addEventListener('click', () => {
    if (restart.textContent !== CONFIRM) {
      restart.textContent = CONFIRM;
      return;
    }
    menu.close();
    actions.onRestart();
  });
}
