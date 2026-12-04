import './style.css';
import { HengraveGame } from './game';

const container = document.getElementById('app');
if (!container) {
  throw new Error('Could not find #app container element.');
}

const game = new HengraveGame(container);
game.mount();

// Expose lightweight debug handle for playtesting without polluting production API
declare global {
  interface Window {
    __hengraveGame?: HengraveGame;
  }
}
window.__hengraveGame = game;

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game.destroy();
  });
}
