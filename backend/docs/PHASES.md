# Backend build phases

Each phase ends with automated tests plus a manual check you can repeat.

| # | Phase | Adds | Verified by |
|---|---|---|---|
| 1 | **Foundation** ✅ | Config (.env), rotating logs, SQLite + all tables via Alembic, FastAPI app on 127.0.0.1:8091, error format, `GET /health`, `GET/PUT /api/settings` | 27 pytest tests; server started and called with curl |
| 2 | Captures | `POST /api/captures/upload` (signature, size limit, SHA-256, duplicate check), `GET /api/captures`, `DELETE /api/captures/{id}`; a queued job per upload | Tests: valid pcap/pcapng, non-PCAP, too large, duplicate, delete cleans disk + DB |
| 3 | Job runner | One worker thread, states queued → indexing → extracting → classifying → storing → done / failed, retry, cancel, `/api/jobs` | Tests with stub stages: order, failure saves error, retry, cancel, restart recovery |
| 4 | PCAP indexer | Python port of the dashboard's packet decoder; `packet_index` rows; Packet Analyzer endpoints (`/packets`, `/packets/{no}`, `/streams/{key}`, `/stats`) | Counts and offsets checked against a known capture; bytes read back match |
| 5 | Pipeline adapter | Runs `run_pipeline.py` with the AI team's interpreter, timeout, log file, validates `flows.csv` / `predictions.csv` | Fake pipeline scripts: success, crash, timeout, bad output, missing model; AI team's reference result |
| 6 | Store + alerts | Flows and predictions stored per run in one transaction; alerts grouped by label + src + dst (same `ALR-` ids as the dashboard); `/api/flows`, `/api/alerts` with notes, status, assignee | No partial data on failure; alert ids equal the dashboard's `alertIdFromKey` |
| 7 | Stats & lookups | `/api/stats/overview`, `/api/stats/analytics`, `/api/filters/options`, devices, topology, network map; shared filters + q/sort/limit/offset | Every number equals a direct SQL count |
| 8 | Real time | `GET /api/stream` (SSE): job progress, job done, new alerts | Test client receives events in order |
| 9 | Frontend | Vite `/offline-api` → 8091, "NetGuard backend (offline analysis)" data source, upload + job panel, pages read from the API | Manual walkthrough: upload → progress → Overview → Alerts → alert → flow → packets |
| 10 | Validation | Size test on a large lab capture, full failure-test pass | Timings recorded |

## Phase 1 decisions

* **Times**: network times (packets, flows, alert first/last seen) are epoch seconds (REAL), as in PCAP files. The API will return milliseconds to match the dashboard's `tsMs`. Bookkeeping times are UTC datetimes.
* **Alerts** are keyed by `label|src_ip|dst_ip` (unique), exactly the dashboard's rule, so the same pair keeps one alert across captures.
* **Deleting a capture** cascades to its jobs, runs, flows, alert links and packet index. What happens to an alert left with no flows is decided in phase 6.
* **SQLite** runs with `foreign_keys=ON` (cascades work) and WAL (the API can read while the job worker writes).
* **Settings** keys are a fixed list (`analyst_name`, `refresh_interval_s`, `auto_analyze`, `default_page_size`); unknown keys are rejected with 422.
