// =====================================================================
//  Seed's Fan Server - anti-dupe quest rewards  (KubeJS 7 / NeoForge 1.21.1)
//
//  Every questbook reward runs this command instead of giving the reward
//  directly. The server remembers which rewards each player has claimed,
//  forever (saved in the world). If quest progress is ever reset, players
//  can finish quests again, but they can't claim the same reward twice.
//
//  Used by the questbook (players never type this):
//    /questreward <player> <rewardId> cash <amount>
//    /questreward <player> <rewardId> xp <points>
//    /questreward <player> <rewardId> crate <common|uncommon|rare|epic|legendary>
//    /questreward <player> <rewardId> item <count> <item id>
//  Admin:
//    /questreward forget <player>   - lets a player claim everything again
//    /questreward count <player>    - how many rewards a player has claimed
//
//  Cash is paid with cash.js's /eco command, so balances stay in one place.
// =====================================================================

const QR_CRATES = ['common', 'uncommon', 'rare', 'epic', 'legendary']
const $QRTag = Java.loadClass('net.minecraft.nbt.CompoundTag')

function qrName(player) {
  try { const n = player.username; if (n) return String(n) } catch (e) { }
  return String(player.getName().getString())
}
function qrUuid(player) {
  try { return String(player.getStringUUID()) } catch (e) { }
  try { return String(player.getUUID()) } catch (e) { }
  return 'name:' + qrName(player).toLowerCase()
}
function qrReply(ctx, msg) {
  let p = ctx.source.player
  if (p) p.tell('§6[Quests]§r ' + msg)
  else console.info('[Quests] ' + msg.replace(/\u00a7./g, ''))
}
function qrSafe(ctx, fn) {
  try { return fn() } catch (e) {
    console.error('[Quests] reward command error: ' + e)
    try { qrReply(ctx, '§cSomething went wrong: §7' + e) } catch (e2) { }
    return 0
  }
}

function qrRoot(server) {
  let pd = server.persistentData
  if (!pd.contains('seed_questrewards')) pd.put('seed_questrewards', new $QRTag())
  return pd.getCompound('seed_questrewards')
}
function qrLedger(server, player) {
  let root = qrRoot(server)
  let id = qrUuid(player)
  if (!root.contains(id)) root.put(id, new $QRTag())
  return root.getCompound(id)
}
// true the first time a player claims this reward, false every time after
function qrClaimOnce(server, player, rewardId) {
  let led = qrLedger(server, player)
  let key = String(rewardId).toUpperCase()
  if (led.contains(key)) return false
  led.putLong(key, Date.now())
  return true
}

ServerEvents.commandRegistry(event => {
  let { commands: Commands, arguments: Arguments } = event

  function guarded(kind, giveFn) {
    return ctx => qrSafe(ctx, () => {
      let p = Arguments.PLAYER.getResult(ctx, 'player')
      let rid = Arguments.WORD.getResult(ctx, 'reward')
      let server = ctx.source.server
      if (!qrClaimOnce(server, p, rid)) {
        p.tell('§6[Quests]§r §7You already claimed this reward before, so nothing was given.')
        console.info('[Quests] blocked repeat claim ' + rid + ' (' + kind + ') by ' + qrName(p))
        return 1
      }
      giveFn(ctx, p, server)
      return 1
    })
  }

  event.register(Commands.literal('questreward')
    .requires(src => src.hasPermission(2))
    .then(Commands.literal('forget')
      .then(Commands.argument('player', Arguments.PLAYER.create(event))
        .executes(ctx => qrSafe(ctx, () => {
          let p = Arguments.PLAYER.getResult(ctx, 'player')
          qrRoot(ctx.source.server).remove(qrUuid(p))
          qrReply(ctx, '§aCleared quest reward history for ' + qrName(p) + '.')
          return 1
        }))))
    .then(Commands.literal('count')
      .then(Commands.argument('player', Arguments.PLAYER.create(event))
        .executes(ctx => qrSafe(ctx, () => {
          let p = Arguments.PLAYER.getResult(ctx, 'player')
          qrReply(ctx, qrName(p) + ' has claimed ' + qrLedger(ctx.source.server, p).getAllKeys().size() + ' quest rewards.')
          return 1
        }))))
    .then(Commands.argument('player', Arguments.PLAYER.create(event))
      .then(Commands.argument('reward', Arguments.WORD.create(event))
        .then(Commands.literal('cash')
          .then(Commands.argument('amount', Arguments.INTEGER.create(event))
            .executes(guarded('cash', (ctx, p, server) => {
              let amount = Arguments.INTEGER.getResult(ctx, 'amount')
              server.runCommandSilent('eco give ' + qrName(p) + ' ' + amount)
            }))))
        .then(Commands.literal('xp')
          .then(Commands.argument('amount', Arguments.INTEGER.create(event))
            .executes(guarded('xp', (ctx, p, server) => {
              server.runCommandSilent('xp add ' + qrName(p) + ' ' + Arguments.INTEGER.getResult(ctx, 'amount') + ' points')
            }))))
        .then(Commands.literal('crate')
          .then(Commands.argument('tier', Arguments.WORD.create(event))
            .executes(guarded('crate', (ctx, p, server) => {
              let tier = String(Arguments.WORD.getResult(ctx, 'tier')).toLowerCase()
              if (QR_CRATES.indexOf(tier) < 0) tier = 'common'
              server.runCommandSilent('give ' + qrName(p) + ' ftbquests:lootcrate[ftbquests:loot_crate="' + tier + '"] 1')
            }))))
        .then(Commands.literal('item')
          .then(Commands.argument('count', Arguments.INTEGER.create(event))
            .then(Commands.argument('item', Arguments.GREEDY_STRING.create(event))
              .executes(guarded('item', (ctx, p, server) => {
                let item = String(Arguments.GREEDY_STRING.getResult(ctx, 'item')).trim()
                server.runCommandSilent('give ' + qrName(p) + ' ' + item + ' ' + Arguments.INTEGER.getResult(ctx, 'count'))
              }))))))))
})
