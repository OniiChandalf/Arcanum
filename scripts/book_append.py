"""Append one new book to the shared catalogs without changing existing content (IMP-004).

scripts/add-book.py uses these helpers to add a book's entries to
public/book-options.json and its record to src/book-manifest.json. Both files
are compact JSON arrays written by the book builders. A new book is appended at
the end; every earlier byte stays as it was, and that is checked, not assumed.
Re-running the same build is a no-op. Content for the book that is already
present but different is refused: an added book is never silently rebuilt.
No third-party imports: this module is tested without PyMuPDF.
"""
import json
import os
from pathlib import Path


class AppendError(Exception):
    pass


def dumps(value):
    """The serialization the book builders use for the shared catalogs."""
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def append_array(existing_text, new_items, owned):
    """Return (action, text) for a compact JSON array with new_items appended.

    owned(item) tells whether an existing item belongs to the book being added.
    action is 'APPEND' or 'NOOP'.
    """
    try:
        items = json.loads(existing_text)
    except json.JSONDecodeError as error:
        raise AppendError('Existing catalog is not valid JSON: ' + str(error)) from None
    if not isinstance(items, list):
        raise AppendError('Existing catalog is not a JSON array')
    if dumps(items) != existing_text:
        # Rewriting a differently formatted file would change bytes of other books.
        raise AppendError('Existing catalog is not in the compact form the builders write; refusing to rewrite it')
    if not new_items:
        raise AppendError('Nothing to append')
    if any(not owned(item) for item in new_items):
        raise AppendError('A new item does not belong to the book being added')
    present = [item for item in items if owned(item)]
    if present:
        if dumps(items[-len(new_items):]) == dumps(new_items) and len(present) == len(new_items):
            return 'NOOP', existing_text
        raise AppendError('The book is already in this catalog with different content; '
                          'an added book is not rebuilt in place')
    text = dumps(items + new_items)
    # Proof that no earlier byte changed: the old array minus its closing bracket is a prefix.
    if not (existing_text.endswith(']') and text.startswith(existing_text[:-1])):
        raise AppendError('Appending would change existing catalog bytes')
    return 'APPEND', text


def add_file(existing_text, new_text):
    """Return the action for writing a new per-book file: 'ADD', 'NOOP' or refuse."""
    if existing_text is None:
        return 'ADD'
    if existing_text == new_text:
        return 'NOOP'
    raise AppendError('The book file already exists with different content; an added book is not rebuilt in place')


def write_atomic(path, text):
    path = Path(path)
    temporary = path.with_name(path.name + '.tmp')
    temporary.write_text(text, encoding='utf-8')
    os.replace(temporary, path)


if __name__ == '__main__':
    import sys
    # Test entry point: {"existing": text, "items": [...], "bookId": id} on stdin.
    request = json.load(sys.stdin)
    try:
        action, text = append_array(request['existing'], request['items'],
                                    lambda item: item.get(request.get('key', 'bookId')) == request['bookId'])
        json.dump({'action': action, 'text': text}, sys.stdout, ensure_ascii=False)
    except AppendError as error:
        json.dump({'error': str(error)}, sys.stdout)
