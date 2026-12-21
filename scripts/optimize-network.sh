#!/usr/bin/env bash
# ==============================================================================
# PalAutoBC — Linux UDP Buffer & Unreal Engine Network Optimizer
# Reduces packet loss, rubberbanding, and red Wi-Fi warnings in Palworld.
# ==============================================================================
set -euo pipefail

PALWORLD_DIR="${1:-/home/paladmin/palworld}"
ENGINE_INI="${PALWORLD_DIR}/Pal/Saved/Config/LinuxServer/Engine.ini"

echo "[Network] Applying Linux kernel UDP socket buffer tuning..."
cat <<EOF | sudo tee /etc/sysctl.d/99-palworld-network.conf > /dev/null
net.core.rmem_max=26214400
net.core.rmem_default=26214400
net.core.wmem_max=26214400
net.core.wmem_default=26214400
net.core.netdev_max_backlog=16384
EOF
sudo sysctl -p /etc/sysctl.d/99-palworld-network.conf >/dev/null 2>&1 || true

if [ -d "${PALWORLD_DIR}" ]; then
  mkdir -p "$(dirname "${ENGINE_INI}")"
  if [ ! -f "${ENGINE_INI}" ] || ! grep -q "MaxInternetClientRate" "${ENGINE_INI}" 2>/dev/null; then
    echo "[Network] Raising Unreal Engine client bandwidth limits in Engine.ini..."
    cat <<EOF >> "${ENGINE_INI}"

[/Script/OnlineSubsystemUtils.IpNetDriver]
MaxClientRate=100000
MaxInternetClientRate=100000

[/Script/Engine.Player]
ConfiguredInternetSpeed=100000
ConfiguredLanSpeed=100000
EOF
  fi
fi

echo "[Network] Palworld network optimization complete."
