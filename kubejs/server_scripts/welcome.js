// Seed's Fan Server - welcome message + command list, shown every time someone joins.
// To change it, just edit the lines below (keep the quotes and commas).
// Color codes: §6 gold  §e yellow  §f white  §7 gray  §a green  §b aqua  §l bold
const WELCOME = {
  version: '1.2.2',
  delayTicks: 60,   // wait 3 seconds so it shows after the other join messages
  lines: [
    '§8§m                                                    ',
    '§6§lWelcome to Seed\'s Fan Server, §e§l{name}§6§l! §7(v{version})',
    '§eCash: §f/bal  /daily  /pay  /sell  /shop  /baltop',
    '§eCoins: §f/withdraw  /deposit §7(Create: Numismatics coins)',
    '§eTravel: §f/home  /sethome  /back  /spawn  /tpa',
    '§eTip: §7do §f/daily §7every day - the streak pays more each day!',
    '§8§m                                                    ',
  ],
}

PlayerEvents.loggedIn(event => {
  const player = event.player
  const name = String(player.username)
  event.server.scheduleInTicks(WELCOME.delayTicks, () => {
    try {
      WELCOME.lines.forEach(l => player.tell(l.replace('{name}', name).replace('{version}', WELCOME.version)))
    } catch (e) { console.error('[Welcome] ' + e) }
  })
})
