// Entry point: finds the canvas and starts the game. ?shot=race|grid|title|finish freezes a
// deterministic frame for screenshots (see tools/shoot.mjs and shots.json).
import { createGame } from './game.js';

const canvas = document.getElementById('game');
window.__game = createGame(canvas, new URLSearchParams(location.search));
