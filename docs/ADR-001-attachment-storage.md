# ADR-001: Store attachment bytes in the database

**Status:** Proposed (implemented; the owner has not reviewed the choice)
**Date:** 2026-12-14
**Deciders:** Carolina Da Silva Hernández

## Context
Documents need attachments, in a time-boxed assignment deployed on Vercel with a Turso database. Only people with access to the document may read a file.

## Decision
Keep the bytes in an `attachments` table (BLOB), capped at 1 MB per file and 10 files per document, and serve them through a route that checks access.

## Options considered
| | A: BLOB in libSQL | B: Object storage (e.g. Vercel Blob) |
|---|---|---|
| Setup | None | A new service and its credentials |
| Access control | Same rule and database as documents | Needs private files or signed links |
| Local development and tests | In-memory database | Needs an emulator or a stub |
| Large files | Poor: whole file held in memory | Good: streaming |
| Cost as it grows | Database storage and backups grow quickly | Cheaper per GB |

## Trade-off
A is the smaller change and keeps access checks in one place. It only works because the files are small.

## Consequences
- Easier: deploy, tests, deleting a document with its files.
- Harder: larger files, per-user quotas, database size.
- Revisit before raising the 1 MB limit: move bytes to object storage and keep the metadata in the table.
