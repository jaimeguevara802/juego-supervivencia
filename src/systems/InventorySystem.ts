import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Bot } from '../entities/Bot';
import { Item } from '../entities/Item';
import { GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';

export class InventorySystem {
  public static setupCollisions(
    scene: Phaser.Scene,
    player: Player,
    botsGroup: Phaser.Physics.Arcade.Group,
    groundItemsGroup: Phaser.Physics.Arcade.Group
  ): void {
    // 1. Player overlaps Item
    scene.physics.add.overlap(
      player,
      groundItemsGroup,
      (_char, itemObj) => {
        const item = itemObj as Item;
        if (item.isPicked) return;

        this.applyItemEffect(scene, player, item);
      },
      undefined,
      scene
    );

    // 2. Bots overlap Item
    scene.physics.add.overlap(
      botsGroup,
      groundItemsGroup,
      (botObj, itemObj) => {
        const bot = botObj as Bot;
        const item = itemObj as Item;
        if (item.isPicked || !bot.isAlive()) return;

        this.applyBotItemEffect(scene, bot, item);
      },
      undefined,
      scene
    );
  }

  private static applyItemEffect(_scene: Phaser.Scene, player: Player, item: Item): void {
    
    if (item.itemType === 'medkit') {
      player.heal(30);
      gameEvents.emit(GAME_EVENTS.ITEM_PICKED, { type: 'medkit', by: 'player' });
      item.destroyItem();
    } 
    
    else if (item.itemType === 'crate') {
      player.grantShield(3000);
      gameEvents.emit(GAME_EVENTS.ITEM_PICKED, { type: 'crate', by: 'player' });
      item.destroyItem();
    } 
    
    else if (item.weaponStats) {
      player.equipWeapon(item.weaponStats);
      gameEvents.emit(GAME_EVENTS.ITEM_PICKED, { type: item.itemType, by: 'player' });
      item.destroyItem();
    }
  }

  private static applyBotItemEffect(_scene: Phaser.Scene, bot: Bot, item: Item): void {

    if (item.itemType === 'medkit') {
      // Only pick up medkit if bot is damaged
      if (bot.getHp() < bot.getMaxHp()) {
        bot.heal(30);
        gameEvents.emit(GAME_EVENTS.ITEM_PICKED, { type: 'medkit', by: bot.getBotName() });
        item.destroyItem();
      }
    } 
    
    else if (item.itemType === 'crate') {
      bot.grantShield(3000);
      gameEvents.emit(GAME_EVENTS.ITEM_PICKED, { type: 'crate', by: bot.getBotName() });
      item.destroyItem();
    } 
    
    else if (item.weaponStats) {
      // Bots pick up weapon if they do not have one currently
      if (!bot.getWeapon()) {
        bot.equipWeapon(item.weaponStats);
        gameEvents.emit(GAME_EVENTS.ITEM_PICKED, { type: item.itemType, by: bot.getBotName() });
        item.destroyItem();
      }
    }
  }
}
export default InventorySystem;
