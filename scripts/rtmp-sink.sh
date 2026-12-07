#!/bin/sh
# Local RTMP sink for testing VisualTalk Pro streaming without an external
# provider: ffmpeg listens on :1935 and either discards what arrives or keeps
# it as an .flv file.
#
#   scripts/rtmp-sink.sh            # discard (watch the log to see it flow)
#   scripts/rtmp-sink.sh out.flv    # keep the stream
#
# Point the Stream dialog at rtmp://127.0.0.1:1935/vt/test when the egress
# worker runs on the host, or rtmp://host.docker.internal:1935/vt/test when it
# runs inside Docker (macOS/Windows; on Linux add --add-host=host.docker.internal:host-gateway).
set -eu

if ! command -v ffmpeg >/dev/null 2>&1; then
    echo "ffmpeg not found on PATH — install it or use the bundled Pro check." >&2
    exit 1
fi

OUT="${1:-null}"

if [ "$OUT" = "null" ]; then
    echo "Listening on rtmp://0.0.0.0:1935/vt/test — discarding what arrives."
    exec ffmpeg -hide_banner -listen 1 -i rtmp://0.0.0.0:1935/vt/test -c copy -f null -
else
    echo "Listening on rtmp://0.0.0.0:1935/vt/test — writing to $OUT"
    exec ffmpeg -hide_banner -listen 1 -i rtmp://0.0.0.0:1935/vt/test -c copy -y "$OUT"
fi
