import subprocess
import tempfile
import unittest
from pathlib import Path

from verify_video import check


class VideoTest(unittest.TestCase):
    def generate(self, filter_expr):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "test.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                        "testsrc2=size=128x72:rate=24:duration=1", "-vf", filter_expr,
                        "-fps_mode", "vfr", "-c:v", "libx264", str(path)], check=True)
        return path

    def test_plan(self):
        path = self.generate("null")
        check(path, 24, 24)
        for fps, count in [(24, 25), (30, 24)]:
            with self.assertRaises(ValueError):
                check(path, fps, count)
        path.write_bytes(path.read_bytes()[:100])
        with self.assertRaises((ValueError, subprocess.CalledProcessError)):
            check(path, 24, 24)

    def test_gap(self):
        with self.assertRaisesRegex(ValueError, "timestamp"):
            check(self.generate("trim=end_frame=23,setpts=PTS+gte(N\\,12)"), 24, 23)


if __name__ == "__main__":
    unittest.main()
