// Seed's Fan Modpack - "what's new" text at the bottom of the title screen.
// To change it for the next update, just edit the lines below (keep the quotes and commas).
const WHATS_NEW = [
  "Seed's Fan Modpack v1.3.1 - What's new:",
  'NEW: The Undergarden + Ad Astra (space!), Polymorph, 3D Skin Layers',
  'Inventory sorting (Inventory Profiles Next), Lithium + Clumps, voice chat fixed'
]
const WHATS_NEW_COLOR = 0xAAAAAA // gray

const $TitleScreen = Java.loadClass('net.minecraft.client.gui.screens.TitleScreen')
const $ScreenRenderPost = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Post')

// Note: KubeJS's script engine doesn't give a `const` inside a loop a fresh value each time,
// so each line's position is worked out directly in the draw call.
NativeEvents.onEvent($ScreenRenderPost, event => {
  if (!(event.getScreen() instanceof $TitleScreen)) return
  var screen = event.getScreen()
  var graphics = event.getGuiGraphics()
  var count = WHATS_NEW.length
  for (var i = 0; i < count; i++) {
    graphics.drawCenteredString(Client.font, WHATS_NEW[i],
      Math.floor(screen.width / 2),
      screen.height - 12 - (count - 1 - i) * 10,
      WHATS_NEW_COLOR)
  }
})
