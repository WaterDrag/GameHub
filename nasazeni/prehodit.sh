#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
#  Přehodí nahranou verzi (~/gamehub-nove) na místo běžící (~/gamehub).
#  Pouští ho nasadit.bat přímo na serveru.
#
#  - server/data (přátelé, svs-sync) a server/.secret se VŽDY berou
#    z běžící verze. Co by přišlo z počítače, se zahodí.
#  - Když se cokoli nepovede nebo nová verze neodpoví, vrátí se stará.
#  - Stará verze i s daty zůstává v ~/gamehub-stare do dalšího nasazení.
# ─────────────────────────────────────────────────────────────
set -Eeuo pipefail

DOMOV="${GH_DOMOV:-$HOME}"
BEZI="$DOMOV/gamehub"
NOVA="$DOMOV/gamehub-nove"
STARA="$DOMOV/gamehub-stare"
ADRESA="${GH_TEST_ADRESA:-http://localhost:3000/}"
POKUSU="${GH_TEST_POKUSU:-20}"

exec 9> "$DOMOV/.gamehub-nasazeni.lock"
flock -n 9 || { echo "  Uz bezi jine nasazeni, koncim."; exit 1; }

odpovida() {
  local i
  for ((i = 0; i < POKUSU; i++)); do
    sleep 1
    if systemctl is-active --quiet gamehub && curl -fs -o /dev/null -m 5 "$ADRESA"; then return 0; fi
  done
  return 1
}

faze=priprava
konec() {
  local kod=$?
  trap - EXIT
  [ "$faze" = hotovo ] && exit 0
  set +e
  if [ "$faze" = priprava ]; then
    echo "  Nasazeni selhalo pri priprave. Stara verze bezi beze zmeny."
  else
    echo "  Nasazeni selhalo, vracim starou verzi..."
    sudo systemctl stop gamehub
    if [ "$faze" = prehozeno ]; then
      rm -rf "$NOVA"
      mv "$BEZI" "$NOVA"
    fi
    # Bez predchozi verze (prvni nasazeni) neni co vracet.
    [ ! -d "$BEZI" ] && [ -d "$STARA" ] && mv "$STARA" "$BEZI"
    if [ -d "$BEZI" ] && sudo systemctl start gamehub && odpovida; then
      echo "  Stara verze zase bezi. Nepovedena zustala v $NOVA."
    else
      echo "  POZOR: starou verzi se nepodarilo spustit, server ted nebezi."
    fi
  fi
  [ "$kod" -eq 0 ] && kod=1
  exit "$kod"
}
trap konec EXIT
trap 'exit 1' HUP INT TERM

# ── 1. Příprava, zatímco stará verze běží ────────────────────
[ -f "$NOVA/server/index.js" ] && [ -f "$NOVA/package.json" ] || { echo "  Nahrana verze neni cela."; exit 1; }
cd "$NOVA"
npm ci --omit=dev --silent
node --check server/index.js
rm -rf "$NOVA/server/data" "$NOVA/server/.secret"

# Kdyby minulé nasazení spadlo přesně mezi oběma přejmenováními,
# jsou data jen ve staré složce.
if [ ! -d "$BEZI" ] && [ -d "$STARA" ]; then mv "$STARA" "$BEZI"; fi

# ── 2. Přehození ─────────────────────────────────────────────
# Data se kopírují až po zastavení, jinak by se ztratily poslední zápisy.
faze=zastaveno
if [ -d "$BEZI" ]; then
  sudo systemctl stop gamehub
  if [ -d "$BEZI/server/data" ]; then
    cp -a "$BEZI/server/data" "$NOVA/server/data"
    diff -r "$BEZI/server/data" "$NOVA/server/data" > /dev/null
  fi
  if [ -f "$BEZI/server/.secret" ]; then cp -a "$BEZI/server/.secret" "$NOVA/server/.secret"; fi
  rm -rf "$STARA"
  mv "$BEZI" "$STARA"
fi
mv "$NOVA" "$BEZI"
faze=prehozeno
cd "$BEZI"
sudo systemctl start gamehub

# ── 3. Odpovídá nová verze? ──────────────────────────────────
if odpovida; then
  faze=hotovo
  echo "  Nova verze bezi, data na serveru zustala."
  exit 0
fi
echo "  Nova verze neodpovida."
exit 1
