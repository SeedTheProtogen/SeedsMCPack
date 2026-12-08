// Seed's Fan Server - AFK system
//  - No moving, looking around or chatting for AFK.afterSeconds -> "<name> is now AFK" in chat.
//  - /afk marks yourself AFK right away (or back, if you already are).
//  - AFK for AFK.kickAfterMinutes -> kicked with a friendly message. Just rejoin any time.
//  - Moving, looking around or chatting again -> "<name> is no longer AFK".
// To change the timings, edit the numbers below.
const AFK = {
  afterSeconds: 120,      // idle this long = AFK (2 minutes)
  kickAfterMinutes: 15,   // AFK this long = kicked
  kickOps: true,          // false = server operators are never kicked
}

// Only run on the real server, not in singleplayer worlds
function afkIsDedicated(server) {
  try { if (Platform.isClientEnvironment()) return false } catch (e) { }   // singleplayer runs inside the game client
  try { var d = server.isDedicatedServer(); if (d === true || d === false) return d } catch (e) { }
  return true
}

var afkPlayers = {}       // uuid -> { x, y, z, yaw, pitch, idle, afk, afkFor }
var afkTicks = 0

function afkName(p) {
  try { return String(p.getName().getString()) } catch (e) { return String(p.username) }
}
function afkKey(p) {
  try { return String(p.getUUID()) } catch (e) { return afkName(p) }
}
// Read a number from the player, trying KubeJS and vanilla names (they differ between versions)
function afkNum(p, names) {
  for (var i = 0; i < names.length; i++) {
    try {
      var v = p[names[i]]
      if (typeof v === 'function') v = v.call(p)
      if (v !== undefined && v !== null && !isNaN(Number(v))) return Number(v)
    } catch (e) { }
  }
  return 0
}
function afkPos(p) {
  return {
    x: afkNum(p, ['x', 'getX']),
    y: afkNum(p, ['y', 'getY']),
    z: afkNum(p, ['z', 'getZ']),
    yaw: afkNum(p, ['yaw', 'getYaw', 'yRot', 'getYRot']),
    pitch: afkNum(p, ['pitch', 'getPitch', 'xRot', 'getXRot']),
  }
}

function afkOnline(server) {
  return server.getPlayerList().getPlayers()
}

function afkInfo(p) {
  var k = afkKey(p)
  if (!afkPlayers[k]) {
    var pos = afkPos(p)
    afkPlayers[k] = { x: pos.x, y: pos.y, z: pos.z, yaw: pos.yaw, pitch: pos.pitch, idle: 0, afk: false, afkFor: 0 }
  }
  return afkPlayers[k]
}

function afkBroadcast(server, msg) {
  afkOnline(server).forEach(pl => { try { pl.tell(msg) } catch (e) { } })
}

function setAfk(server, p, on) {
  var s = afkInfo(p)
  if (s.afk === on) return
  s.afk = on
  s.afkFor = 0
  if (!on) s.idle = 0
  else s.idle = AFK.afterSeconds
  afkBroadcast(server, on ? ('§7' + afkName(p) + ' is now AFK') : ('§7' + afkName(p) + ' is no longer AFK'))
}

function markActive(server, p) {
  var s = afkInfo(p)
  s.idle = 0
  if (s.afk) setAfk(server, p, false)
}

ServerEvents.tick(event => {
  afkTicks++
  if (afkTicks < 20) return          // check once a second
  afkTicks = 0
  var server = event.server
  if (!afkIsDedicated(server)) return
  afkOnline(server).forEach(p => {
    try {
      var s = afkInfo(p)
      var pos = afkPos(p)
      var x = pos.x, y = pos.y, z = pos.z, yaw = pos.yaw, pitch = pos.pitch
      var moved = Math.abs(x - s.x) > 0.05 || Math.abs(y - s.y) > 0.05 || Math.abs(z - s.z) > 0.05
      var looked = Math.abs(yaw - s.yaw) > 0.5 || Math.abs(pitch - s.pitch) > 0.5
      s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.pitch = pitch
      if (moved || looked) { markActive(server, p); return }

      s.idle++
      if (!s.afk && s.idle >= AFK.afterSeconds) setAfk(server, p, true)
      if (s.afk) {
        s.afkFor++
        if (s.afkFor >= AFK.kickAfterMinutes * 60) {
          if (!AFK.kickOps) { try { if (p.hasPermissions(2)) return } catch (e) { } }
          var name = afkName(p)
          delete afkPlayers[afkKey(p)]
          server.runCommandSilent('kick ' + name + ' You were AFK for ' + AFK.kickAfterMinutes + ' minutes. Rejoin any time!')
          afkBroadcast(server, '§7' + name + ' was kicked for being AFK')
        }
      }
    } catch (e) { console.error('[AFK] ' + e) }
  })
})

PlayerEvents.chat(event => { try { markActive(event.server, event.player) } catch (e) { } })
PlayerEvents.loggedIn(event => { try { delete afkPlayers[afkKey(event.player)] } catch (e) { } })
PlayerEvents.loggedOut(event => { try { delete afkPlayers[afkKey(event.player)] } catch (e) { } })

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event
  event.register(Commands.literal('afk').executes(ctx => {
    var p = ctx.source.player
    if (!p) return 0
    if (!afkIsDedicated(ctx.source.server)) { p.tell('§7/afk only works on the server.'); return 1 }
    try {
      var s = afkInfo(p)
      setAfk(ctx.source.server, p, !s.afk)
      if (s.afk) p.tell('§7You\'ll be kicked after ' + AFK.kickAfterMinutes + ' minutes of being AFK. Move to come back.')
    } catch (e) {
      console.error('[AFK] /afk failed: ' + e)
      try { p.tell('§cSomething went wrong: §7' + e) } catch (e2) { }
      return 0
    }
    return 1
  }))
})
