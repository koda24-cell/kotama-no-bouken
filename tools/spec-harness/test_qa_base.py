import unittest
from qa_base import choose_base

A = 'a' * 40
B = 'b' * 40

class QABaseTests(unittest.TestCase):
    def test_actual_merge_base(self):
        self.assertEqual(choose_base([A, B], B), A)
    def test_wrong_merge_head_rejected(self):
        for parents in ([A], [A, 'c' * 40], [A, B, A], []):
            with self.assertRaises(ValueError):
                choose_base(parents, B)
    def test_manual(self):
        self.assertEqual(choose_base([A]), A)
        with self.assertRaises(ValueError):
            choose_base([])
    def test_invalid_sha(self):
        with self.assertRaises(ValueError):
            choose_base(['--bad', B], B)
