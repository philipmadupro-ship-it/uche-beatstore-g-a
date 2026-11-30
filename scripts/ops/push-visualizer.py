#!/usr/bin/env python3
"""Send a rendered beat video to the U2C Beatstore (python3, standard library only).

    export U2C_STORE_URL=https://uche-beatstore-g-a.vercel.app
    export U2C_TOKEN=u2c_...            # Settings -> Access tokens
    python3 scripts/ops/push-visualizer.py TRACK_ID video.mp4 --aspect 9:16 --length 30 \
        [--stage nigredo] [--look exe] [--cues sheet.json] [--source python]

Same three calls the dashboard page and the Studio plugin make: presign, PUT the
bytes straight to storage, register. Exit status 0 only when the store accepted
the video.
"""
import argparse, json, os, sys, urllib.error, urllib.request


def call(method, url, token=None, body=None, headers=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    h = dict(headers or {})
    if body is not None:
        h["content-type"] = "application/json"
    if token:
        h["authorization"] = "Bearer " + token
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            payload = r.read()
            return r.status, (json.loads(payload) if payload and r.headers.get("content-type", "").startswith("application/json") else None)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except ValueError:
            return e.code, {}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("track_id")
    ap.add_argument("video")
    ap.add_argument("--aspect", required=True, choices=["9:16", "16:9"])
    ap.add_argument("--length", required=True, type=float, help="seconds")
    ap.add_argument("--stage", choices=["nigredo", "albedo", "citrinitas", "rubedo"])
    ap.add_argument("--look", choices=["exe", "lab", "scope", "player"])
    ap.add_argument("--cues", help="cue sheet .json saved from Studio")
    ap.add_argument("--source", default="python", choices=["studio-web", "studio-plugin", "studio-native", "python", "server-render"])
    a = ap.parse_args()

    base = os.environ.get("U2C_STORE_URL", "").rstrip("/")
    token = os.environ.get("U2C_TOKEN")
    if not base or not token:
        sys.exit("Set U2C_STORE_URL and U2C_TOKEN.")
    with open(a.video, "rb") as f:
        video = f.read()
    cues = json.load(open(a.cues)) if a.cues else None
    track = f"{base}/api/tracks/{a.track_id}/visualizer"

    status, pre = call("POST", track + "/presign", token, {"size_bytes": len(video)})
    if status != 200:
        sys.exit(f"presign failed ({status}): {(pre or {}).get('error')}")
    url = pre["uploadUrl"]
    same_origin = url.startswith("/")
    status, _ = call(pre["method"], base + url if same_origin else url, token if same_origin else None, headers=pre["headers"], raw=video)
    if status >= 300:
        sys.exit(f"upload failed ({status})")
    status, reg = call("POST", track, token, {
        "upload_id": pre["uploadId"], "aspect": a.aspect, "length_s": a.length,
        "stage": a.stage, "look": a.look, "source": a.source, "cue_sheet": cues,
    })
    if status != 201:
        sys.exit(f"register failed ({status}): {(reg or {}).get('error')}")
    print("sent:", reg["visualizer"]["id"])


if __name__ == "__main__":
    main()
