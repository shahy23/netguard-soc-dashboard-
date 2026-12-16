# NetGuard SOC Dashboard

Network monitoring and investigation dashboard for the NetGuard lab.

**Scope.** The dashboard only shows what the NetGuard pipeline already produced: captured
packets, extracted flows, and the labels and alerts the pipeline attached to them. It has no
AI or machine-learning code. It does not classify traffic, compute scores, change labels,
re-run feature extraction or touch the capture pipeline. Labels are shown exactly as written
(`PORT_SCAN`, `Unknown anomaly`, `PortScan`, …). Flows that nothing classified are shown as
**Unclassified**.

## Run it (Windows, in VS Code's terminal)

Go to the folder that holds `package.json` (where you extracted the zip), then:

```powershell
cd D:\netguard-dashboard
npm install
npm run dev
```

Open the address Vite prints (normally <http://localhost:5173>). The first page is **Sign in**.

## Look

The design is the canvas *NetGuard SOC dashboard design*: graphite surfaces, one light-blue
signal (`#4DB8F5`, the logo's blue) for actions and selection, danger red (`#FF3B3B`), orange,
yellow and slate for severity, green for healthy. Labels have no colour per attack type: label
badges are neutral, and in charts benign is grey and attacks are red. The main action button is light blue with dark text; every other
button is a white outline. Fonts: Host Grotesk for text, Atkinson Hyperlegible Mono for measured
values (addresses, ports, times, sizes). Every colour is in `src/styles/theme.css`; the logo is
`src/components/Logo.jsx` and `public/favicon.svg`.

## Sign in and sign out

- **Sign in** (`/login`): username and password, checked by the NetGuard service only. The
  dashboard never stores the password; the session token is kept in this tab (sessionStorage),
  so closing the tab ends the session.
- **Sign out**: the user menu at the top right. It ends the session on the service and shows
  "You've signed out".
- **Until the backend has accounts**, the service has no sign-in endpoints. The sign-in page says
  so and offers **Continue without signing in**, so the dashboard works as before. Set
  `VITE_AUTH_REQUIRED=true` in `.env` once accounts exist, and that button disappears.
- **What the backend has to add** (the contract is in `src/api/auth.js`):

  | Endpoint | Answer |
  |---|---|
  | `POST /api/auth/login` `{"username", "password"}` | `200 {"token", "user": {"username", "name", "tier"}}`, or `401` |
  | `POST /api/auth/logout` (Bearer token) | `204` |
  | `GET /api/auth/me` (Bearer token) | `200 {"user": {...}}`, or `401` |

- **Tiers** (what each user may open) are decided by the backend and arrive as `user.tier`.
  Pages are not hidden by tier yet; that comes with the backend step.

## Data sources

Choose the source on the **Data sources** page.

### 1. NetGuard service (live)

Records stored by `netguard/service.py` (schema `netguard-alert-v1`). Start it in Ubuntu (WSL)
from the repository folder:

```bash
cd ~/netguard
python3 -m netguard.service --port 8090 --captures-dir network-anomaly-detection/lab/captures
```

- `--captures-dir` is optional. With it, the PCAP page lists the `.pcap` / `.pcapng`
  files in that folder and can load them from the service (read only).
- If `NETGUARD_TOKEN` is set when the service starts, put the same token in **Settings**.
  Leave the setting empty when no token is set.
- The dev server forwards `/api` and `/health` to `http://127.0.0.1:8090`. For another
  address, copy `.env.example` to `.env`, set `NETGUARD_BACKEND_URL` and restart `npm run dev`.

**Sending a capture's flows to the service** (no model runs; every flow is stored as
`unclassified`):

```bash
python3 -m netguard.flow_import network-anomaly-detection/lab/captures/benign_lan.pcap
# or a CSV that src/flow_extractor.py already wrote:
python3 -m netguard.flow_import flows.csv --run-id benign_lan
```

It uses the existing `src/flow_extractor.py` unchanged and sends the flows in batches to
`/api/events/batch`. It reads `NETGUARD_TOKEN` from the environment if set.

### 2. Opened files

Drop files on the Data sources page. They are read in this browser only (nothing is
uploaded) and stay open after a reload (up to 300 MB a file) until you close them.

| File | Where it comes from | Used for |
|---|---|---|
| Flow CSV, CICFlowMeter format | `*.pcap_Flow.csv`, e.g. `network-anomaly-detection/localdata/` | Flows, labels (Label column), alerts |
| Flow CSV, repo extractor format | `python src/flow_extractor.py capture.pcap flows.csv` | Flows (no label column, so shown as Unclassified) |
| NetGuard records (.json / .jsonl) | `curl "http://127.0.0.1:8090/api/events?limit=1000" > events.json` | Flows, labels, severity, syslog events |
| PCAP / PCAPNG | `lab/captures/*.pcap` (tcpdump) | PCAP page, packet links on flows |

Files are parsed in a background worker, so large files do not freeze the page.

## What the sensor can see

The lab (team repository, commit `7296671`) captures with tcpdump in the `capture` container,
which shares r1's network, on r1's server-farm interface (10.10.10.2), with the filter
`(tcp or udp) and net 10.10.10.0/24`. Captured data therefore only holds traffic to or from
the server farm. Client-to-client traffic in LAN A, B or C is not in the data. The Network
map marks the captured link, and the Devices pages say this where it matters.

The lab devices are listed in `src/config/labTopology.js`: three routers (static routes), three
attackers (one per LAN; each attack script picks one), seven clients (three of them Debian),
win-a1 (added locally), three servers, victim-tls and dns.

## How existing data is used

- **Benign / malicious / unclassified**: from the record's `decision` (`alert`, `benign`,
  `unclassified`), or for CSV files from the Label column (`Benign` = benign, empty or
  `NeedManualLabel` = unclassified, any other label = malicious).
