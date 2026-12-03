import copy
import json
from pathlib import Path
import unittest

from vplan import validate, render_tasklist


class VPlanTests(unittest.TestCase):
    def setUp(self):
        root = Path(__file__).resolve().parents[2]
        folder = root / "docs/specs/feature-cycle"
        self.spec = json.loads((folder / "spec.json").read_text(encoding="utf-8"))
        self.plan = json.loads((folder / "vplan.json").read_text(encoding="utf-8"))

    def test_valid_plan(self):
        self.assertEqual(len(validate(self.spec, self.plan)), 3)

    def test_invalid_plans(self):
        def mutate(path, value):
            p = copy.deepcopy(self.plan)
            if path[0] == "cases":
                if len(path) == 1:
                    p["cases"] = value
                else:
                    p["cases"][0][path[1]] = value
            else:
                p[path[0]] = value
            return p

        invalid = [
            mutate(("cases",), self.plan["cases"][:2]),
            mutate(("cases",), self.plan["cases"] + self.plan["cases"][:1]),
            mutate(("cases", "level"), "other"),
            mutate(("cases", "level"), []),
            mutate(("cases", "expected"), " "),
            mutate(("cases", "ref"), "a\nb"),
            mutate(("cases", "requirements"), ["UNKNOWN-001"]),
            mutate(("cases", "requirements"), ["FEATURE-CYCLE-001"] * 2),
            mutate(("not_applicable",), []),
            mutate(("not_applicable",), [{"level": "unit", "reason": "conflict"}]),
            mutate(("not_applicable",), [{"level": "integration", "reason": ""}]),
            mutate(("version",), True),
        ]
        for i, plan in enumerate(invalid):
            with self.subTest(i=i):
                with self.assertRaises(ValueError):
                    validate(self.spec, plan)

    def test_tasklist(self):
        text = render_tasklist(self.spec, self.plan)
        self.assertNotIn("- [x]", text.lower())
        for case in self.plan["cases"]:
            self.assertIn("- [ ] " + case["id"], text)
            self.assertIn(case["ref"], text)
        for req in self.spec["requirements"]:
            self.assertIn(req["id"], text)


if __name__ == "__main__":
    unittest.main()
