"""Prueba de sincronización con Firebase simulado y credenciales ficticias."""
import copy
import json
import sys
import tempfile
import types
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch, Mock

import gs_qc_import as importer


class MemoryDatabase:
    def __init__(self):
        self.root = {}

    def reference(self, path, app=None):
        db = self
        parts = path.split("/")

        class Reference:
            def get(self, shallow=False):
                value = db.root
                for part in parts:
                    value = value.get(part) if isinstance(value, dict) else None
                if shallow and isinstance(value, dict):
                    return dict.fromkeys(value, True)
                return copy.deepcopy(value)

            def set(self, value):
                node = db.root
                for part in parts[:-1]:
                    node = node.setdefault(part, {})
                node[parts[-1]] = copy.deepcopy(value)

            def transaction(self, fn):
                self.set(fn(self.get()))

            def child(self, key):
                return db.reference(path + "/" + key, app)

            def delete(self):
                node = db.root
                for part in parts[:-1]:
                    node = node[part]
                node.pop(parts[-1], None)

        return Reference()


class TestMockSync(unittest.TestCase):
    def test_upsert_preserves_qc_and_is_idempotent(self):
        memory = MemoryDatabase()
        fake = types.ModuleType("firebase_admin")
        fake.credentials = types.SimpleNamespace(Certificate=lambda path: object())
        fake.db = memory
        fake.initialize_app = Mock(return_value=object())
        fake.delete_app = Mock()
        item = {"id": "gs_test", "tipo": "tunel", "dia": 20,
                "origenGS": {"fechaISO": "2026-06-20"}, "partida": "P1"}
        rows = [{"source_id": "source1", "item": item}]
        with tempfile.TemporaryDirectory() as directory:
            credential = Path(directory) / "fake.json"
            credential.write_text(json.dumps({"project_id": importer.PROJECT_ID}))
            with patch.dict(sys.modules, {"firebase_admin": fake}), patch.object(
                    importer, "_source_payload", side_effect=lambda *args: copy.deepcopy(rows)):
                self.assertEqual(importer.sync_qc_items("tunel", Path("unused"), credential, date(2026, 6, 20)), (1, 0))
                ref = memory.reference(importer.ITEMS_ROOT + "/gs_test")
                saved = ref.get()
                saved["color"] = {"verde": 100}
                saved["observaciones"] = "QC manual"
                ref.set(saved)
                self.assertEqual(importer.sync_qc_items("tunel", Path("unused"), credential, date(2026, 6, 20)), (0, 1))
                self.assertEqual(ref.get()["color"], {"verde": 100})
                self.assertEqual(ref.get()["observaciones"], "QC manual")
                self.assertIsNotNone(memory.reference(importer.V2_INDEX).get())
                self.assertEqual(fake.delete_app.call_count, 2)

    def test_rejects_wrong_project_before_initialization(self):
        fake = types.ModuleType("firebase_admin")
        fake.credentials = fake.db = object()
        fake.initialize_app = Mock()
        fake.delete_app = Mock()
        with tempfile.TemporaryDirectory() as directory:
            credential = Path(directory) / "fake.json"
            credential.write_text('{"project_id":"wrong"}')
            with patch.dict(sys.modules, {"firebase_admin": fake}):
                with self.assertRaises(ValueError):
                    importer.sync_qc_items("tunel", Path("unused"), credential, date(2026, 6, 20))
                fake.initialize_app.assert_not_called()


if __name__ == "__main__":
    unittest.main()
