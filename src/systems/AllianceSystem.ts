import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Bot } from '../entities/Bot';
import { ALLIANCE_CONFIG, GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';
import { getDistance } from '../utils/math';

export class AllianceSystem {
  public static proposeAlliance(
    _scene: Phaser.Scene,
    player: Player,
    bots: Bot[],
    time: number
  ): void {
    if (!player.isAlive()) return;

    // Check cooldown
    if (!player.allianceCooldown.isReady(time)) {
      const remainingSecs = Math.ceil(player.allianceCooldown.getRemaining(time) / 1000);
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Espera ${remainingSecs}s para proponer otra alianza.`,
        type: 'system',
        timestamp: time
      });
      return;
    }

    // Find nearest alive bot
    let closestBot: Bot | null = null;
    let minDist = Infinity;

    bots.forEach((bot) => {
      if (bot.active && bot.isAlive()) {
        const dist = getDistance(player.x, player.y, bot.x, bot.y);
        if (dist < minDist) {
          minDist = dist;
          closestBot = bot;
        }
      }
    });
    // Verify distance range
    if (closestBot && minDist <= ALLIANCE_CONFIG.range) {
      const target: Bot = closestBot;
      
      // Can't align if already allied
      if (target.isAlliedWithPlayer()) {
        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: `Ya tienes una alianza activa con ${target.getBotName()}.`,
          type: 'system',
          timestamp: time
        });
        player.allianceCooldown.trigger(time - ALLIANCE_CONFIG.cooldown + 2000); // 2 second failure cooldown
        return;
      }

      // Check if player has other active alliances and break them first
      bots.forEach((otherBot) => {
        if (otherBot !== target && otherBot.isAlliedWithPlayer()) {
          otherBot.breakAlliance(time);
        }
      });

      // Check if bot personality accepts alliance
      let allianceAccepted = false;
      const personality = (target as any).personality || 'normal';

      if (personality === 'amiguero') {
        allianceAccepted = true;
      } else if (personality === 'normal') {
        allianceAccepted = Phaser.Math.Between(1, 100) <= 45;
      } else {
        allianceAccepted = false;
      }

      if (allianceAccepted) {
        target.makeAlliance(ALLIANCE_CONFIG.duration);
        player.allianceCooldown.trigger(time);

        gameEvents.emit(GAME_EVENTS.ALLIANCE_CREATED, {
          bot: target,
          duration: ALLIANCE_CONFIG.duration
        });

        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: `¡Alianza temporal con ${target.getBotName()}!`,
          type: 'alliance',
          timestamp: time
        });
      } else {
        player.allianceCooldown.trigger(time);
        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: `${target.getBotName()} rechazó tu propuesta de alianza.`,
          type: 'alliance',
          timestamp: time
        });
      }
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: 'No hay nadie cerca para proponer alianza.',
        type: 'system',
        timestamp: time
      });
      player.allianceCooldown.trigger(time - ALLIANCE_CONFIG.cooldown + 2000); // 2 second failure cooldown
    }
  }
}
export default AllianceSystem;
