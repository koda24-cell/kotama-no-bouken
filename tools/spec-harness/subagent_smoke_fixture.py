"""Manual native-agent smoke fixture: deliberately one pass OR one fail. No file I/O or network."""
import argparse
import sys
import unittest

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--case', required=True, choices=('pass', 'fail'))
    args = p.parse_args()
    class Smoke(unittest.TestCase):
        def test_expected(self):
            self.assertEqual(args.case, 'pass', 'KOTAMA_SYNTHETIC_FAILURE: intentional test of failure reporting')
    result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Smoke))
    return 0 if result.wasSuccessful() else 1

if __name__ == '__main__':
    sys.exit(main())
