import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from verify_inventory import verify


class InventoryTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.asset = self.root / "絵,画.png"
        self.asset.write_bytes(b"abc")
        subprocess.run([sys.executable, Path(__file__).resolve().with_name("inventory_scan.py")],
                       cwd=self.root, check=True)
        self.csv = self.root / "security-audit-output/file-inventory.csv"

    def test_restore(self):
        self.assertEqual(verify(self.root, self.csv), 1)
        self.asset.write_bytes(b"xyz")
        with self.assertRaisesRegex(ValueError, "SHA256"):
            verify(self.root, self.csv)
        self.asset.unlink()
        with self.assertRaisesRegex(ValueError, "Missing"):
            verify(self.root, self.csv)

    def test_untrusted_rows(self):
        header, row = self.csv.read_text().splitlines(True)
        for bad in ["", row * 2, row.replace("絵,画.png", "../escape")]:
            self.csv.write_text(header + bad)
            with self.assertRaises(ValueError):
                verify(self.root, self.csv)

    def test_link(self):
        self.asset.unlink()
        self.asset.symlink_to(self.csv)
        with self.assertRaisesRegex(ValueError, "Symlink"):
            verify(self.root, self.csv)


if __name__ == "__main__":
    unittest.main()
