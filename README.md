# PalAutoBC — Palworld Dedicated Server & Management Dashboard

A high-performance, self-hosted Palworld dedicated server manager, automated backup & disaster recovery engine, and real-time web control panel for Ubuntu Linux.

![PalAutoBC](https://img.shields.io/badge/PalAutoBC-v1.1.0-A3E635?style=for-the-badge&logo=server)
![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=flat&logo=node.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=flat&logo=tailwind-css)
![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?style=flat&logo=sqlite)

---

## One-Line Fresh VPS Setup (Server + Dashboard)

Run this on a fresh **Ubuntu 22.04 / 24.04** VPS to automatically install **SteamCMD**, **Palworld Dedicated Server (App `2394010`)**, **Node.js 22**, **rclone**, **UFW firewall rules**, and the **PalAutoBC** dashboard:

```bash
curl -fsSL https://raw.githubusercontent.com/Zamir-MoN/PalAutoBC/main/scripts/setup-fresh-vps.sh | sudo bash
```

### One-Line Update (Existing VPS)

Pull the latest dashboard updates, rebuild, and restart without touching your running Palworld server or world saves:

```bash
cd /home/paladmin/PalAutoBC && git pull origin main && chmod +x scripts/*.sh && bash ./scripts/deploy.sh
```

---

## Accessing the Dashboard

- **Dashboard URL:** `http://YOUR_VPS_IP:3000`
- **Default Username:** `admin`
- **Default Password:** `PalAutoAdmin2026!`
- **Game Server Address:** `YOUR_VPS_IP:8211`

---

## Key Features

- **🚀 One-Command VPS Bootstrap:** Installs Palworld Dedicated Server + Dashboard + Firewall (`3000/tcp`, `8211/udp`, `27015/udp`, `25575/tcp`) in one shot.
- **🌐 Join IP & Password Bar:** One-click copy for `IP:Port` and server join password directly on the Dashboard overview.
- **💾 Default Local VPS Backups (Latest 3 Retained):** Every manual or scheduled daily backup saves locally to the VPS, automatically deletes older archives beyond the latest 3, and supports one-click **Download** to your PC and **Restore**.
- **☁️ Easy Google Drive Integration:** Optional Google Drive cloud sync configurable directly in the **Backups** UI (supports Easy Browser Sign-In, custom Google OAuth Client ID/Secret, and unlimited cloud retention).
- **🛠️ Full Server Configuration Editor:** Searchable visual UI covering all `PalWorldSettings.ini` parameters (multipliers, combat, breeding, guilds, PvP, network/API), plus a Raw INI editor and automatic SQLite rollback snapshots.
- **🖥️ Live Console & Player Manager:** Real-time `PalServer.log` streaming, RCON commands, accurate player counter, kick/ban, and world save controls.
- **🎨 Atmospheric Glassmorphism UI:** Custom Palworld background with subtle falling cyan/emerald particles and responsive system telemetry.

---

## System Architecture

- **Unified Backend & Web Server:** Node.js + Express + TypeScript on **Port 3000** (serves the React SPA, `/api/v1/*` REST API, and `/ws` WebSockets—no Nginx/Apache required).
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons + GSAP.
- **Game Server:** Palworld Dedicated Server on **Port 8211** (`/home/paladmin/palworld` in GNU Screen session `palworld`).
- **Database:** SQLite in WAL mode (`palautobc.sqlite`).

---

## Full Documentation

For the technical architecture, INI settings reference, and operational workflows, see [**PALAUTOBC_SYSTEM_GUIDE.md**](./PALAUTOBC_SYSTEM_GUIDE.md).

---

## License

Private / MIT License. Developed for PalAutoBC dedicated servers.
