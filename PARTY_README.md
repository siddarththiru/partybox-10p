# PartyBox — Free 10-Player Local Party Console

Built on open-source **[Joinstick](https://github.com/raprav/joinstick)** (MIT), upgraded to support **10 simultaneous phones**, live per-game controller switching, nickname onboarding, and **6 diverse local party games** over home Wi-Fi.

## Quick Start (TV or Laptop)

1. Double-click **`start-party.bat`** (or run `npm start`).
2. Your browser opens **`http://localhost:3000`** — press **`F`** (or click **Fullscreen**) on your TV or laptop.
3. Guests on the **same Wi-Fi** scan the big **QR code** with their phone camera (or type the short URL + 4-letter room code). No app install or login needed!
4. Player 1 (VIP) can browse and launch games right from their phone, or you can click/use keyboard arrows on the laptop.

## Included Games (All 1–10 Players)

| Game | Style | Phone Controller |
|---|---|---|
| **🎨 Paint Party** | Territory turf war *(adapted from Joinstick)* | Landscape D-Pad + DASH + BOMB |
| **🏎️ Turbo Drift** | Top-down arcade racing (3 tracks, nitro & items) | Landscape D-Pad Steer + NITRO + ITEM |
| **⛄ Snowball Sumo** | Shrinking ice knock-off arena + ghost meteors | Landscape D-Pad + DASH + SNOW |
| **⚡ Neon Light Trails** | Tron light-cycle survival + phase/boost pickups | Landscape D-Pad Left/Right + BOOST + PHASE |
| **🎁 Hot Present** | Festive ticking gift-bomb tag elimination | Landscape D-Pad + DASH + DODGE |
| **🧠 Holiday Trivia Blitz** | 60+ questions across 3 packs, speed & streak bonuses | Portrait A / B / C / D answer cards on phones |

## Troubleshooting Home Wi-Fi

- **Phones can't load the QR link:**
  1. Make sure the laptop and phones are on the **same Wi-Fi network** (not Guest Wi-Fi with AP isolation).
  2. If Windows Firewall prompted on launch, click **Allow access** for Private networks — or run once in an elevated PowerShell:
     ```powershell
     New-NetFirewallRule -DisplayName "PartyBox Local Server" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
     ```
  3. If your laptop has VPN/Docker/Ethernet + Wi-Fi, use the **Wi-Fi address** dropdown under the QR code on the lobby screen to switch to your home `192.168.x.x` IP.
- **Testing solo on the laptop:** Toggle **🤖 Bots: ON** and use `WASD` / `Arrow keys` + `Space` / `Shift` (or keys `1–4` in Trivia) to play as Player 1.

## Open-Source Attribution

Built on [Joinstick](https://github.com/raprav/joinstick) by Rafa Prats (MIT License — see `LICENSE` and `THIRD_PARTY_NOTICES.md`). Paint Party is adapted from `examples/paint-party` in Joinstick.
