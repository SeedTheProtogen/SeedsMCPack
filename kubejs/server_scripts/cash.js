// =====================================================================
//  Seed's Fan Server - Cash economy  (KubeJS 7 / NeoForge 1.21.1)
//
//  Player commands:
//    /balance  /bal [player]       check Cash
//    /pay <player> <amount>        send Cash
//    /daily                        daily reward, bigger with a login streak
//    /baltop                       richest players
//    /withdraw <amount>            Cash -> Create: Numismatics coins
//    /deposit                      all Numismatics coins in your inventory -> Cash
//    /sell [all]                   sell the item in your hand
//    /shop [category]              the server shop (by category)
//    /shop buy <name> [n]          buy from the shop
//  Admin (op):
//    /eco give|take|set <player> <amount>      /eco balance <player>
//
//  Balances are saved in the world (server persistent data), so they
//  survive restarts and work for /baltop even when players are offline.
// =====================================================================

// ------------------------------------------------------------ SETTINGS
const CASH = {
  name: 'Cash',
  symbol: '$',
  startingBalance: 100,
  maxBalance: 1000000000,      // hard cap so nothing overflows

  // /daily: base + streakBonus * (streak - 1), streak capped at maxStreak days
  dailyBase: 100,
  dailyStreakBonus: 25,
  dailyMaxStreak: 7,           // day 7+ pays 100 + 25*6 = 250
  dailyCooldownHours: 20,      // can claim again after 20 h...
  dailyStreakWindowHours: 48,  // ...and keeps the streak if claimed within 48 h

  // Create: Numismatics coins (values read from the mod: 1 Cash = 1 Spur)
  coins: [
    ['numismatics:sun', 4096],
    ['numismatics:crown', 512],
    ['numismatics:cog', 64],
    ['numismatics:sprocket', 16],
    ['numismatics:bevel', 8],
    ['numismatics:spur', 1],
  ],

  // /sell prices: Cash paid per ONE item
  sell: {
    'minecraft:coal': 1,
    'minecraft:iron_ingot': 2,
    'minecraft:copper_ingot': 1,
    'minecraft:gold_ingot': 4,
    'minecraft:redstone': 1,
    'minecraft:lapis_lazuli': 1,
    'minecraft:emerald': 10,
    'minecraft:diamond': 40,
    'minecraft:netherite_ingot': 400,
    'minecraft:ender_pearl': 4,
    'minecraft:blaze_rod': 6,
    'minecraft:nether_star': 1000,
    'create:zinc_ingot': 2,
    'create:brass_ingot': 5,
    'mekanism:ingot_osmium': 3,
    'mekanism:ingot_steel': 6,
    'ae2:certus_quartz_crystal': 2,
    'ae2:fluix_crystal': 4,
    'powah:uraninite': 3,
    'mysticalagriculture:inferium_essence': 1,
    'allthemodium:allthemodium_ingot': 150,
    'allthemodium:vibranium_ingot': 300,
    'allthemodium:unobtainium_ingot': 600,
  },

  // /shop: categories -> items.  name: [item, how many you get, price in Cash]
  // Item names must be unique across ALL categories (they're what /shop buy uses).
  shop: {
    basics: { label: 'Basics', items: {
      bread:       ['minecraft:bread', 16, 30],
      steak:       ['minecraft:cooked_beef', 16, 50],
      goldenapple: ['minecraft:golden_apple', 4, 300],
      torches:     ['minecraft:torch', 64, 40],
      saplings:    ['minecraft:oak_sapling', 16, 20],
      bonemeal:    ['minecraft:bone_meal', 64, 60],
      fireworks:   ['minecraft:firework_rocket', 64, 200],
    } },
    building: { label: 'Building', items: {
      logs:        ['minecraft:oak_log', 64, 80],
      stonebricks: ['minecraft:stone_bricks', 64, 50],
      glass:       ['minecraft:glass', 64, 60],
      concrete:    ['minecraft:white_concrete', 64, 80],
      smoothquartz:['minecraft:smooth_quartz', 16, 120],
      slime:       ['minecraft:slime_ball', 16, 120],
    } },
    resources: { label: 'Resources', items: {
      iron:        ['minecraft:iron_ingot', 16, 100],
      gold:        ['minecraft:gold_ingot', 16, 150],
      diamond:     ['minecraft:diamond', 1, 120],
      enderpearls: ['minecraft:ender_pearl', 8, 80],
      blazerods:   ['minecraft:blaze_rod', 8, 120],
      coalblocks:  ['minecraft:coal_block', 16, 200],
      planefuel:   ['densefuel:dense_fuel', 16, 150],
    } },
    tech: { label: 'Tech', items: {
      andesite:    ['create:andesite_alloy', 32, 200],
      brass:       ['create:brass_ingot', 16, 200],
      cogwheels:   ['create:cogwheel', 32, 150],
      shafts:      ['create:shaft', 64, 100],
      osmium:      ['mekanism:ingot_osmium', 16, 150],
      steel:       ['mekanism:ingot_steel', 16, 250],
      certus:      ['ae2:certus_quartz_crystal', 16, 100],
      fluix:       ['ae2:fluix_crystal', 16, 200],
      silicon:     ['ae2:silicon', 16, 120],
      skystone:    ['ae2:sky_stone_block', 16, 150],
    } },
    farming: { label: 'Farming', items: {
      essence:     ['mysticalagriculture:inferium_essence', 64, 150],
      inferiumseeds: ['mysticalagriculture:inferium_seeds', 4, 400],
      prosperity:  ['mysticalagriculture:prosperity_shard', 16, 300],
      fertilizer:  ['mysticalagriculture:fertilized_essence', 16, 200],
      villager:    ['minecraft:villager_spawn_egg', 1, 1500],
      bee:         ['minecraft:bee_spawn_egg', 1, 500],
    } },
    travel: { label: 'Travel', items: {
      waystone:    ['waystones:waystone', 1, 800],
      warpstone:   ['waystones:warp_stone', 1, 1500],
      warpdust:    ['waystones:warp_dust', 8, 150],
      returnscroll:['waystones:return_scroll', 4, 200],
      saddle:      ['minecraft:saddle', 1, 200],
      nametag:     ['minecraft:name_tag', 1, 150],
    } },
    rare: { label: 'Rare', items: {
      xpbottle:    ['minecraft:experience_bottle', 16, 250],
      backpack:    ['sophisticatedbackpacks:backpack', 1, 300],
      shulkershells: ['minecraft:shulker_shell', 2, 1500],
      totem:       ['minecraft:totem_of_undying', 1, 5000],
      elytra:      ['minecraft:elytra', 1, 25000],
    } },
  },
}

