// =====================================================================
//  Seed's Fan Server - personal death sound  (KubeJS 7 / NeoForge 1.21.1)
//
//  When a player dies, only THAT player hears the custom death sound.
//  The sound itself lives in the modpack at:
//    kubejs/assets/seedsfan/sounds/death.ogg   (+ sounds.json next to it)
//  so friends need the updated modpack to hear it.
// =====================================================================

const DEATH_SOUND = 'seedsfan:player_death'
const DEATH_SOUND_VOLUME = 1.0

EntityEvents.death('minecraft:player', event => {
  try {
    let p = event.entity
    let name = String(p.username)
    // "playsound ... <name>" sends the sound to that one player only
    event.server.runCommandSilent('execute at ' + name + ' run playsound ' + DEATH_SOUND +
      ' master ' + name + ' ~ ~ ~ ' + DEATH_SOUND_VOLUME + ' 1 1')
  } catch (e) {
    console.error('[DeathSound] ' + e)
  }
})
