#!/usr/bin/env bash
# Proposes, signs and executes a Safe (v1.3+/1.4.1) transaction with cast, no Safe web app needed.
#
# 1. Anyone computes the transaction hash:
#      scripts/safe/safe-tx.sh hash --rpc-url RPC --safe SAFE --to TARGET --data CALLDATA
# 2. Each owner signs that hash on their own machine (Ledger/Trezor/keystore/private key):
#      scripts/safe/safe-tx.sh sign --hash 0x... -- --ledger
#    It prints "OWNER_ADDRESS:SIGNATURE"; send that line to whoever executes.
# 3. Anyone executes once enough owners signed (the executor pays gas, it need not be an owner):
#      scripts/safe/safe-tx.sh exec --rpc-url RPC --safe SAFE --to TARGET --data CALLDATA \
#        --sig 0xOwnerA:0xsig... --sig 0xOwnerB:0xsig... -- --account deployer
#
# Build CALLDATA with cast, e.g.: cast calldata "acceptOwnership()"
#
# Several calls in one Safe transaction: give --call TARGET:CALLDATA once per call instead of
# --to/--data (hash and exec take the same list). They go through Safe's MultiSendCallOnly v1.4.1
# (DELEGATECALL to that library, which can only CALL out), run in order, and all revert together.
#   scripts/safe/safe-tx.sh hash --rpc-url RPC --safe SAFE \
#     --call 0xFactory:$(cast calldata "acceptOwnership()") --call 0xHook:$(cast calldata "setFactory(address)" 0xFactory)
# The hash commits to the Safe's current nonce: sign and execute before any other Safe tx.
set -euo pipefail

ZERO=0x0000000000000000000000000000000000000000
MULTISEND_CALL_ONLY=0x9641d764fc13c8B624c04430C7356C1C7C8102e2   # Safe v1.4.1 canonical deployment
cmd="${1:-}"; shift || true

rpc="" safe="" to="" data="0x" value=0 nonce="" hash="" sigs=() calls=() operation=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --rpc-url) rpc="$2"; shift 2 ;;
    --safe) safe="$2"; shift 2 ;;
    --to) to="$2"; shift 2 ;;
    --data) data="$2"; shift 2 ;;
    --value) value="$2"; shift 2 ;;
    --nonce) nonce="$2"; shift 2 ;;
    --hash) hash="$2"; shift 2 ;;
    --sig) sigs+=("$2"); shift 2 ;;
    --call) calls+=("$2"); shift 2 ;;
    --) shift; break ;;
    *) echo "Unknown option $1" >&2; exit 2 ;;
  esac
done
extra=("$@")

# --call list -> one MultiSendCallOnly transaction (operation 1 = DELEGATECALL to the library)
if (( ${#calls[@]} > 0 )); then
  [[ -z "$to" && "$data" == "0x" && "$value" == 0 ]] || { echo "Use either --to/--data/--value or --call, not both" >&2; exit 2; }
  packed=""
  for c in "${calls[@]}"; do
    target="${c%%:*}" cdata="${c#*:}"
    [[ "$target" =~ ^0x[0-9a-fA-F]{40}$ && "$cdata" =~ ^0x([0-9a-fA-F]{2})*$ ]] || { echo "Bad --call $c (want 0xTARGET:0xCALLDATA)" >&2; exit 2; }
    hex="${cdata#0x}"
    # operation (1 byte, 0 = CALL) | to (20) | value (32) | data length (32) | data
    packed+="00${target#0x}$(printf '%064x' 0)$(printf '%064x' $(( ${#hex} / 2 )))${hex}"
  done
  to=$MULTISEND_CALL_ONLY
  data=$(cast calldata "multiSend(bytes)" "0x$packed")
  operation=1
fi

tx_hash() {
  local n="${nonce:-$(cast call "$safe" "nonce()(uint256)" --rpc-url "$rpc")}"
  cast call "$safe" \
    "getTransactionHash(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,uint256)(bytes32)" \
    "$to" "$value" "$data" "$operation" 0 0 0 "$ZERO" "$ZERO" "$n" --rpc-url "$rpc"
}

case "$cmd" in
  hash)
    [[ -n "$rpc" && -n "$safe" && -n "$to" ]] || { echo "hash needs --rpc-url --safe --to [--data] [--value] (or --call ...)" >&2; exit 2; }
    echo "Safe:   $safe (nonce $(cast call "$safe" "nonce()(uint256)" --rpc-url "$rpc"))"
    if (( ${#calls[@]} > 0 )); then
      echo "Batch:  ${#calls[@]} calls via MultiSendCallOnly $to (operation 1)"
      i=1; for c in "${calls[@]}"; do echo "  $i. ${c%%:*}  $(cast 4byte-decode "${c#*:}" 2>/dev/null | head -1 | sed 's/^1) //' || true)  ${c#*:}"; i=$((i + 1)); done
    else
      echo "Call:   $to value=$value data=$data"
    fi
    echo "Hash:   $(tx_hash)"
    ;;
  sign)
    [[ -n "$hash" ]] || { echo "sign needs --hash and signer flags after --" >&2; exit 2; }
    # Signs the raw 32-byte hash (v = 27/28), which Safe verifies with ecrecover.
    sig=$(cast wallet sign --no-hash "$hash" "${extra[@]}")
    addr=$(cast wallet address "${extra[@]}")
    echo "$addr:$sig"
    ;;
  exec)
    [[ -n "$rpc" && -n "$safe" && -n "$to" && ${#sigs[@]} -gt 0 ]] || {
      echo "exec needs --rpc-url --safe --to [--data] (or --call ...) --sig ADDR:SIG... -- <cast send signer flags>" >&2; exit 2; }
    threshold=$(cast call "$safe" "getThreshold()(uint256)" --rpc-url "$rpc")
    (( ${#sigs[@]} >= threshold )) || { echo "Need $threshold signatures, have ${#sigs[@]}" >&2; exit 1; }
    expected=$(tx_hash)
    # Safe requires signatures ordered by owner address, ascending.
    packed=0x
    while IFS=: read -r owner sig; do
      recovered=$(cast wallet verify --address "$owner" --no-hash "$expected" "$sig" >/dev/null 2>&1 && echo ok || echo bad)
      [[ "$recovered" == ok ]] || { echo "Signature from $owner does not match hash $expected" >&2; exit 1; }
      packed+="${sig#0x}"
    done < <(printf '%s\n' "${sigs[@]}" | tr 'A-F' 'a-f' | sort)
    cast send "$safe" \
      "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)" \
      "$to" "$value" "$data" "$operation" 0 0 0 "$ZERO" "$ZERO" "$packed" --rpc-url "$rpc" "${extra[@]}"
    ;;
  *)
    sed -n '2,23p' "$0" >&2
    exit 2
    ;;
esac
