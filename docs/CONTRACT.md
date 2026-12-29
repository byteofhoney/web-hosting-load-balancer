# Contract between frontend and backend

- New fields may be added. Renaming or removing one needs agreement in a PR.
- All times are ISO 8601 in UTC. The frontend converts them to local time.
- Lists have the newest item first.

## Socket.IO events

Always from the load balancer to the browser, on the same address as the website.

| Event | When | Payload |
| --- | --- | --- |
| `snapshot` | Once, right after a browser connects | `{ servers, requests, stats }`, up to 50 requests |
| `request:log` | After every proxied or cached request | one request object |
| `servers:status` | When a status changes and after every health cycle | `{ servers, updatedAt }` |
| `stats:update` | Every 2 seconds | stats object |

Above 100 requests per second (`LOG_EVENTS_PER_SECOND`), extra `request:log`
events are not sent, so the dashboard stays usable. `stats` still counts them.

### Request object

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | `req_000123` |
| `timestamp` | string | When the request finished |
| `method` | string | `GET`, `POST`, ... |
| `path` | string | Path with query string |
| `type` | string | `page`, `static`, `api` or `other` |
| `status` | number | HTTP status sent to the browser. `499` means the browser left before a reply |
| `server` | string or null | `server-a`, `server-b`, or null if no server answered |
| `cache` | string | `HIT`, `MISS` or `BYPASS` |
| `cachedFrom` | string or null | On a HIT, the server that first produced the copy |
| `durationMs` | number | Time inside the load balancer, one decimal |
| `sizeBytes` | number | Response body size |
| `clientIp` | string | The browser's IP address |

### Server object

| Field | Type | Meaning |
| --- | --- | --- |
| `id`, `name`, `url` | string | For example `server-a`, `Server A`, `http://192.168.43.11:3001` |
| `status` | string | `up` or `down` |
| `lastCheckedAt` | string | Time of the last health check |
| `responseTimeMs` | number or null | Last health check time, null if it failed |
| `consecutiveFailures` | number | Failures in a row |
| `requestsHandled` | number | Requests this server answered |

### Stats object

```json
{
  "totalRequests": 120,
  "cacheHits": 45,
  "cacheMisses": 30,
  "bypassed": 45,
  "cacheHitRate": 0.6,
  "perServer": { "server-a": 40, "server-b": 35 },
  "cacheEntries": 12,
  "uptimeSeconds": 300
}
```

`cacheHitRate` is hits / (hits + misses), from 0 to 1.

## REST endpoints

| Method and path | Answered by | Returns |
| --- | --- | --- |
| `GET /lb/health` | load balancer | `{ status, role, uptimeSeconds }` |
| `GET /lb/status` | load balancer | `{ servers, updatedAt }` |
| `GET /lb/stats` | load balancer | stats object |
| `GET /lb/requests?limit=50` | load balancer | `{ requests }`, at most 100 |
| `POST /lb/cache/clear` | load balancer | `{ cleared: 12 }` |
| `GET /api/files` | load balancer | `{ files, hosts, maxFileBytes }` |
| `POST /api/files?name=photo.jpg` | load balancer | `201` and `{ file }`. The body is the file itself |
| `GET /api/files/:id/download` | all laptops in turn | the file |
| `GET /api/files/:id/view` | all laptops in turn | image preview, if `hasPreview` |
| `GET /health` | web server | `{ status, server, uptimeSeconds }` |
| `GET /api/info` | web server | `{ server, name, port, hostname, time }` |

Errors are `{ "error": "message" }` with a matching status code. `/lb/*` and
`/socket.io/*` requests do not appear in the request log. Neither does
`GET /api/files`, because every open Files page asks for it every 3 seconds.

### File object

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Used in the download address |
| `name` | string | Cleaned file name |
| `sizeBytes` | number | Size, at most `maxFileBytes` |
| `type` | string | Image type, otherwise `application/octet-stream` |
| `hasPreview` | boolean | True for JPEG, PNG, GIF and WebP up to 10 MB |
| `uploadedAt` | string | Time of the upload |
| `source` | object or null | Who uploaded it: `{ ip, device }`, such as `192.168.43.25` and `Chrome on Android`. `device` can be null |
| `copies` | string[] | Laptops that can send it now: `load-balancer`, `server-a`, `server-b` |

Upload errors: `400` empty, `413` too large, `507` storage full. In the request
log, a download from the load balancer's own disk is a `HIT` with `server: null`.
Downloads from the servers are `BYPASS`.

The servers also have `/internal/files` routes for the copies. The load balancer
does not pass requests from browsers to them.

## Response headers

| Header | Set by | Values |
| --- | --- | --- |
| `X-Served-By` | servers, or the load balancer on a HIT | `server-a`, `server-b`, `lb-cache` |
| `X-Cache` | load balancer | `HIT`, `MISS`, `BYPASS` |
| `Cache-Control` | servers | pages `no-cache`, files `public, max-age=60`, API `no-store` |
