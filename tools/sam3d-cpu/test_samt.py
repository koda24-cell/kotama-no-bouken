import pathlib, struct, tempfile, unittest
from samt import read_mesh, read_triples
class TestSAMT(unittest.TestCase):
    def test_valid_and_invalid(self):
        with tempfile.TemporaryDirectory() as d:
            v,f=pathlib.Path(d)/"v",pathlib.Path(d)/"f"
            v.write_bytes(struct.pack("<4siqqi9f",b"SAMT",2,3,3,0,0,0,0,1,0,0,0,1,0))
            f.write_bytes(struct.pack("<4siqqi3i",b"SAMT",2,3,1,26,0,1,2))
            self.assertEqual(len(read_mesh(v,f)[0]),3)
            f.write_bytes(struct.pack("<4siqqi3i",b"SAMT",2,3,1,26,0,1,3))
            with self.assertRaises(ValueError): read_mesh(v,f)
            v.write_bytes(v.read_bytes()[:-1])
            with self.assertRaises(ValueError): read_triples(v)
if __name__=="__main__": unittest.main()
