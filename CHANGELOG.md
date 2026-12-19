# Changelog

## Unreleased

* Filter credentials and private regions before session recording and semantic search by default. Sensitive durable writes and document submissions return `{ saved: false, reason: 'sensitive' }`. Set `redact: false` on the factory to opt out.

## 0.5.0

* **Breaking:** `create_memories` without an `idempotencyKey` now holds `null` in `memoryIds` for each record the service rejected, as the keyed form already did. Before, it listed the ID of every record, so a rejected record looked created. Iris 1.1 rejects records more often, because stores with exclusions enabled now screen direct memory writes.
* An HTTP 400 now says that nothing was written and that the input must change before a retry. Before, it said the write may have partially succeeded.
* Tested with `ai` 7.0.188 and `@redis-iris/agent-memory` 1.5.0. The supported ranges are unchanged.

## 0.4.0

* **Breaking:** Requires Node.js 22.12 or newer, the first 22.x release that loads ESM through `require()`.
* CommonJS projects can `require('@redis/vercel-ai-sdk')`. The exports map now has a `default` condition, as `ai` does.
* Adds `memory.verify()`, which checks the store's health with the configured URL, store ID, and API key. It resolves with `{ status, features }` and rejects with a `RedisAgentMemoryToolError` when the store is unreachable or refuses the credentials. An optional `timeoutMs` overrides the factory's for that request. Use it at startup or in a readiness probe, since model and tool calls fail open.
* Memory model failures now appear in the AI SDK `warnings`: read failures and timeouts, failed or oversized session writes, and assistant scope violations. Each entry names only the operation, outcome, and error code. The AI SDK logs warnings to the console by default, so a failing store is no longer silent. Set `globalThis.AI_SDK_LOG_WARNINGS = false` to opt out. A failed assistant write during streaming is still reported only through `onDiagnostic`.
* Tested with `ai` 7.0.177. The supported range is unchanged at `^7.0.114`.

## 0.3.0

* **Breaking:** `actorId` follows the `ownerId` rule, as the store enforces. This applies to `start_session`, `add_session_event`, `createSessionEventHook`, and the model wrapper's `assistantId`. Longer or differently punctuated IDs now fail validation before any request.
* Adds `upsert_memory`, `update_memory_fields`, `list_memory_sources`, `list_memory_source_evidence`, and `list_source_memories` to every toolset.
* Adds the opt-in `ingestionTools` option for `create_document_ingestion`, `get_document_ingestion`, `list_document_ingestion_outputs`, `get_ingestion_hook_status`, and `list_ingestion_hook_statuses`. Defaults to `false`.
* Adds the opt-in `summaryViewTools` option for the Summary View tools. Defaults to `false`. `delete_summary_view` also requires `allowDeletes`.
* Adds `get_namespace_routing` to `namespaceTools`, and `put_namespace_routing` behind the separate opt-in `routingPolicyWrites` option, since it replaces the store-wide policy.
* `move_memories` routes memories by the store's routing policy when `namespaceId` is omitted.
* `search_memories`, `list_sessions`, and `list_namespaces` accept `sortBy` and `sortOrder`. `search_memories` sorts only without `query`.
* `search_memories` accepts `excludeDocumentManaged`. `list_sessions` accepts a `namespaceId` filter.
* `ownerId` accepts 1 to 64 letters, digits, and `_+=.@-` except `.` and `..`, and `sessionId` accepts underscores, matching the SDK.
* `update_memory`, `upsert_memory`, and `update_memory_fields` accept `expectedRevision`.
* `start_session`, `add_session_event`, `create_memories`, `update_memory`, `upsert_memory`, and `update_memory_fields` accept `idempotencyKey`. `start_session` also accepts `createdAt`.
* `create_memories` with `idempotencyKey` derives deterministic memory IDs, so an identical retry replays the saved result.
* `create_memories` with an `idempotencyKey` derives memory IDs from the key and returns `memoryIds` in input order with `null` for each record the service rejected.
* The store shares an idempotency key across all callers, so the tools send a hash of the key, the fixed scope, and the request target. Two users who pick the same key no longer collide with HTTP 409, and an identical retry still replays.
* A keyed `start_session` requires `sessionId` and `createdAt`. A retry on an existing session returns the session's first event when `actorId`, role, text, and `createdAt` match, because the store refuses a repeated `createSession` with HTTP 409. The first event is the earliest by the store's `systemTimestamp`, so a backdated append cannot displace it. Events tied for the earliest `systemTimestamp` are all candidates, and the retry returns the one that matches. It also refuses when a requested `namespaceId` differs from the session's.
* Session event `idempotencyKey` descriptions no longer promise replay, because the store does not deduplicate session events by key. After an uncertain `add_session_event`, read `get_session_memory` before retrying.
* A stale `expectedRevision` (HTTP 412) and an HTTP 409 conflict now return recovery guidance instead of the generic configuration message.
* A toolset scoped only by `sessionId` refuses every Summary View tool and the ingestion hook status tools, since they are store-wide and the session binds no user or namespace.
* Under a fixed `userId` or `namespaceId`, routing tools and automatic routing are refused. Summary Views are hidden, readable, or manageable by how their filter pins the scope. A `SHARED` view is readable, with the partition forced to the scope, but cannot be updated, refreshed, or deleted. `create_summary_view` creates only `PRIVATE` views.
* A Summary View whose filter names other values for a fixed `userId` or `namespaceId` (`eq` differs, or `in` omits it) is hidden from a scoped toolset even when it groups by that field, so its definition no longer leaks.
* With a fixed user or namespace, `get_summary_view` and `list_summary_views` no longer return the other users and namespaces a view's filter names.
* The 1.0.0 ingestion record has no `ownerId`, so a toolset with a fixed `userId` or `namespaceId` reads an ingestion only after it has produced a memory in scope.
* A scoped toolset can read document ingestions it submitted itself before they produce memories.
* `create_document_ingestion` is refused under a fixed `namespaceId`.
* Ingestion hook status tools are refused under a fixed `namespaceId`.
* `update_memory_fields` checks that a fixed user owns the target namespace, as `update_memory` does.
* `list_sessions` with a fixed `sessionId` validates `namespaceId` against a fixed namespace and returns no items when the filter names a different namespace than the session's.
* A scope with only `sessionId` sets no owner or namespace boundary. Set `userId` or `namespaceId` when `sessionId` must act as a write boundary.

## 0.2.0

* Bumps `@redis-iris/agent-memory` to v1.0.0.
* `list_sessions` now filters by a fixed `scope.namespaceId` instead of rejecting namespace-scoped listing.
* **Breaking:** `serverUrl` / `AGENT_MEMORY_URL` is now required; the built-in `gcp-us-east4` fallback is removed because each store has its own endpoint URL.
* **Breaking:** `namespaceRef` and the legacy `namespace` label are replaced by `namespaceId`; scope no longer accepts `namespace`, and unknown scope fields now throw rather than being ignored.
* **Breaking:** `search_memories` takes `query`, `minScore`, and `filter.op` (`ALL`/`ANY`) instead of `text`, `similarityThreshold`, and `filterOp`.
* **Breaking:** pagination uses `cursor` / `nextCursor` instead of `pageToken` / `nextPageToken`; `list_sessions` returns session objects without `total`.

## 0.1.1

* Fixes wrong imports in documentation and demos

## 0.1.0

* Initial release.
