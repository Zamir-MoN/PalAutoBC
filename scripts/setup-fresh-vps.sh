#!/usr/bin/env bash
# ==============================================================================
# PalAutoBC — Fresh Ubuntu VPS One-Line Installer (Palworld Server + Dashboard)
# ==============================================================================
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

REPO_URL="${PALAUTOBC_REPO:-https://github.com/Zamir-MoN/PalAutoBC.git}"

if [ "$(id -u)" -ne 0 ]; then
  echo "[ERROR] Please run this script with sudo or as root."
  exit 1
fi

# Determine non-root user for Palworld & PalAutoBC (PalServer refuses to run as root)
if [ -n "${SUDO_USER:-}" ] && [ "${SUDO_USER}" != "root" ]; then
  TARGET_USER="${SUDO_USER}"
elif id -u paladmin >/dev/null 2>&1; then
  TARGET_USER="paladmin"
else
  TARGET_USER="paladmin"
  useradd -m -s /bin/bash "${TARGET_USER}"
  echo "${TARGET_USER} ALL=(ALL) NOPASSWD:ALL" > "/etc/sudoers.d/${TARGET_USER}"
  chmod 0440 "/etc/sudoers.d/${TARGET_USER}"
fi

TARGET_HOME="$(eval echo "~${TARGET_USER}")"
PALWORLD_DIR="${TARGET_HOME}/palworld"
APP_DIR="${TARGET_HOME}/PalAutoBC"

echo "=== PalAutoBC Fresh VPS Setup ==="
echo "Target User : ${TARGET_USER}"
echo "Palworld Dir: ${PALWORLD_DIR}"
echo "Dashboard   : ${APP_DIR}"

echo "[1/6] Installing system dependencies & SteamCMD..."
dpkg --add-architecture i386
apt-get update -y
apt-get install -y software-properties-common curl git screen unzip zip build-essential python3 sqlite3 rclone ufw ca-certificates gnupg
add-apt-repository -y multiverse || true
apt-get update -y
echo "steam steam/question select I AGREE" | debconf-set-selections
echo "steam steam/license note ''" | debconf-set-selections
apt-get install -y lib32gcc-s1 steamcmd

echo "[2/6] Installing Node.js 22.x..."
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "[3/6] Installing Palworld Dedicated Server (App ID 2394010)..."
mkdir -p "${PALWORLD_DIR}" "${TARGET_HOME}/.steam/sdk64"
chown -R "${TARGET_USER}:${TARGET_USER}" "${PALWORLD_DIR}" "${TARGET_HOME}/.steam"

STEAMCMD_BIN="$(command -v steamcmd || echo /usr/games/steamcmd)"
su - "${TARGET_USER}" -c "${STEAMCMD_BIN} +force_install_dir '${PALWORLD_DIR}' +login anonymous +app_update 2394010 validate +quit"

# Link steamclient.so if needed by PalServer
if [ -f "/usr/games/steamcmd" ] && [ -f "${TARGET_HOME}/.local/share/Steam/steamcmd/linux64/steamclient.so" ]; then
  ln -sf "${TARGET_HOME}/.local/share/Steam/steamcmd/linux64/steamclient.so" "${TARGET_HOME}/.steam/sdk64/steamclient.so"
elif [ -f "${PALWORLD_DIR}/linux64/steamclient.so" ]; then
  ln -sf "${PALWORLD_DIR}/linux64/steamclient.so" "${TARGET_HOME}/.steam/sdk64/steamclient.so"
fi

# Seed default PalWorldSettings.ini if missing
INI_DIR="${PALWORLD_DIR}/Pal/Saved/Config/LinuxServer"
mkdir -p "${INI_DIR}"
if [ ! -f "${INI_DIR}/PalWorldSettings.ini" ] && [ -f "${PALWORLD_DIR}/DefaultPalWorldSettings.ini" ]; then
  cp "${PALWORLD_DIR}/DefaultPalWorldSettings.ini" "${INI_DIR}/PalWorldSettings.ini"
fi
chown -R "${TARGET_USER}:${TARGET_USER}" "${PALWORLD_DIR}" "${TARGET_HOME}/.steam"

echo "[4/6] Cloning & deploying PalAutoBC Dashboard..."
if [ -d "${APP_DIR}/.git" ]; then
  su - "${TARGET_USER}" -c "cd '${APP_DIR}' && git pull"
else
  su - "${TARGET_USER}" -c "git clone '${REPO_URL}' '${APP_DIR}'"
fi

# Ensure TARGET_USER can run sudo systemctl in deploy.sh without a password prompt
if [ ! -f "/etc/sudoers.d/${TARGET_USER}" ]; then
  echo "${TARGET_USER} ALL=(ALL) NOPASSWD: /bin/systemctl, /usr/bin/systemctl, /usr/bin/tee" > "/etc/sudoers.d/${TARGET_USER}-palautobc"
  chmod 0440 "/etc/sudoers.d/${TARGET_USER}-palautobc"
fi

su - "${TARGET_USER}" -c "cd '${APP_DIR}' && chmod +x scripts/*.sh && bash ./scripts/deploy.sh"
bash "${APP_DIR}/scripts/optimize-network.sh" "${PALWORLD_DIR}" || true

echo "[5/6] Configuring firewall (UFW)..."
if command -v ufw >/dev/null 2>&1; then
  ufw allow 22/tcp >/dev/null || true
  ufw allow 3000/tcp >/dev/null || true
  ufw allow 8211/udp >/dev/null || true
  ufw allow 27015/udp >/dev/null || true
  ufw allow 25575/tcp >/dev/null || true
  ufw --force enable >/dev/null || true
fi

echo "[6/6] Starting Palworld Dedicated Server..."
su - "${TARGET_USER}" -c "PALWORLD_DIR='${PALWORLD_DIR}' bash '${APP_DIR}/scripts/server-start.sh'"

VPS_IP="$(curl -fsSL https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
echo "========================================================================"
echo "  Palworld Server + PalAutoBC Dashboard are LIVE!"
echo "  Dashboard URL : http://${VPS_IP}:3000"
echo "  Game Server   : ${VPS_IP}:8211"
echo "  Palworld Path : ${PALWORLD_DIR}"
echo "  Default Login : admin / PalAutoAdmin2026!"
echo "========================================================================"