// every shop item by name, plus which category it's in
var SHOP_ITEMS = {}
Object.keys(CASH.shop).forEach(c => {
  Object.keys(CASH.shop[c].items).forEach(k => { SHOP_ITEMS[k] = { entry: CASH.shop[c].items[k], cat: c } })
})

// ------------------------------------------------------------ STORAGE
const $CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')

function cashRoot(server) {
  let pd = server.persistentData
  if (!pd.contains('seed_cash')) pd.put('seed_cash', new $CompoundTag())
  return pd.getCompound('seed_cash')
}

function account(server, uuid, name) {
  let root = cashRoot(server)
  let created = false
  if (!root.contains(uuid)) {
    let t = new $CompoundTag()
    t.putLong('bal', CASH.startingBalance)
    t.putLong('dailyAt', 0)
    t.putInt('streak', 0)
    t.putString('name', name || '?')
    root.put(uuid, t)
    created = true
  }
  let acc = root.getCompound(uuid)
  if (name) acc.putString('name', name)
  return { tag: acc, created: created }
}

function nameOf(player) {
  try { const n = player.username; if (n) return String(n) } catch (e) { }
  try { return String(player.getName().getString()) } catch (e) { }
  return String(player)
}
// Account key: the player's UUID if we can read it, otherwise their name
function uuidOf(player) {
  let tries = [
    () => player.getUUID(),
    () => player.uuid,
    () => player.getStringUUID(),
    () => player.stringUUID,
    () => player.profile.id,
  ]
  for (let i = 0; i < tries.length; i++) {
    try {
      let v = String(tries[i]())
      if (v && v.length >= 32 && v !== 'undefined' && v !== 'null') return v
    } catch (e) { }
  }
  return 'name:' + nameOf(player).toLowerCase()
}

