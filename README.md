# Seed's Fan Modpack

Auto-update files for Seed's Fan Server (NeoForge 1.21.1).

Players don't download anything from here. Prism Launcher reads `pack.toml` every time
they press Play and pulls in whatever changed.

- `mods/` – one small file per mod that says where to download it (Modrinth/CurseForge)
- `config/`, `kubejs/` – pack settings and scripts
- `index.toml` – list of every file with its checksum

Files marked `preserve` in `index.toml` (client settings like minimap and shaders) are only
written on first install, so players keep their own tweaks.

The Discord bot config is deliberately **not** in this repo.
