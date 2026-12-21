# ECB schema 1
A project is a directory with a UTF-8 JSON .ecb manifest. Project and entity identities are UUIDs. Relative paths use forward slashes. The manifest selects one revision of each entity. Keep referenced JSON and Assets with the manifest in Git. Ignore .ecb-cache. Unknown future schemas must fail closed.
Writes stage immutable content first, back up the previous manifest, then atomically replace the manifest. An interrupted save can leave unreachable content. Do not remove it while old revisions need it.
References point to IDs. A placement has its own ID and transform separate from the definition. Engine units belong to metadata. No executable project hooks.
