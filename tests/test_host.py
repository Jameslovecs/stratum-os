import importlib.util
import json
from pathlib import Path
import tempfile
import threading
import unittest
import urllib.request
import urllib.error
spec = importlib.util.spec_from_file_location('host', Path(__file__).resolve().parents[1] / 'native/host.py')
host = importlib.util.module_from_spec(spec)
spec.loader.exec_module(host)

class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.ws = host.Workspace(self.tmp.name)
    def tearDown(self):
        self.tmp.cleanup()
    def test_real_files_persistence_and_revision(self):
        before = self.ws.get()
        value = {'version':1, 'files':{'/Projects/Apollo.md':'real content'}, 'folders':[], 'history':[]}
        self.ws.save(value, before['revision'])
        self.assertEqual((Path(self.tmp.name) / 'workspace/Projects/Apollo.md').read_text(), 'real content')
        again = host.Workspace(self.tmp.name)
        self.assertEqual(again.get()['workspace']['files'], value['files'])
        with self.assertRaises(ValueError): self.ws.save(value, before['revision'])
    def test_external_changes_conflict(self):
        before = self.ws.get()
        (self.ws.files / 'external.txt').write_text('keep me')
        with self.assertRaises(ValueError): self.ws.save(before['workspace'], before['revision'])
        self.assertEqual((self.ws.files / 'external.txt').read_text(), 'keep me')
    def test_traversal_and_symlink(self):
        for path in ['/../outside', '/x/../a', '/a//b', '/a\\b', '/']:
            with self.assertRaises(ValueError): host.validate_workspace({'version':1,'files':{path:'bad'},'folders':[]})
        (self.ws.files / 'link').symlink_to(self.ws.meta)
        with self.assertRaises(ValueError): self.ws.get()
    def test_rejected_plan_preserves_disk(self):
        before = self.ws.get()
        with self.assertRaises(ValueError):
            self.ws.save({'version':1,'files':{'/a':'x','/a/b':'y'},'folders':[]}, before['revision'])
        self.assertEqual(self.ws.get(), before)
    def test_failed_metadata_write_rolls_back(self):
        before = self.ws.get()
        original = self.ws.write_meta
        self.ws.write_meta = lambda: (_ for _ in ()).throw(OSError('disk full'))
        with self.assertRaises(OSError):
            self.ws.save({'version':1,'files':{'/x':'new'},'folders':[]}, before['revision'])
        self.ws.write_meta = original
        self.assertEqual(self.ws.get(), before)

class HttpTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.server = host.make_server(self.tmp.name, 0)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = 'http://127.0.0.1:' + str(self.server.server_port)
    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.tmp.cleanup()
    def request(self, path='/api/state', data=None, headers=None):
        return urllib.request.urlopen(urllib.request.Request(self.url+path, data=json.dumps(data).encode() if data is not None else None, headers=headers or {}))
    def test_flow_and_csrf(self):
        with self.request() as r: state = json.load(r)
        with self.assertRaises(urllib.error.HTTPError) as error: self.request(data={'workspace':state['workspace'],'revision':state['revision']}, headers={'Content-Type':'application/json'})
        self.assertEqual(error.exception.code,403)
        state['workspace']['files']['/test.txt']='saved'
        with self.request(data=state,headers={'Content-Type':'application/json','X-Stratum-CSRF':state['csrf']}) as r: self.assertEqual(r.status,200)
        self.assertEqual((self.server.workspace.files/'test.txt').read_text(),'saved')
    def test_origin_and_host_protection(self):
        for headers in [{'Origin':'https://evil.example'}, {'Host':'evil.example'}]:
            with self.assertRaises(urllib.error.HTTPError) as error: self.request(headers=headers)
            self.assertEqual(error.exception.code,403)
    def test_static_shell(self):
        with self.request('/') as r:
            self.assertEqual(r.status,200)
            self.assertIn(b'Stratum OS',r.read())

if __name__ == '__main__': unittest.main()