function getBal(server, player) { return Number(account(server, uuidOf(player), nameOf(player)).tag.getLong('bal')) }
function setBal(server, player, amount) {
  amount = Math.max(0, Math.min(CASH.maxBalance, Math.floor(amount)))
  account(server, uuidOf(player), nameOf(player)).tag.putLong('bal', amount)
  return amount
}
function addBal(server, player, delta) { return setBal(server, player, getBal(server, player) + delta) }

function fmt(n) {
  let s = String(Math.floor(n))
  let out = ''
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ','
    out += s.charAt(i)
  }
  return CASH.symbol + out
}

const P = '§6[' + CASH.name + ']§r '
function tell(player, msg) { player.tell(P + msg) }
function reply(ctx, msg) {
  let p = ctx.source.player
  if (p) p.tell(P + msg)
  else console.info(P.replace(/\u00a7./g, '') + msg.replace(/\u00a7./g, ''))
}
// Run a command body and report real errors instead of "An unexpected error occurred"
function safe(ctx, fn) {
  try { return fn() } catch (e) {
    console.error('[Cash] command error: ' + e)
    try { reply(ctx, '\u00a7cSomething went wrong: \u00a77' + e) } catch (e2) { }
    return 0
  }
}
function logTx(msg) { console.info('[Cash] ' + msg) }

// ------------------------------------------------------------ JOIN
PlayerEvents.loggedIn(event => {
  let who = event.player
  try {
    let acc = account(event.server, uuidOf(who), nameOf(who))
    if (acc.created) {
      tell(who, '§aWelcome! You start with ' + fmt(CASH.startingBalance) + '. Try /daily every day!')
      logTx('new account ' + nameOf(who) + ' (' + uuidOf(who) + ')')
    }
  } catch (e) { console.error('[Cash] login error: ' + e) }
})

// ------------------------------------------------------------ COMMANDS
// wrap every command so errors are shown, not hidden
function W(fn) { return ctx => safe(ctx, () => fn(ctx)) }

