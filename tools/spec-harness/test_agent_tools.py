import subprocess
import sys
import unittest
from pathlib import Path
from datetime import datetime, timedelta, timezone

from agent_tools import birthday, multiply, now, packs


class AgentToolsTests(unittest.TestCase):
    def test_clock_jst(self):
        value = datetime.fromisoformat(now("+09:00")["now"])
        self.assertEqual(value.utcoffset(), timedelta(hours=9))
        self.assertLess(abs((datetime.now(timezone.utc) - value).total_seconds()), 10)

    def test_clock_invalid(self):
        for offset in ("JST", "+14:01", "+09:60", "+99:00"):
            with self.subTest(offset=offset), self.assertRaises(ValueError):
                now(offset)

    def test_next_birthday(self):
        self.assertEqual(birthday("1928-11-18", "2026-12-03")["age"], 99)
        self.assertEqual(birthday("1928-11-18", "2026-12-03")["next_birthday"], "2027-11-18")
        self.assertEqual(birthday("1928-11-18", "2026-11-17")["age"], 98)
        self.assertEqual(birthday("1928-11-18", "2026-11-18")["age"], 99)

    def test_birthday_invalid(self):
        for birth, today in (("2000-02-29", "2026-12-03"), ("2030-01-01", "2026-12-03"), ("2000-02-30", "2026-12-03"),
                            ("11-18", "2026-12-03"), ("1928-11-18", "")):
            with self.subTest(birth=birth), self.assertRaises(ValueError):
                birthday(birth, today)

    def test_birthday_missing_year_message(self):
        with self.assertRaisesRegex(ValueError, "including the year"):
            birthday("11-18", "2026-12-03")

    def test_exact_decimal(self):
        self.assertEqual(multiply("99", "10")["total"], "990")
        self.assertEqual(multiply("3", "0.10")["total"], "0.30")
        self.assertEqual(multiply("0", "10")["total"], "0")

    def test_invalid_price_and_quantity(self):
        for q, p in (("1", ""), ("1", "NaN"), ("1", "1e2"), ("-1", "2"), ("1.5", "2"), ("1", "-2")):
            with self.subTest(q=q, p=p), self.assertRaises(ValueError):
                multiply(q, p)

    def test_packs(self):
        self.assertEqual(packs("99", "10", "110"), {"quantity": 99, "pack_size": 10, "packs": 10,
                                                    "unit_price": "110", "total": "1100"})
        self.assertEqual(packs("100", "10", "110")["packs"], 10)
        self.assertEqual(packs("101", "10", "110")["packs"], 11)
        self.assertEqual(packs("100", "10", "110")["total"], "1100")
        self.assertEqual(packs("0", "10", "110")["packs"], 0)
        self.assertEqual(packs("0", "10", "110")["total"], "0")
        self.assertEqual(packs("3", "2", "0.10")["total"], "0.20")

    def test_packs_without_price(self):
        result = packs("99", "10")
        self.assertEqual(result["packs"], 10)
        self.assertNotIn("total", result)

    def test_packs_invalid(self):
        for q, n, p in (("99", "0", "110"), ("99", "-1", "110"), ("99", "2.5", "110"), ("9.9", "10", "110"),
                        ("x", "10", "110"), ("99", "10", "不明"), ("99", "10", "NaN"),
                        ("-1", "10", "110"), ("99", "x", "110"), ("99", "00", "110"), ("99", "10", "-1"),
                        ("99", "10", "1e2"), ("99", "10", "")):
            with self.subTest(q=q, n=n, p=p), self.assertRaises(ValueError):
                packs(q, n, p)

    def test_packs_cli_exit_code(self):
        tool = Path(__file__).with_name("agent_tools.py")
        ok = subprocess.run([sys.executable, "-B", str(tool), "packs", "--quantity", "99", "--pack-size", "10"],
                            capture_output=True, text=True, check=False)
        self.assertEqual(ok.returncode, 0)
        self.assertNotIn("total", ok.stdout)
        bad = subprocess.run([sys.executable, "-B", str(tool), "packs", "--quantity", "99", "--pack-size", "0",
                              "--unit-price", "110"], capture_output=True, text=True, check=False)
        self.assertEqual(bad.returncode, 2)
        self.assertIn("pack size must be at least 1", bad.stderr)


if __name__ == "__main__":
    unittest.main()
