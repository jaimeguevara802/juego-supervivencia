import Phaser from 'phaser';
import { gameConfig } from './game/config';

// Initialize the Phaser game instance
window.addEventListener('DOMContentLoaded', () => {
  new Phaser.Game(gameConfig);
});
