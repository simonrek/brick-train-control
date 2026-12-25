#!/bin/zsh
# Double-click to connect the train and open its page. Keep this window open; Ctrl-C brakes and quits.
cd "${0:A:h}" && rm -f commands && mkfifo commands || exit 1
export PYTHONUNBUFFERED=1 PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH"
command -v uv >/dev/null || { rm -f commands; echo "This needs uv: https://docs.astral.sh/uv/getting-started/installation/ Install it, then open this file again."; exit 1 }
python3 controller.py &
trap "rm -f commands; kill $! 2>/dev/null" EXIT
(sleep 1; open http://localhost:8017) &
# caffeinate: a sleeping Mac would leave the train running on its own
# train.py exits with an error when the hub is not found or drops out: look for it again
{ until caffeinate -i uv run train.py <> commands; do sleep 1; done } 2>&1 | tee status.txt
