// Test helper: enemies act and take hits from the moment they spawn, so a test
// about combat does not have to wait out the entrance delay first.
const {EnemyArena}=require('./enemies');

class ReadyArena extends EnemyArena {
  spawn(...args) {
    const enemy=super.spawn(...args);
    for (const e of this.enemies) e.spawnUntil=e.spawnReadyAt=e.spawnAt;
    return enemy;
  }
}

module.exports={EnemyArena:ReadyArena};