ServerEvents.commandRegistry(event => {
  let { commands: Commands, arguments: Arguments } = event

  function playerOf(ctx) {
    let p = ctx.source.player
    if (!p) { reply(ctx, '§cOnly players can use this.'); }
    return p
  }

  // ---------- /balance and /bal
  function balanceCmd(literal) {
    return Commands.literal(literal)
      .executes(W(ctx => {
        let p = playerOf(ctx); if (!p) return 0
        tell(p, 'You have §e' + fmt(getBal(ctx.source.server, p)))
        return 1
      }))
      .then(Commands.argument('player', Arguments.PLAYER.create(event))
        .executes(W(ctx => {
          let t = Arguments.PLAYER.getResult(ctx, 'player')
          reply(ctx, nameOf(t) + ' has §e' + fmt(getBal(ctx.source.server, t)))
          return 1
        })))
  }
  event.register(balanceCmd('balance'))
  event.register(balanceCmd('bal'))
  event.register(balanceCmd('cash'))

  // ---------- /pay <player> <amount>
  event.register(Commands.literal('pay')
    .then(Commands.argument('player', Arguments.PLAYER.create(event))
      .then(Commands.argument('amount', Arguments.INTEGER.create(event))
        .executes(W(ctx => {
          let p = playerOf(ctx); if (!p) return 0
          let server = ctx.source.server
          let t = Arguments.PLAYER.getResult(ctx, 'player')
          let amount = Arguments.INTEGER.getResult(ctx, 'amount')
          if (uuidOf(t) === uuidOf(p)) { tell(p, '§cYou can\'t pay yourself.'); return 0 }
          if (amount <= 0) { tell(p, '§cAmount must be more than 0.'); return 0 }
          if (getBal(server, p) < amount) { tell(p, '§cNot enough Cash. You have ' + fmt(getBal(server, p)) + '.'); return 0 }
          if (getBal(server, t) + amount > CASH.maxBalance) { tell(p, '§cThat would put them over the maximum balance.'); return 0 }
          addBal(server, p, -amount)
          addBal(server, t, amount)
          tell(p, '§aSent §e' + fmt(amount) + '§a to ' + nameOf(t) + '. You now have ' + fmt(getBal(server, p)) + '.')
          tell(t, '§a' + nameOf(p) + ' sent you §e' + fmt(amount) + '§a!')
          logTx(nameOf(p) + ' paid ' + nameOf(t) + ' ' + amount)
          return 1
        })))))

  // ---------- /daily
  event.register(Commands.literal('daily').executes(W(ctx => {
    let p = playerOf(ctx); if (!p) return 0
    let server = ctx.source.server
    let acc = account(server, uuidOf(p), nameOf(p)).tag
    let now = Date.now()
    let last = Number(acc.getLong('dailyAt'))
    let hour = 3600000
    if (last > 0 && now - last < CASH.dailyCooldownHours * hour) {
      let left = CASH.dailyCooldownHours * hour - (now - last)
      let h = Math.floor(left / hour), m = Math.ceil((left % hour) / 60000)
      tell(p, '§cAlready claimed! Come back in ' + h + 'h ' + m + 'm.')
      return 0
    }
    let streak = acc.getInt('streak')
    if (last > 0 && now - last <= CASH.dailyStreakWindowHours * hour) streak = streak + 1
    else streak = 1
    acc.putInt('streak', streak)
    acc.putLong('dailyAt', now)
    let days = Math.min(streak, CASH.dailyMaxStreak)
    let reward = CASH.dailyBase + CASH.dailyStreakBonus * (days - 1)
    addBal(server, p, reward)
    let msg = '§aDaily reward: §e' + fmt(reward) + '§a! Streak: §e' + streak + ' day' + (streak === 1 ? '' : 's')
    if (streak < CASH.dailyMaxStreak) msg += '§7 (come back tomorrow for more)'
    tell(p, msg)
    logTx(nameOf(p) + ' daily ' + reward + ' streak ' + streak)
    return 1
  })))

  // ---------- /baltop
  event.register(Commands.literal('baltop').executes(W(ctx => {
    let root = cashRoot(ctx.source.server)
    let list = []
    root.getAllKeys().forEach(k => {
      let t = root.getCompound(k)
      list.push([String(t.getString('name')), Number(t.getLong('bal'))])
    })
    list.sort((a, b) => b[1] - a[1])
    reply(ctx, '§eRichest players:')
    for (let i = 0; i < Math.min(10, list.length); i++) {
      reply(ctx, '§7' + (i + 1) + '. §f' + list[i][0] + ' §7- §e' + fmt(list[i][1]))
    }
    return 1
  })))

  // ---------- /withdraw <amount>  (Cash -> coins)
  event.register(Commands.literal('withdraw')
    .then(Commands.argument('amount', Arguments.INTEGER.create(event))
      .executes(W(ctx => {
        let p = playerOf(ctx); if (!p) return 0
        let server = ctx.source.server
        let amount = Arguments.INTEGER.getResult(ctx, 'amount')
        if (amount <= 0) { tell(p, '§cAmount must be more than 0.'); return 0 }
        if (getBal(server, p) < amount) { tell(p, '§cNot enough Cash. You have ' + fmt(getBal(server, p)) + '.'); return 0 }
        addBal(server, p, -amount)
        let left = amount
        CASH.coins.forEach(c => {
          let n = Math.floor(left / c[1])
          left -= n * c[1]
          while (n > 0) {
            let stack = Math.min(n, 64)
            p.give(Item.of(c[0], stack))
            n -= stack
          }
        })
        tell(p, '§aWithdrew §e' + fmt(amount) + '§a as coins. Balance: ' + fmt(getBal(server, p)))
        logTx(nameOf(p) + ' withdrew ' + amount)
        return 1
      }))))

  // ---------- /deposit  (all coins in inventory -> Cash)
  event.register(Commands.literal('deposit').executes(W(ctx => {
    let p = playerOf(ctx); if (!p) return 0
    let server = ctx.source.server
    let values = {}
    CASH.coins.forEach(c => { values[c[0]] = c[1] })
    let inv = p.inventory
    let total = 0
    for (let i = 0; i < inv.getSlots(); i++) {
      let st = inv.getStackInSlot(i)
      if (!st || st.isEmpty()) continue
      let v = values[String(st.id)]
      if (!v) continue
      let n = st.count
      inv.extractItem(i, n, false)
      total += v * n
    }
    if (total <= 0) { tell(p, '§cYou have no Numismatics coins on you.'); return 0 }
    addBal(server, p, total)
    tell(p, '§aDeposited §e' + fmt(total) + '§a. Balance: ' + fmt(getBal(server, p)))
    logTx(nameOf(p) + ' deposited ' + total)
    return 1
  })))

  // ---------- /sell [all]
  function sell(ctx, all) {
    let p = playerOf(ctx); if (!p) return 0
    let server = ctx.source.server
    let hand = p.mainHandItem
    if (!hand || hand.isEmpty()) { tell(p, '§cHold the item you want to sell.'); return 0 }
    let id = String(hand.id)
    let price = CASH.sell[id]
    if (!price) { tell(p, '§cThe server doesn\'t buy that item. See /sell prices'); return 0 }
    let count = hand.count
    p.mainHandItem = Item.empty
    if (all) {
      let inv = p.inventory
      for (let i = 0; i < inv.getSlots(); i++) {
        let st = inv.getStackInSlot(i)
        if (st && !st.isEmpty() && String(st.id) === id) { const n = st.count; inv.extractItem(i, n, false); count += n }
      }
    }
    let earned = price * count
    addBal(server, p, earned)
    tell(p, '§aSold ' + count + 'x for §e' + fmt(earned) + '§a. Balance: ' + fmt(getBal(server, p)))
    logTx(nameOf(p) + ' sold ' + count + ' ' + id + ' for ' + earned)
    return 1
  }
  event.register(Commands.literal('sell')
    .executes(W(ctx => sell(ctx, false)))
    .then(Commands.literal('all').executes(W(ctx => sell(ctx, true))))
    .then(Commands.literal('prices').executes(W(ctx => {
      reply(ctx, '§eThe server buys (price each):')
      Object.keys(CASH.sell).forEach(k => reply(ctx, '§7' + k + ' §f' + fmt(CASH.sell[k])))
      return 1
    }))))

  // ---------- /shop  and  /shop buy <key> [times]
  function buy(ctx, times) {
    let p = playerOf(ctx); if (!p) return 0
    let server = ctx.source.server
    let key = String(Arguments.WORD.getResult(ctx, 'item')).toLowerCase()
    let found = SHOP_ITEMS[key]
    let entry = found ? found.entry : null
    if (!entry) { tell(p, '§cNo shop item called "' + key + '". Type /shop to see the list.'); return 0 }
    if (times <= 0 || times > 64) { tell(p, '§cBuy between 1 and 64 at a time.'); return 0 }
    let cost = entry[2] * times
    if (getBal(server, p) < cost) { tell(p, '§cThat costs ' + fmt(cost) + ' but you have ' + fmt(getBal(server, p)) + '.'); return 0 }
    addBal(server, p, -cost)
    let n = entry[1] * times
    while (n > 0) { const s = Math.min(n, 64); p.give(Item.of(entry[0], s)); n -= s }
    tell(p, '§aBought ' + (entry[1] * times) + 'x ' + key + ' for §e' + fmt(cost) + '§a. Balance: ' + fmt(getBal(server, p)))
    logTx(nameOf(p) + ' bought ' + times + 'x ' + key + ' for ' + cost)
    return 1
  }
  function listShopCategories(ctx) {
    reply(ctx, '§eServer shop §7- pick a category: §f/shop <category>')
    Object.keys(CASH.shop).forEach(c => {
      reply(ctx, '§f' + c + ' §7- ' + CASH.shop[c].label + ' (' + Object.keys(CASH.shop[c].items).length + ' items)')
    })
    reply(ctx, '§7Buy with §f/shop buy <name> [times]')
    return 1
  }
  function listShopCategory(ctx) {
    let c = String(Arguments.WORD.getResult(ctx, 'category')).toLowerCase()
    let cat = CASH.shop[c]
    if (!cat) { reply(ctx, '§cNo category called "' + c + '".'); return listShopCategories(ctx) }
    reply(ctx, '§e' + cat.label + ' §7(/shop buy <name> [times])')
    Object.keys(cat.items).forEach(k => {
      let e = cat.items[k]
      reply(ctx, '§f' + k + ' §7- ' + e[1] + 'x ' + e[0] + ' for §e' + fmt(e[2]))
    })
    return 1
  }
  event.register(Commands.literal('shop')
    .executes(W(ctx => listShopCategories(ctx)))
    .then(Commands.literal('buy')
      .then(Commands.argument('item', Arguments.WORD.create(event))
        .executes(W(ctx => buy(ctx, 1)))
        .then(Commands.argument('times', Arguments.INTEGER.create(event))
          .executes(W(ctx => buy(ctx, Arguments.INTEGER.getResult(ctx, 'times')))))))
    .then(Commands.argument('category', Arguments.WORD.create(event))
      .executes(W(ctx => listShopCategory(ctx)))))

  // ---------- /eco (operators)
  function ecoAction(op) {
    return Commands.literal(op)
      .then(Commands.argument('player', Arguments.PLAYER.create(event))
        .then(Commands.argument('amount', Arguments.INTEGER.create(event))
          .executes(W(ctx => {
            let server = ctx.source.server
            let t = Arguments.PLAYER.getResult(ctx, 'player')
            let amount = Arguments.INTEGER.getResult(ctx, 'amount')
            if (amount < 0) { reply(ctx, '§cAmount can\'t be negative.'); return 0 }
            let nb
            if (op === 'give') nb = addBal(server, t, amount)
            else if (op === 'take') nb = addBal(server, t, -amount)
            else nb = setBal(server, t, amount)
            reply(ctx, nameOf(t) + ' now has §e' + fmt(nb))
            if (op === 'give') tell(t, '§aYou received §e' + fmt(amount) + '§a!')
            logTx('eco ' + op + ' ' + nameOf(t) + ' ' + amount + ' -> ' + nb)
            return 1
          }))))
  }
  event.register(Commands.literal('eco')
    .requires(src => src.hasPermission(2))
    .then(ecoAction('give'))
    .then(ecoAction('take'))
    .then(ecoAction('set'))
    .then(Commands.literal('balance')
      .then(Commands.argument('player', Arguments.PLAYER.create(event))
        .executes(W(ctx => {
          let t = Arguments.PLAYER.getResult(ctx, 'player')
          reply(ctx, nameOf(t) + ' has §e' + fmt(getBal(ctx.source.server, t)))
          return 1
        })))))
})

