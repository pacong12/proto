#!/usr/bin/env bash
# Rehearses the GT-04 emergency guardian on a local fork of a goton chain: nothing is broadcast.
#
#   scripts/safe/rehearse-guardian.sh robinhood|arc|elysium [GUARDIAN]
#
# On an anvil fork it impersonates the Safe, sets GUARDIAN (default: anvil's first test account)
# on the factory and the hook, then checks that:
#   1. the guardian can pause the factory and the hook,
#   2. the guardian cannot unpause either of them, or change the guardian,
#   3. the Safe can unpause both.
#
# Rehearse on a fork, never on mainnet: GotonV4Hook.unpause() keeps nextPauseAt, so a real pause
# blocks the next one for up to six days (PAUSE_MAX plus PAUSE_COOLDOWN).
set -euo pipefail

SAFE=0xCdE0e8c83D44ACd96636567027637CaC065A043a
case "${1:-}" in
  robinhood) RPC=https://rpc.mainnet.chain.robinhood.com
             FACTORY=0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64 HOOK=0x02c618481f48159AA40C7D081B387056D0df20CC ;;
  arc)       RPC=https://rpc.mainnet.arc.io
             FACTORY=0x73487Dc20dbD4086e3a679f98634BaA6B273C4b0 HOOK=0x02c618481f48159AA40C7D081B387056D0df20CC ;;
  elysium)   RPC=https://rpc.elysium.kinetiq.xyz
             FACTORY=0xf08b4B11568d4ca962e8C71A1B28d6051b405E51 HOOK=0x0bEEbD2FF17C13943cB33a0249F7ae357786e0Cc ;;
  *) echo "usage: $0 robinhood|arc|elysium [GUARDIAN]" >&2; exit 2 ;;
esac
GUARDIAN="${2:-0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266}"
PORT="${PORT:-8546}"
L="http://127.0.0.1:$PORT"

anvil --fork-url "$RPC" --port "$PORT" --silent &
ANVIL=$!
trap 'kill $ANVIL 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do cast chain-id --rpc-url "$L" >/dev/null 2>&1 && break; sleep 1; done

fund_and_impersonate() {
  cast rpc --rpc-url "$L" anvil_setBalance "$1" 0x56BC75E2D63100000 >/dev/null
  cast rpc --rpc-url "$L" anvil_impersonateAccount "$1" >/dev/null
}
send() { cast send --rpc-url "$L" --unlocked --from "$1" "$2" "$3" "${@:4}" >/dev/null; }
must_revert() {
  if cast send --rpc-url "$L" --unlocked --from "$1" "$2" "$3" "${@:4}" >/dev/null 2>&1; then
    echo "FAIL: $3 on $2 from $1 should revert" >&2; exit 1
  fi
}
check() { [[ "$2" == "$3" ]] || { echo "FAIL: $1: got $2, want $3" >&2; exit 1; }; echo "ok   $1"; }
lower() { tr '[:upper:]' '[:lower:]'; }

fund_and_impersonate "$SAFE"
fund_and_impersonate "$GUARDIAN"
echo "chain $1, guardian $GUARDIAN (fork of $RPC)"

send "$SAFE" "$FACTORY" "setGuardian(address)" "$GUARDIAN"
send "$SAFE" "$HOOK" "setGuardian(address)" "$GUARDIAN"
check "factory guardian set" "$(cast call --rpc-url "$L" "$FACTORY" "guardian()(address)" | lower)" "$(echo "$GUARDIAN" | lower)"
check "hook guardian set" "$(cast call --rpc-url "$L" "$HOOK" "guardian()(address)" | lower)" "$(echo "$GUARDIAN" | lower)"

send "$GUARDIAN" "$FACTORY" "pause()"
check "guardian paused the factory" "$(cast call --rpc-url "$L" "$FACTORY" "paused()(bool)")" "true"
send "$GUARDIAN" "$HOOK" "pause()"
now=$(cast block --rpc-url "$L" latest --field timestamp)
until=$(cast call --rpc-url "$L" "$HOOK" "pausedUntil()(uint256)" | awk '{print $1}')
check "guardian paused the hook" "$([[ $until -gt $now ]] && echo yes)" "yes"

must_revert "$GUARDIAN" "$FACTORY" "unpause()"
must_revert "$GUARDIAN" "$HOOK" "unpause()"
must_revert "$GUARDIAN" "$FACTORY" "setGuardian(address)" "$GUARDIAN"
must_revert "$GUARDIAN" "$HOOK" "setGuardian(address)" "$GUARDIAN"
echo "ok   guardian cannot unpause or change the guardian"

send "$SAFE" "$FACTORY" "unpause()"
send "$SAFE" "$HOOK" "unpause()"
check "Safe unpaused the factory" "$(cast call --rpc-url "$L" "$FACTORY" "paused()(bool)")" "false"
check "Safe unpaused the hook" "$(cast call --rpc-url "$L" "$HOOK" "pausedUntil()(uint256)" | awk '{print $1}')" "0"
echo "rehearsal passed on $1"
