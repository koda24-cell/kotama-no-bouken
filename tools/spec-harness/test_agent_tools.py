import unittest
from datetime import datetime, timedelta, timezone

from agent_tools import birthday, multiply, now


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


if __name__ == "__main__":
    unittest.main()
