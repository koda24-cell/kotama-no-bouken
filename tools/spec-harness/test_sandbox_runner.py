import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
import subprocess
import sandbox_runner as runner

IMAGE = "sha256:" + "a" * 64

class SandboxRunnerTests(unittest.TestCase):
    def args(self, profile="probe"):
        return runner.create_args("/tmp/config", "sandbox-fixture", IMAGE, Path("/tmp/input"), profile)

    def test_required_boundaries(self):
        args = self.args()
        for flag in ("--pull=never", "--network=none", "--cap-drop=ALL",
                     "--security-opt=no-new-privileges", "--read-only",
                     "--cpus=1", "--memory=512m", "--memory-swap=512m",
                     "--pids-limit=64", "--log-driver=none"):
            self.assertIn(flag, args)
        self.assertEqual(args[args.index("--user") + 1], "10001:10001")
        self.assertEqual(args[args.index("--mount") + 1],
                         "type=bind,source=/tmp/input,target=/workspace,readonly")
        self.assertNotIn("--privileged", args)
        self.assertNotIn("--env", args)
        self.assertNotIn("--env-file", args)
        self.assertEqual(args[:3], ["docker", "--host", "unix:///var/run/docker.sock"])

    def test_fixed_task(self):
        self.assertEqual(self.args("test-loop")[-8:], ["-I", "-B", "-m", "unittest",
                         "discover", "-s", "/workspace", "-p", "test_test_loop_decision.py"][-8:])
        with self.assertRaises(ValueError):
            self.args("arbitrary-shell")

    def test_reject_tag_and_mount_injection(self):
        for image, source in (("python:latest", "/tmp/input"), (IMAGE, "/tmp/input,readonly=false")):
            with self.subTest(image=image, source=source), self.assertRaises(ValueError):
                runner.create_args("/tmp/config", "fixture", image, source, "probe")

    @patch.object(Path, "is_socket", return_value=False)
    def test_no_local_docker_stops(self, _):
        with self.assertRaises(ValueError):
            runner.execute("probe", IMAGE, None, 120)

    @patch.object(Path, "is_socket", return_value=True)
    @patch.object(runner.subprocess, "check_output")
    @patch.object(runner.subprocess, "run")
    def test_start_timeout_attempts_cleanup(self, run, output, _):
        output.return_value = ('[{"Id":"' + IMAGE + '","Config":{}}]').encode()
        run.side_effect = [MagicMock(returncode=0),
                           subprocess.TimeoutExpired("start", 1),
                           MagicMock(returncode=0)]
        with self.assertRaises(subprocess.TimeoutExpired):
            runner.execute("probe", IMAGE, None, 1)
        self.assertEqual(run.call_args_list[-1].args[0][-3:-1], ["rm", "-f"])
        self.assertEqual(run.call_args_list[0].kwargs["env"].keys(), {"PATH", "LANG", "HOME"})

    @patch.object(Path, "is_socket", return_value=True)
    @patch.object(runner.subprocess, "check_output")
    def test_reject_image_volumes(self, output, _):
        output.return_value = ('[{"Id":"' + IMAGE + '","Config":{"Volumes":{"/data":{}}}}]').encode()
        with self.assertRaises(ValueError):
            runner.execute("probe", IMAGE, None, 1)

if __name__ == "__main__":
    unittest.main()
