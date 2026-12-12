#!/bin/bash
# Wrapper for games/push.sh — also pushes snow-dash chain if exisitng.
set -e
cd "$(dirname "$0")"
./push.sh
