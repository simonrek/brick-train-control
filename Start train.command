#!/bin/zsh
# Double-click to connect the train and open its page. Keep this window open; Ctrl-C brakes and quits.
cd "${0:A:h}" || exit 1
# a second start would take the commands away from the first one, and its train could not be stopped
zmodload zsh/system
if curl -s -o /dev/null http://localhost:8017 && open http://localhost:8017 || ! zsystem flock -t 0 "${0:A}" 2>/dev/null; then
  echo "The app is already running, in another window. If it is not, another program uses port 8017."
  exit
fi
rm -f commands status.json && mkfifo commands || exit 1
export PYTHONUNBUFFERED=1 PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH"
# uv gets Python and the Bluetooth library; it is missing only the first time
if ! command -v uv >/dev/null; then
  echo "This app needs one free helper program, uv, which gets the Bluetooth parts. It comes from https://astral.sh/uv"
  read -q "?Download and install it now? Press y for yes, any other key for no: " && echo && curl -LsSf https://astral.sh/uv/install.sh | UV_NO_MODIFY_PATH=1 sh
  command -v uv >/dev/null || { rm -f commands; echo "\nuv is not installed, so the app cannot start. Open this file again to try once more."; exit 1 }
fi
# without internet the first start fails, as Python is not there yet: try again until it is
until uv run controller.py --check >/dev/null; do sleep 3; done
uv run controller.py &
trap "rm -f commands; kill $! 2>/dev/null" EXIT
# the first start may have to download Python, so wait for the page
(for i in {1..300}; do curl -s -o /dev/null http://localhost:8017 && open http://localhost:8017 && break; sleep 1; done) &
# caffeinate: a sleeping Mac would leave the train running on its own
# train.py exits with an error when the hub is not found or drops out: look for it again
{ until rm -f status.json; caffeinate -i uv run train.py <> commands; do sleep 1; done } 2>&1 | tee status.txt
