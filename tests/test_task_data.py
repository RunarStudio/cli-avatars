"""T2716: a task's data items in its room's resources/ (paste, tables, links, files), no Tk."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from PIL import Image

from chat_context import attach
from cli_avatars.app import wake_art, wake_wire
from vault import room_read, task_data, task_note

TSV = "Pieza\tCantidad\tPrecio\nTornillo\t12\t0,40\nArandela\t30\t0,05\n"
CSV = "pieza,cantidad\ntornillo,12\n\"aro, latón\",1\n"
LIMIT = attach.DEFAULT_MB << 20


class Classify(unittest.TestCase):
    def test_plain_text(self):
        self.assertEqual(task_data.classify("Revisar el aro antes de las tres."), ("text", "Revisar el aro antes de las tres."))

    def test_url_is_a_link(self):
        self.assertEqual(task_data.classify("  https://docs.example.com/faro/lente?x=1 \n"),
                         ("link", "https://docs.example.com/faro/lente?x=1"))

    def test_only_web_urls_are_links(self):
        for text in ("javascript:alert(1)", "file:///etc/passwd", "ver https://example.com ahora", "https://"):
            self.assertNotEqual(task_data.classify(text)[0], "link", text)

    def test_tab_separated_rows_are_a_table(self):
        kind, rows = task_data.classify(TSV)
        self.assertEqual(kind, "table")
        self.assertEqual(rows[0], ["Pieza", "Cantidad", "Precio"])
        self.assertEqual(rows[2], ["Arandela", "30", "0,05"])

    def test_one_spreadsheet_row_is_a_table(self):
        self.assertEqual(task_data.classify("a\tb\tc"), ("table", [["a", "b", "c"]]))

    def test_csv_with_quotes_is_a_table(self):
        kind, rows = task_data.classify(CSV)
        self.assertEqual(kind, "table")
        self.assertEqual(rows[2], ["aro, latón", "1"])

    def test_prose_with_commas_stays_text(self):
        prose = "Limpiar la lente, sin rayar.\nDespués, alinear el foco con la marca, y la foto."
        self.assertEqual(task_data.classify(prose)[0], "text")

    def test_image_and_files_and_empty(self):
        img = Image.new("RGB", (4, 4))
        self.assertEqual(task_data.classify(img), ("image", img))
        self.assertEqual(task_data.classify(["C:/a.png"]), ("files", ["C:/a.png"]))
        self.assertEqual(task_data.classify("  \n"), ("empty", None))
        self.assertEqual(task_data.classify(None), ("empty", None))


    def test_spreadsheet_copy_is_a_table_not_its_picture(self):
        img = Image.new("RGB", (4, 4))
        self.assertEqual(task_data.from_clipboard(TSV, img)[0], "table")
        self.assertEqual(task_data.from_clipboard("https://example.com/a", img)[0], "link")
        self.assertEqual(task_data.from_clipboard("", img), ("image", img))
        self.assertEqual(task_data.from_clipboard("hola", None), ("text", "hola"))
        self.assertEqual(task_data.from_clipboard("hola", ["C:/x.pdf"]), ("files", ["C:/x.pdf"]))

    def test_only_safe_types_open_outside(self):
        for name in ("a.png", "b.pdf", "c.csv", "d.md", "e.txt", "f.link.md"):
            self.assertTrue(task_data.can_open(name), name)
        for name in ("a.js", "b.py", "c.html", "d.ps1", "e.xml"):
            self.assertFalse(task_data.can_open(name), name)
        self.assertTrue(task_data.editable("x.json"))
        self.assertFalse(task_data.editable("x.png"))


class Items(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.vault = Path(self.tmp.name) / "vault"
        self.note = self.vault / "1-Projects" / "faro" / "tasks" / "pulir-lente.md"
        self.note.parent.mkdir(parents=True)
        self.note.write_text("---\ntitle: Pulir la lente\nstatus: todo\n---\n\n# Pulir la lente\n", encoding="utf-8")
        self.room = task_note.room_dir(self.note)

    def kinds(self):
        return {item.name: item.kind for item in task_data.items(self.room)}

    def test_table_round_trip(self):
        found = task_data.add(self.room, *task_data.classify(TSV), limit=LIMIT)[0]
        self.assertTrue(found.name.endswith(".csv"))
        rows = task_data.read_table(self.room, found.name)
        self.assertEqual(rows, [["Pieza", "Cantidad", "Precio"], ["Tornillo", "12", "0,40"], ["Arandela", "30", "0,05"]])
        rows[1][1] = "14"
        task_data.save_table(self.room, found.name, rows, LIMIT)
        self.assertEqual(task_data.read_table(self.room, found.name)[1], ["Tornillo", "14", "0,40"])

    def test_grid_caps_rows_and_columns(self):
        rows = [[str(c) for c in range(30)] for _ in range(100)]
        shown, cut = task_data.grid(rows)
        self.assertTrue(cut)
        self.assertEqual((len(shown), len(shown[0])), (task_data.GRID_ROWS, task_data.GRID_COLS))
        self.assertEqual(task_data.grid([["a", "b"], ["c"]]), ([["a", "b"], ["c", ""]], False))

    def test_link_keeps_url_title_and_host(self):
        found = task_data.add(self.room, "link", "https://docs.example.com/faro/lente-guia", limit=LIMIT)[0]
        self.assertTrue(found.name.endswith(task_data.LINK))
        item = task_data.items(self.room)[0]
        self.assertEqual((item.kind, item.host, item.url), ("link", "docs.example.com",
                                                            "https://docs.example.com/faro/lente-guia"))
        self.assertIn("lente-guia", item.title)

    def test_text_image_and_file(self):
        task_data.add(self.room, "text", "El aro tiene una muesca a las tres.", limit=LIMIT)
        task_data.add(self.room, "image", Image.new("RGB", (8, 8), "gold"), limit=LIMIT)
        source = Path(self.tmp.name) / "medidas.pdf"
        source.write_bytes(b"%PDF-1.4 demo")
        task_data.add(self.room, "files", [str(source)], limit=LIMIT)
        kinds = self.kinds()
        self.assertEqual(sorted(kinds.values()), ["file", "image", "text"])
        self.assertEqual(kinds["medidas.pdf"], "file")
        text = next(n for n, k in kinds.items() if k == "text")
        self.assertEqual(task_data.read_text(self.room, text)[0].strip(), "El aro tiene una muesca a las tres.")

    def test_file_rules_are_the_attach_rules(self):
        bad = Path(self.tmp.name) / "run.exe"
        bad.write_bytes(b"MZ")
        with self.assertRaises(attach.Rejected):
            task_data.add(self.room, "files", [str(bad)], limit=LIMIT)
        big = Path(self.tmp.name) / "big.txt"
        big.write_bytes(b"x" * 2048)
        with self.assertRaises(attach.Rejected):
            task_data.add(self.room, "files", [str(big)], limit=1024)
        with self.assertRaises(attach.Rejected):
            task_data.add(self.room, "text", "x" * 2048, limit=1024)

    def test_rename_keeps_the_type_and_refuses_clashes(self):
        a = task_data.add(self.room, "text", "uno", limit=LIMIT)[0].name
        b = task_data.add(self.room, "link", "https://example.com/dos", limit=LIMIT)[0].name
        self.assertEqual(task_data.rename(self.room, a, "Plan del foco"), "Plan del foco.md")
        self.assertEqual(task_data.rename(self.room, b, "Guía"), "Guía" + task_data.LINK)
        c = task_data.add(self.room, "text", "tres", limit=LIMIT)[0].name
        with self.assertRaises(attach.Rejected):
            task_data.rename(self.room, c, "Plan del foco.md")
        with self.assertRaises(attach.Rejected):
            task_data.rename(self.room, "Plan del foco.md", "../fuera")
        self.assertEqual(set(self.kinds()), {"Plan del foco.md", "Guía" + task_data.LINK, c})

    def test_edit_text_checks_the_file_as_read(self):
        name = task_data.add(self.room, "text", "uno", limit=LIMIT)[0].name
        text, stamp = task_data.read_text(self.room, name)
        task_data.save_text(self.room, name, "dos", stamp, LIMIT)
        self.assertEqual(task_data.read_text(self.room, name)[0], "dos")
        with self.assertRaises(task_data.store.Changed):
            task_data.save_text(self.room, name, "tres", stamp, LIMIT)

    def test_delete(self):
        name = task_data.add(self.room, "text", "uno", limit=LIMIT)[0].name
        task_data.delete(self.room, name)
        self.assertEqual(task_data.items(self.room), [])
        with self.assertRaises(attach.Rejected):
            task_data.delete(self.room, "../pulir-lente.md")

    def test_ais_see_the_items(self):
        task_data.add(self.room, *task_data.classify(TSV), limit=LIMIT)
        task_data.add(self.room, "link", "https://example.com/guia", limit=LIMIT)
        names = sorted(item.name for item in task_data.items(self.room))
        room = room_read.room(self.vault, "1-Projects/faro/tasks/pulir-lente.md", chat=0)
        self.assertEqual(sorted(room.resources), names)
        self.assertEqual(wake_wire._resources(self.room), names)
        pack = wake_wire.handover("Pulir la lente", "x.md", "", [], wake_wire._resources(self.room))
        for name in names:
            self.assertIn(f"resources/{name}", pack)


class WakeRowSize(unittest.TestCase):
    def test_compact_row(self):
        w, h = wake_art.row_box()
        self.assertLessEqual(h, 80)
        self.assertLessEqual(w, 240)
        self.assertGreaterEqual(wake_art.W * wake_art.ROW_SCALE, 48)
        self.assertEqual(wake_art.ROW_SCALE, int(wake_art.ROW_SCALE))


if __name__ == "__main__":
    unittest.main()
