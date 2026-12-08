// Seed's Fan Server - shows Discord /mod warnings to players who were offline when warned.
// The Server Controller bot writes them to seedsfan/pending-warnings.json; this shows
// them when the player joins, then removes them from the file.
const PENDING_FILE = 'seedsfan/pending-warnings.json'

PlayerEvents.loggedIn(event => {
  const player = event.player
  const key = String(player.username).toLowerCase()
  event.server.scheduleInTicks(80, () => {   // after the welcome message
    var data
    try { data = JSON.parse(String(JsonIO.readString(PENDING_FILE))) } catch (e) { return }   // no file = nothing pending
    if (!data || !data[key]) return
    var list = [].concat(data[key])
    try {
      player.tell('§c§l[Warning] §cYou were warned while you were offline:')
      for (var i = 0; i < list.length; i++) player.tell('§c- ' + list[i])
      player.server.runCommandSilent('title ' + player.username + ' title {"text":"Warning","color":"red","bold":true}')
    } catch (e) { console.error('[ModNotices] ' + e); return }
    delete data[key]
    try { JsonIO.write(PENDING_FILE, data) } catch (e) { console.error('[ModNotices] could not update ' + PENDING_FILE + ': ' + e) }
  })
})
