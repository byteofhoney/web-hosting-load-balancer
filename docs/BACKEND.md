# Backend overview

A small web hosting system that runs on a local network. One laptop is the load
balancer, two laptops host the same website, and any device on the network can
open it. A live dashboard shows which server or cache answered each request.

```mermaid
flowchart TD
    B["Browsers: phones and laptops"] -->|"HTTP and Socket.IO, port 8080"| LB["Load balancer<br/>round robin, health checks, cache"]
    LB -->|"port 3001"| A["Server A<br/>Express"]
    LB -->|"port 3002"| C["Server B<br/>Express"]
```

## Features

- Round robin between two servers
- Health checks, with automatic failover and recovery
- Static file cache on the load balancer, plus browser caching
- File sharing: uploads of up to 50 MB, copied to all laptops, downloads in turn
- Live dashboard: server status, request log, cache hits and misses

![Dashboard while Server B is stopped](screenshots/dashboard-server-down.png)

## Run it on one laptop

Needs [Node.js](https://nodejs.org) 20.19 or newer.

```
npm run setup
npm run start:all
```

Open http://localhost:8080 for the website and http://localhost:8080/dashboard
for the dashboard. Ctrl+C stops everything.

To run it on three laptops, follow [docs/DEPLOYMENT.md](DEPLOYMENT.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run setup` | Installs packages, builds the website, creates the `.env` files |
| `npm run build` | Builds the website again after a frontend change |
| `npm run dev` | The same as `start:all` |
| `npm run start:all` | Runs both servers and the load balancer on this laptop |
| `npm run start:a`, `start:b`, `start:lb` | Runs one part, for the three-laptop setup |
| `npm test` | Runs the backend tests |
| `node scripts/load-test.mjs --users 25 --seconds 30` | Simulates many users at once |

## Folders

| Folder | Contents |
| --- | --- |
| `frontend/` | Website and dashboard (React, Vite, Tailwind CSS) |
| `server/` | The web server (Express), started as Server A or Server B |
| `load-balancer/` | The load balancer (Node.js `http` module, Socket.IO) |
| `scripts/` | Setup, start and load test scripts |
| `docs/` | [Architecture](ARCHITECTURE.md), [deployment](DEPLOYMENT.md), [contract](CONTRACT.md), [testing](TESTING.md) |