- **Alerts**: malicious flows grouped by label + source IP + destination IP. The dashboard
  does not create alerts of its own.
- **Alert status** (live mode only): Open, Acknowledged or Closed, saved on the service with
  the analyst name from Settings. It is stored apart from the events, so records are never
  changed. With opened files every alert shows as Open.
- **Severity**: only service records have one, shown as recorded. CSV flows show "–".
- **Packets ↔ flows**: a flow's packets are the packets in the open captures with the same
  protocol, addresses and ports (both directions).
- Rows a CSV cannot support (no IP address, broken lines, repeated headers) are skipped and
  reported on the Data sources page. Nothing is filled in.

## Pages

The menu is grouped the way Security Onion groups its pages.

| Group | Page | What it shows |
|---|---|---|
| | Overview | Flows, packets, bytes, addresses, malicious and unclassified counts, open alerts, traffic over time, capture status, flows by label, protocols with their share, top sources, destinations and ports |
| Monitor | Alerts | Severity tabs with counts; grouped alerts with status filter; investigation panel with timeline, flows and status buttons |
| Monitor | Hunt | Every flow, with filters, Group by (conversation, destination, service), Sent and Received bytes, a detail panel, and Export CSV of what matches |
| Investigate | PCAP | Packets of opened or server captures: protocol buttons, follow stream, Copy as filter, decoded headers, hex view, statistics |
| Investigate | Network map | Lab topology with the captured link, communication and alert paths |
| Investigate | Devices | Tabs by type (servers, clients, attackers, routers, outside the lab); device page with alerts, partners, timeline, logs |
| Report | Analytics | Statistics by label, protocol, port, duration and time; compare two time windows or two sessions |
| | Data sources | Live service or files; open and close files |
| | Settings | Token, polling, the name used when not signed in, what the backend provides |

Old addresses (`#/traffic`, `#/packets`) open Hunt and PCAP.

**Filters** (top left) opens one panel with everything that narrows what every page shows:
find a device by IP or name, capture session, time range (counted back from the newest record),
source and destination IP, protocol and label. Active filters show as chips beside the button;
each chip has its own remove button.

Left for later: the per-alert PDF report (from the team's template), cases, and MITRE ATT&CK
technique names next to each attack type.

## Backend changes this version needs

These were added to the repository on a local branch (`dashboard-integration`) and are in
the separate backend package. Existing endpoints and the capture pipeline are unchanged.

| File | Change |
|---|---|
| `netguard/alerts.py` | `from_flow()` builds an `unclassified` flow record; `validate()` accepts `event_source "flow"` only with decision `unclassified`, no score and no model version |
| `netguard/flow_import.py` | New command that sends a capture's flows to the service |
| `netguard/storage.py` | New `alert_status` table, `set_alert_status()`, `alert_statuses()` |
| `netguard/service.py` | `GET /api/captures`, `GET /api/captures/<name>`, `GET`/`POST /api/alert-status`, `--captures-dir` |
| `network-anomaly-detection/tests/test_dashboard_api.py` | 11 tests for the above |

## What is still missing

- Accounts and tiers on the service (see Sign in and sign out).
- The sensor is not attached to the main lab yet, so live mode only has what
  `flow_import` sent.
- No byte counts in sensor records (CICFlowMeter CSVs and `flow_import` records have them).
- No topology endpoint: the map uses `src/config/labTopology.js` (from the lab compose file).
- No push channel: the dashboard polls `GET /api/events?after=<sequence>`.

## Structure

```
src/
  api/            service client, live source, file source, sign-in contract (auth.js), capabilities
  importers/      flow CSV, NetGuard records, PCAP/PCAPNG readers, worker, stored files
  hooks/          settings, session (useAuth), opened files, data loading + polling, global filters
  utils/          labels (as written), alert grouping, counts, formatting, devices, CSV export
  config/         lab topology and capture point
  components/ charts/ layouts/ pages/ alerts/ analytics/ network-map/ packet-analyzer/
  styles/
```

`npm run lint` checks the code; `npm run build` makes a static build in `dist/`.
