"""Populate the deployment's private R2 files; credentials are supplied on hidden stdin."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import getpass
import sys
import urllib.parse

import requests

prompt = 'Ready for private import JSON on stdin (input is hidden).'
if sys.stdin.isatty():
    # getpass hides typed input on POSIX terminals and on the Windows console.
    config = json.loads(getpass.getpass(prompt + '\n'))
else:
    print(prompt, flush=True)
    config = json.loads(sys.stdin.readline())
origin = config['url'].rstrip('/')
headers = {}
if config.get('bypass_token'):
    headers['OAI-Sites-Authorization'] = 'Bearer ' + config['bypass_token']
source = Path(config['pdf_directory'])
pdfs = json.loads(Path('src/book-pdfs.json').read_text())
assets = json.loads(Path('.qa/reference-upload/manifest.json').read_text())
jobs = [(key, Path('.qa/reference-upload') / key.lstrip('/'), meta, key)
        for key, meta in assets.items()]
jobs += [(pdf['id'], source / pdf['filename'], pdf, '/api/pdfs/' + pdf['id'] + '.pdf')
         for pdf in pdfs]

def request(method, path, **kwargs):
    return requests.request(method, origin + path, headers={**headers, **kwargs.pop('headers', {})},
                            timeout=(20, 180), allow_redirects=False, **kwargs)

if config.get('site_password'):
    login = request('POST', '/access', headers={'origin': origin},
                    data={'password': config['site_password'], 'next': '/'})
    cookie = login.headers.get('set-cookie', '').split(';', 1)[0]
    if login.status_code != 303 or not cookie.startswith('__Host-arcanum-access='):
        raise RuntimeError('Table password authentication failed.')
    headers['cookie'] = cookie

def upload(job):
    key, file, meta, read_path = job
    if file.stat().st_size != meta['size'] or hashlib.sha256(file.read_bytes()).hexdigest() != meta['sha256']:
        raise RuntimeError('Local file integrity failed: ' + file.name)
    existing = request('HEAD', read_path)
    if not (existing.status_code == 200 and existing.headers.get('x-content-sha256') == meta['sha256']
            and int(existing.headers.get('content-length', -1)) == meta['size']):
        with file.open('rb') as stream:
            response = request('PUT', '/api/content-import?file=' + urllib.parse.quote(key, safe=''),
                               headers={'x-book-import-token': config['import_token'],
                                        'content-length': str(meta['size']),
                                        'content-type': 'application/octet-stream'}, data=stream)
        if response.status_code != 200:
            raise RuntimeError('Import failed (' + str(response.status_code) + '): ' + file.name)
        result = response.json()
        if result['size'] != meta['size'] or result['sha256'] != meta['sha256']:
            raise RuntimeError('Remote file integrity failed: ' + file.name)
    final = request('HEAD', read_path)
    if final.status_code != 200 or int(final.headers.get('content-length', -1)) != meta['size']:
        raise RuntimeError('File not readable after import: ' + file.name)
    if key in {pdf['id'] for pdf in pdfs}:
        first = request('GET', read_path, headers={'range': 'bytes=0-4'})
        if first.status_code != 206 or first.content != b'%PDF-':
            raise RuntimeError('PDF range verification failed: ' + file.name)
    return file.name

done = []
# Restore indexed rules before transferring the larger PDFs.
for group in [jobs[:len(assets)], jobs[len(assets):]]:
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(upload, job) for job in group]
        for future in concurrent.futures.as_completed(futures):
            name = future.result()
            done.append(name)
            print(f'Verified {len(done)}/{len(jobs)}: {name}', flush=True)
print(json.dumps({'verified_files':len(done),'original_pdfs':len(pdfs),'reference_files':len(assets)}), flush=True)
