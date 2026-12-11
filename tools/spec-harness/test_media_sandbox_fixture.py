import tempfile
from pathlib import Path
import unittest
import media_sandbox_fixture as m

class MediaFixtureTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
    def setup_profile(self,profile):
        src=self.root/(profile+"-input")
        dst=self.root/(profile+"-output")
        m.prepare(profile,src)
        dst.mkdir()
        return src,dst
    def test_profiles(self):
        for profile in m.PROFILES:
            src,dst=self.setup_profile(profile)
            original=(src/m.PROFILES[profile][0]).read_bytes()
            m.process(profile,src,dst)
            self.assertEqual((src/m.PROFILES[profile][0]).read_bytes(),original)
            self.assertEqual(m.verify(profile,src,dst)["status"],"NOT_APPROVED")
    def test_bad_source(self):
        src,dst=self.setup_profile("audio")
        (src/"source.wav").write_bytes(b"bad")
        with self.assertRaises(ValueError):
            m.process("audio",src,dst)
    def test_extra_output(self):
        src,dst=self.setup_profile("image")
        m.process("image",src,dst)
        (dst/"extra.txt").touch()
        with self.assertRaises(ValueError):
            m.verify("image",src,dst)
    def test_modified_output(self):
        src,dst=self.setup_profile("audio")
        m.process("audio",src,dst)
        (dst/"candidate.wav").write_bytes(b"bad")
        with self.assertRaises(ValueError):
            m.verify("audio",src,dst)
    def test_symlink(self):
        src,dst=self.setup_profile("image")
        m.process("image",src,dst)
        p=dst/"candidate.png"
        raw=p.read_bytes()
        p.unlink()
        other=self.root/"other.png"
        other.write_bytes(raw)
        p.symlink_to(other)
        with self.assertRaises(ValueError):
            m.verify("image",src,dst)

if __name__=="__main__":
    unittest.main()
