# Architecture

Browsers only ever talk to the load balancer. It answers static files from its
own cache when it can, and passes everything else to one of two identical web
servers.

```mermaid
flowchart TD
    B["Browsers"] -->|"port 8080"| LB["Load balancer"]
    LB -->|"port 3001"| A["Server A"]
    LB -->|"port 3002"| C["Server B"]
    LB -.->|"live events (Socket.IO)"| D["Dashboard page"]
```

| Part | Program | Port | Job |
| --- | --- | --- | --- |
| Load balancer | `load-balancer/` | 8080 | Shares requests, checks servers, caches files, feeds the dashboard |
| Server A | `server/` with `.env.server-a` | 3001 | Hosts the built website and `/api/info` |
| Server B | `server/` with `.env.server-b` | 3002 | The same program with another name and port |

There is no database. The website is a set of built files, and uploaded files are
stored on disk. Statistics live in the load balancer's memory, so they restart
from zero with it.

## What happens to one request

```mermaid
flowchart TD
    R["Request arrives"] --> L{"/lb/* or /socket.io/*?"}
    L -->|yes| O["Load balancer answers itself"]
    L -->|no| S{"Static file in the cache?"}
    S -->|yes| H["Reply from cache: HIT"]
    S -->|no| P{"Any server up?"}
    P -->|no| E["503"]
    P -->|yes| F["Send to the next server in turn"]
    F -->|"error or timeout"| M["Mark it down, try the other server once"]
    F -->|ok| K["Save static files, reply: MISS or BYPASS"]
    M --> K
```

When the reply is finished, the request is counted and sent to every open
dashboard.

## Load balancer files

| File | Job |
| --- | --- |
| `index.js` | Starts the program |
| `app.js` | Creates all parts below and connects them |
| `config.js` | Reads and checks the settings in `.env` |
| `balancer.js` | Round robin: picks the next server that is up |
| `healthChecker.js` | Keeps the up or down state of each server |
| `proxy.js` | Forwards a request, retries, and sends the reply |
| `cache.js` | Stores static files in memory with a time limit |
| `stats.js` | Counters and the last 100 requests |
| `events.js` | Sends live events to the dashboard |
| `controlRoutes.js` | The `/lb/*` endpoints, such as "clear cache" |
| `fileRoutes.js` | Upload, list and download of shared files |
| `fileStore.js` | Saves uploaded files on this laptop's disk |
| `deviceName.js` | Turns the browser's User-Agent into a name such as "Chrome on Android" |
| `replicator.js` | Copies uploaded files to both servers |
| `trackRequest.js` | Measures one request for the log and statistics |

## File sharing

Anyone on the website can upload files of up to 50 MB on the Files page.

```mermaid
flowchart TD
    U["Browser uploads a file"] --> LB["Laptop 1: load balancer saves it"]
    LB -->|copy| A["Laptop 2: Server A"]
    LB -->|copy| B["Laptop 3: Server B"]
    LB --> R["Each download: next laptop in turn"]
    A --> R
    B --> R
```

1. The load balancer writes the upload to its disk piece by piece, so large files
   do not fill the memory.
2. It copies the file to both servers. The page shows "On 3 of 3 laptops" when
   that is done.
3. Downloads rotate: laptop 1, laptop 2, laptop 3, laptop 1, and so on. In the
   dashboard, laptop 1 appears as "LB cache".

**Source.** The uploader's IP address, browser and system are saved with the file
and shown on the page. This identifies a device, not a person: a hotspot can give
the same address to another device later. Through the Vite development server the
address is always `127.0.0.1`.

**Correct copies.** Each file is stored under its SHA-256 hash. A server
calculates the hash itself and refuses a copy that does not match.

**When a laptop fails.** It loses its turn. If it fails during a download, the
next laptop continues from the same byte and the download goes on. A server that
was off receives the files it missed when it returns.

**Safety.** Uploaded files are only offered as downloads, never opened as web
pages. Only real images get a preview, checked by their content, not their name.

Browsers still connect only to the load balancer, so a file from laptop 2 or 3
passes through laptop 1 on its way.

## Networking ideas used

**Round robin.** Requests go A, B, A, B. A server that is down loses its turn.

**Health checks.** Every 5 seconds the load balancer calls `/health` on both
servers. Two failures in a row mean DOWN; one success means UP. This is the
*active* check. There is also a *passive* one: if a real request fails, the
server is marked down at once and checked again a second later.

**Failover.** A failed request is sent to the other server, so the user normally
sees no error. The complete reply is read before anything is sent to the
browser, so this works even if a server dies halfway through a file. Requests
that change data (such as POST) are only retried if the first server never
received them. Otherwise the action could happen twice.

**Two levels of cache.**

| Where | How long | Effect |
| --- | --- | --- |
| Browser | 60 seconds (`Cache-Control: max-age=60`) | No request is sent at all |
| Load balancer | 30 seconds | A request is sent, but no server is used |

After 60 seconds the browser asks "has this changed?" by sending the file's
`ETag`, a fingerprint of its content. If not, the reply is `304 Not Modified`
with no file in it.

**Cache labels.** `HIT`: the load balancer had the file. `MISS`: the file can be
cached but had to be fetched. `BYPASS`: never cached (pages and the API).

**Persistent TCP connections.** The load balancer keeps connections to the
servers open and reuses them, which avoids a new TCP handshake per request.

## Why it handles 20 or more users

- Node.js handles many connections at once without one thread per user.
- After the first visitor, scripts and images come from memory, so most requests
  never reach a server.
- Every wait has a time limit, so a frozen laptop cannot block users for long.
- Memory use is limited: at most 100 cached files of up to 2 MB each.

Measured results are in [TESTING.md](TESTING.md).

## Limits

- The load balancer itself is a single point of failure. If that laptop stops,
  the site is offline. Larger systems run two with a shared IP address.
- If a server freezes or loses Wi-Fi (instead of refusing connections), requests
  already sent to it wait up to 4 seconds before they move to the other server.
- Everyone on the network can upload, and there is no login, virus scan or delete
  button. Only open files from people you trust.
- Traffic is plain HTTP and `/lb/cache/clear` has no login. That is fine on a
  private lab network, not on the public internet.
