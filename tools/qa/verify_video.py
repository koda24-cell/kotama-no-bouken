"""Check a local fixed-rate PV against its capture plan, using CPU decoding."""
import argparse
import json
import subprocess
from fractions import Fraction
from pathlib import Path


def check(path, fps, count):
    if not path.is_file() or fps <= 0 or count <= 0:
        raise ValueError("Expected a file and positive fps/frame count")
    source = ["-v", "error", "-protocol_whitelist", "file", "-i", str(path.resolve())]
    result = subprocess.run([
        "ffprobe", *source, "-select_streams", "v:0", "-show_entries",
        "stream=time_base,avg_frame_rate:frame=best_effort_timestamp", "-of", "json"
    ], check=True, capture_output=True)
    if result.stderr:
        raise ValueError("Probe reported decoding errors")
    data = json.loads(result.stdout)
    if not data.get("streams"):
        raise ValueError("No video stream")
    stream = data["streams"][0]
    frames = data.get("frames", [])
    if len(frames) != count:
        raise ValueError(f"Expected {count} frames, decoded {len(frames)}")
    tick = Fraction(stream["time_base"])
    times = [int(frame["best_effort_timestamp"]) for frame in frames]
    for index, stamp in enumerate(times):
        if ((index and stamp <= times[index - 1])
                or abs((stamp - times[0]) * tick - Fraction(index, fps)) > tick):
            raise ValueError(f"Invalid timestamp at frame {index}")
    if Fraction(stream["avg_frame_rate"]) != fps:
        raise ValueError("FPS mismatch")
    subprocess.run(["ffmpeg", "-nostdin", "-xerror", *source, "-map", "0:v:0",
                    "-map", "0:a?", "-f", "null", "-"], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("--fps", required=True, type=Fraction)
    parser.add_argument("--frames", required=True, type=int)
    args = parser.parse_args()
    try:
        check(args.video, args.fps, args.frames)
    except (OSError, ValueError, KeyError, ZeroDivisionError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))
    print(f"Decoded {args.frames} frames at {args.fps} fps")
