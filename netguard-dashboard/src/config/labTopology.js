// The NetGuard lab as defined in network-anomaly-detection/lab/docker-compose.yml
// (team repository, branch Net-Guard) plus the Windows 11 client win-a1.
// The backend has no topology endpoint yet, so the map and device names come from here.
// Change this file when the lab changes.

export const SEGMENTS = [
  { id: 'lan_a', name: 'LAN A', subnet: '10.10.1.0/24', role: 'Employees' },
  { id: 'servers', name: 'Server farm', subnet: '10.10.10.0/24', role: 'Services' },
  { id: 'core', name: 'Core', subnet: '10.10.2.0/24', role: 'Router links (OSPF area 0)' },
  { id: 'lan_b', name: 'LAN B', subnet: '10.10.3.0/24', role: 'Employees' },
  { id: 'lan_c', name: 'LAN C', subnet: '10.10.4.0/24', role: 'Employees' },
]

export const DEVICES = [
  { id: 'r1', name: 'r1', type: 'router', segment: 'core', ip: '10.10.1.2', interfaces: { lan_a: '10.10.1.2', core: '10.10.2.2', servers: '10.10.10.2' }, note: 'Capture point (capture container shares its interfaces)' },
  { id: 'r2', name: 'r2', type: 'router', segment: 'core', ip: '10.10.2.3', interfaces: { core: '10.10.2.3', lan_b: '10.10.3.2' } },
  { id: 'r3', name: 'r3', type: 'router', segment: 'core', ip: '10.10.2.4', interfaces: { core: '10.10.2.4', lan_c: '10.10.4.2' } },
  { id: 'attacker', name: 'attacker', type: 'attacker', segment: 'lan_a', ip: '10.10.1.11', note: 'Runs the labelled attack scripts' },
  { id: 'client-a1', name: 'client-a1', type: 'client', segment: 'lan_a', ip: '10.10.1.20' },
  { id: 'client-a2', name: 'client-a2', type: 'client', segment: 'lan_a', ip: '10.10.1.21' },
  { id: 'win-a1', name: 'win-a1', type: 'windows', segment: 'lan_a', ip: '10.10.1.30', note: 'Windows 11 VM (dockur)' },
  { id: 'server-a', name: 'server-a', type: 'server', segment: 'servers', ip: '10.10.10.10', note: 'web.corp.lab, HTTPS' },
  { id: 'server-b', name: 'server-b', type: 'server', segment: 'servers', ip: '10.10.10.11', note: 'files.corp.lab, SMB and FTP' },
  { id: 'server-c', name: 'server-c', type: 'server', segment: 'servers', ip: '10.10.10.12', note: 'db.corp.lab, PostgreSQL' },
  { id: 'victim-tls', name: 'victim-tls', type: 'server', segment: 'servers', ip: '10.10.10.30', note: 'Vulnerable TLS server (Heartbleed demo)' },
  { id: 'dns', name: 'dns', type: 'dns', segment: 'servers', ip: '10.10.10.53', note: 'Lab DNS for corp.lab' },
  { id: 'client-b1', name: 'client-b1', type: 'client', segment: 'lan_b', ip: '10.10.3.20' },
  { id: 'client-c1', name: 'client-c1', type: 'client', segment: 'lan_c', ip: '10.10.4.20' },
]

export const DEVICE_TYPE_TEXT = {
  router: 'Router', attacker: 'Attacker', client: 'Linux client', windows: 'Windows client',
  server: 'Server', dns: 'DNS server', unknown: 'Unknown device',
}
