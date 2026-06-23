import Phaser from 'phaser';

export class CollisionBuilder {
  public static setup(
    scene: Phaser.Scene,
    player: Phaser.GameObjects.GameObject,
    botsGroup: Phaser.Physics.Arcade.Group,
    helperGroup: Phaser.Physics.Arcade.Group,
    obstacleGroup: Phaser.Physics.Arcade.StaticGroup,
    waterGroup: Phaser.Physics.Arcade.StaticGroup
  ): void {
    // 1. Collisions for Player
    scene.physics.add.collider(player, obstacleGroup);
    scene.physics.add.collider(player, waterGroup);

    // 2. Collisions for Bots
    scene.physics.add.collider(botsGroup, obstacleGroup);
    scene.physics.add.collider(botsGroup, waterGroup);

    // 3. Collisions between Characters (so they push each other and don't occupy same spot)
    scene.physics.add.collider(player, botsGroup);
    scene.physics.add.collider(botsGroup, botsGroup);

    // 4. Collisions for Helpers
    scene.physics.add.collider(helperGroup, obstacleGroup);
    scene.physics.add.collider(helperGroup, waterGroup);
  }
}
export default CollisionBuilder;