// ------------------------------------------------------------ STATS EXPORT
// Writes seedsfan/stats.json in the server folder every 5 minutes so the
// Discord control bot can post the leaderboard (Cash + quests completed).
// Playtime / kills / deaths come straight from Minecraft's own stats files.
const STATS_FILE = 'seedsfan/stats.json'
const STATS_EVERY_TICKS = 6000   // 5 minutes
const $UUID = Java.loadClass('java.util.UUID')
var $QuestFile = null
var $TeamsAPI = null
try { $QuestFile = Java.loadClass('dev.ftb.mods.ftbquests.quest.ServerQuestFile') } catch (e) { console.warn('[Cash] FTB Quests not found, no quest stats: ' + e) }
try { $TeamsAPI = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI') } catch (e) { console.warn('[Cash] FTB Teams not found, no quest stats: ' + e) }

function exportStats(server) {
  var root = cashRoot(server)
  var file = $QuestFile ? $QuestFile.INSTANCE : null
  var quests = []
  if (file) file.forAllQuests(q => { quests.push(q) })
  var teamCounts = {}
  var players = []
  root.getAllKeys().forEach(k => {
    var key = String(k)
    var t = root.getCompound(key)
    var entry = { uuid: key, name: String(t.getString('name')), cash: Number(t.getLong('bal')), quests: -1 }
    try {
      if (file && $TeamsAPI && key.indexOf('name:') !== 0) {
        var opt = $TeamsAPI.api().getManager().getTeamForPlayerID($UUID.fromString(key))
        if (opt.isPresent()) {
          var team = opt.get()
          var tid = String(team.getId())
          if (teamCounts[tid] === undefined) {
            var td = file.getNullableTeamData(team.getId())
            var n = 0
            if (td) { for (var i = 0; i < quests.length; i++) { if (td.isCompleted(quests[i])) n++ } }
            teamCounts[tid] = n
          }
          entry.quests = teamCounts[tid]
        }
      }
    } catch (e) { }
    players.push(entry)
  })
  JsonIO.write(STATS_FILE, { updated: Date.now(), totalQuests: quests.length, players: players })
}

var statsTicks = 0
ServerEvents.tick(event => {
  statsTicks++
  if (statsTicks < STATS_EVERY_TICKS) return
  statsTicks = 0
  try { exportStats(event.server) } catch (e) { console.error('[Cash] stats export failed: ' + e) }
})
ServerEvents.loaded(event => {
  try { exportStats(event.server) } catch (e) { console.error('[Cash] stats export failed: ' + e) }
})
