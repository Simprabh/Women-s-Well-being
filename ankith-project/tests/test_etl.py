"""Test suite for the ETL. Run from the project folder:  python3 -m unittest discover -s tests -v"""
import sqlite3, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "etl"))
import etl


class TransformTests(unittest.TestCase):
    def setUp(self):
        etl.errors.clear()

    def test_phone_is_standardised(self):
        self.assertEqual(etl.normalise_phone("116 016"), "116016")
        self.assertEqual(etl.normalise_phone("+49 (30) 123-456"), "+4930123456")
        self.assertIsNone(etl.normalise_phone("abc"))

    def test_helpline_missing_phone_rejected(self):
        c = [{"name": "India", "iso_code": "IN", "emergency_number": "112"}]
        out = etl.transform_helplines([{"country": "India", "name": "X", "phone": ""}], c)
        self.assertEqual(out, [])
        self.assertEqual(etl.errors[0]["reason"], "missing phone")

    def test_helpline_duplicate_rejected(self):
        c = [{"name": "India", "iso_code": "IN", "emergency_number": "112"}]
        row = {"country": "india", "name": "A", "phone": "1091"}
        out = etl.transform_helplines([row, dict(row)], c)
        self.assertEqual(len(out), 1)

    def test_article_bad_module_rejected(self):
        out = etl.transform_articles([{"module": "cooking", "title": "t", "body": "b"}])
        self.assertEqual(out, [])

    def test_article_module_name_normalised(self):
        out = etl.transform_articles([{"module": "Self Defence", "title": "t", "body": "b"}])
        self.assertEqual(out[0]["module"], "self-defence")

    def test_faq_keywords_cleaned_and_deduplicated(self):
        rows = [{"keywords": " HELLO ; hi ", "answer": "a"}, {"keywords": "hello;hi", "answer": "b"}]
        out = etl.transform_faq(rows)
        self.assertEqual(out, [{"keywords": "hello;hi", "answer": "a"}])

    def test_sos_event_validation(self):
        good = {"created_at": "2026-11-20T08:15:00", "contacts_notified": "3", "location_shared": "yes"}
        bad_date = dict(good, created_at="nope")
        negative = dict(good, contacts_notified="-1")
        bad_flag = dict(good, location_shared="maybe")
        out = etl.transform_sos_events([good, bad_date, negative, bad_flag])
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["location_shared"], 1)
        self.assertEqual(len(etl.errors), 3)


class DatabaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.con = sqlite3.connect(":memory:")
        cls.con.execute("PRAGMA foreign_keys = ON")
        cls.con.executescript(etl.SCHEMA_FILE.read_text(encoding="utf-8"))

    def test_foreign_key_enforced(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.con.execute("INSERT INTO helplines (country_id, name, phone) VALUES (999, 'x', '123')")

    def test_check_constraint_on_module(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.con.execute("INSERT INTO articles (module, title, body) VALUES ('bad', 't', 'b')")

    def test_unique_country(self):
        self.con.execute("INSERT INTO countries (name, iso_code, emergency_number) VALUES ('A','AA','112')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.con.execute("INSERT INTO countries (name, iso_code, emergency_number) VALUES ('A','AB','112')")


class EndToEndTests(unittest.TestCase):
    def test_full_run_loads_data_and_foreign_keys_are_clean(self):
        etl.errors.clear()
        raw = {n: etl.extract(f"{n}.csv") for n in ("countries", "helplines", "articles", "faq", "sos_events")}
        c = etl.transform_countries(raw["countries"])
        h = etl.transform_helplines(raw["helplines"], c)
        con = etl.load(c, h, etl.transform_articles(raw["articles"]),
                       etl.transform_faq(raw["faq"]), etl.transform_sos_events(raw["sos_events"]))
        self.assertGreater(con.execute("SELECT COUNT(*) FROM helplines").fetchone()[0], 0)
        self.assertEqual(con.execute("PRAGMA foreign_key_check").fetchall(), [])
        self.assertGreater(len(etl.errors), 0)  # the deliberately broken rows are caught
        con.close()


if __name__ == "__main__":
    unittest.main()
