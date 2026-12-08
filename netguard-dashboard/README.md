# NetGuard SOC Dashboard

A Security Onion–style network monitoring and investigation dashboard for the NetGuard lab.

**Scope.** The dashboard only displays what the existing NetGuard pipeline already produced:
captured packets, extracted flows, and the labels and alerts the pipeline attached to them.
It has no AI or machine-learning code. It does not classify traffic, compute scores, change
labels, re-run feature extraction or touch the capture pipeline. Labels are shown exactly as
written (`PORT_SCAN`, `Unknown anomaly`, `PortScan`, `DoS-Slowloris`, …).

## Run it (Windows, in VS Code's terminal)

```powershell
cd D:\Grad-Project\Dashboard\netguard-dashboard
npm install
npm run dev
```

Open the address Vite prints (normally <http://localhost:5173>).

## Data sources

Choose the source on the **Data Sources** page.

### 1. NetGuard service (live)

Records the sensor sent to `netguard/service.py` (schema `netguard-alert-v1`). Start the
service in Ubuntu (WSL), on its own or through the lab's integration compose:

```bash
cd ~/netguard
export NETGUARD_TOKEN="$(openssl rand -hex 24)"; echo "$NETGUARD_TOKEN"
python -m netguard.service --port 8090
```

Put the same token in **Settings** (leave it empty if `NETGUARD_TOKEN` is not set).
The service sends no CORS headers, so the dev server forwards `/api` and `/health` to
`http://127.0.0.1:8090`. For another address, copy `.env.example` to `.env`, set
`NETGUARD_BACKEND_URL` and restart `npm run dev`.

### 2. Opened files

Drop files on the Data Sources page. They are read in the browser tab only (nothing is
uploaded) and close when the page reloads.

| File | Where it comes from | Used for |
|---|---|---|
| Flow CSV, CICFlowMeter format | `*.pcap_Flow.csv`, e.g. `network-anomaly-detection/localdata/` | Flows, labels (Label column), alerts |
| Flow CSV, repo extractor format | `python src/flow_extractor.py capture.pcap flows.csv` | Flows (this format has no label column) |
| NetGuard records (.json / .jsonl) | `curl -H "Authorization: Bearer $NETGUARD_TOKEN" "http://127.0.0.1:8090/api/events?limit=1000" > events.json` | Flows, labels, severity, syslog events |
| PCAP / PCAPNG | `lab/captures/*.pcap` (tcpdump) | Packet Analyzer, packet links on flows |

PCAP files work in both modes.

## How existing data is used

- **Benign / malicious**: from the record's `decision` (`alert` / `benign`), or for CSV
  files from the Label column (`Benign` = benign, `NeedManualLabel` or empty = no label,
  any other label = malicious).
- **Alerts**: malicious flows grouped by label + source IP + destination IP. The dashboard
  does not create alerts of its own.
- **Severity**: only service records have one, and it is shown as recorded. CSV flows show "–".
- **Packets ↔ flows**: a flow's packets are the packets in the open PCAPs with the same
  protocol, addresses and ports (both directions).
- Rows a CSV cannot support (no IP address, broken lines, repeated headers) are skipped and
  reported on the Data Sources page; nothing is filled in.

## Pages

| Page | What it shows |
|---|---|
| Overview | Flows, packets, alerts, benign/malicious share, traffic over time, labels, top IPs, latest alerts |
| Alerts | Grouped alerts with filters; investigation drawer with timeline and flows |
| Network Traffic | Every flow, with filters (IP, port, protocol, label, status) and a detail drawer |
| Packet Analyzer | Packets of opened PCAPs: filters, follow stream, decoded headers, hex view, statistics |
| Network Map | Lab topology (from docker-compose) with communication and alert paths |
| Devices | Lab devices and other addresses seen; device page with alerts, partners, timeline, logs |
| Analytics | Traffic statistics by label, protocol, port, duration and time |
| Data Sources | Live service or files; open and close files |
| Settings | Token, polling, analyst name, what the backend provides |

## What the backend does not provide (reported, not worked around)

- No endpoint for capture files or packets: the Packet Analyzer reads PCAP files instead.
- No way to acknowledge or close alerts: every alert shows as Open.
- No byte counts or inter-arrival times in service records (CICFlowMeter CSVs have them).
- No topology endpoint: the map uses `src/config/labTopology.js` (from the lab compose file).
- No push channel: the dashboard polls `GET /api/events?after=<sequence>`.

## Structure

```
src/
  api/            service client, live source, file source, capabilities
  importers/      flow CSV, NetGuard records, PCAP/PCAPNG readers
  hooks/          settings, opened files, data loading + polling, global filters
  utils/          labels (as written), alert grouping, counts, formatting, devices
  config/         lab topology
  components/ charts/ layouts/ pages/ alerts/ network-map/ packet-analyzer/
  styles/
```

`npm run lint` checks the code; `npm run build` makes a static build in `dist/`.
