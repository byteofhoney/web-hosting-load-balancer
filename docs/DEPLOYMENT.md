# Deployment on three laptops

| Laptop | Runs | Port |
| --- | --- | --- |
| 1 | Load balancer | 8080 |
| 2 | Server A | 3001 |
| 3 | Server B | 3002 |

Only two laptops? Run the load balancer and Server A on the same one.

Commands are for Windows PowerShell. Run them in the project folder.

## 1. Choose the network

Put all devices on the same Wi-Fi. **For 20 or more devices, use a Wi-Fi router
or access point, not a hotspot.** A Windows hotspot accepts 8 devices by default,
and many phones have a similar limit. The router does not need internet access.

Some campus networks block devices from reaching each other. Test early.

## 2. Install (every laptop, needs internet)

Install [Git](https://git-scm.com) and the LTS version of
[Node.js](https://nodejs.org) (20.19 or newer), then:

```powershell
git clone https://github.com/byteofhoney/web-hosting-load-balancer.git
cd web-hosting-load-balancer
npm run setup
```

If PowerShell says that running scripts is disabled, type `npm.cmd` instead of
`npm`.

## 3. Find the IP addresses

On laptops 2 and 3, run `ipconfig` and note the **IPv4 Address** under the Wi-Fi
adapter. Find laptop 1's address too: that is the one users will open.

## 4. Open the firewall

Open PowerShell **as Administrator** and run one line per laptop:

```powershell
# Laptop 1
New-NetFirewallRule -DisplayName "LB 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Any
# Laptop 2
New-NetFirewallRule -DisplayName "Server 3001" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Any
# Laptop 3
New-NetFirewallRule -DisplayName "Server 3002" -Direction Inbound -Protocol TCP -LocalPort 3002 -Action Allow -Profile Any
```

If a "Node.js" firewall window appears later, choose Allow. If someone pressed
Cancel on it before, Windows added a blocking rule: delete the "Node.js" entries
under Windows Defender Firewall, Inbound Rules.

## 5. Tell the load balancer where the servers are

On laptop 1, run `notepad load-balancer\.env` and put in the real addresses:

```
SERVER_A_URL=http://192.168.43.11:3001
SERVER_B_URL=http://192.168.43.12:3002
```

## 6. Start, in this order

```powershell
npm run start:a     # laptop 2
npm run start:b     # laptop 3
npm run start:lb    # laptop 1
```

Laptop 1 should print `Server A is UP`, `Server B is UP` and the addresses to
open. Plug all laptops in and turn off sleep while the site is running.

## 7. Check it

From any laptop, using laptop 1's address:

```powershell
curl.exe -i http://192.168.43.10:8080/api/info
```

Run it twice: `X-Served-By` changes between `server-a` and `server-b`. Then open
`http://192.168.43.10:8080` on a phone and `/dashboard` on a laptop.

Finally, simulate 25 users from a laptop that is not running a server:

```powershell
node scripts/load-test.mjs --url http://192.168.43.10:8080 --users 25 --seconds 30
```

It should report `Failed: 0`.

## Shared files

| Setting | Default | Where |
| --- | --- | --- |
| `MAX_FILE_MB` | 50 | `.env` files on all laptops, same value |
| `MAX_STORAGE_MB` | 5120 (5 GB) | `load-balancer\.env` |

Existing `.env` files work without these lines. Every laptop needs free disk space
for all shared files.

There is no delete button. To remove all files, stop everything and delete the
folder `load-balancer\uploads` on laptop 1 and `server\uploads` on laptops 2 and 3.

## Updating

On **every** laptop, then restart its program:

```powershell
git pull
npm run setup
```

`setup` keeps your existing `.env` files.

## Problems

| Problem | Likely cause |
| --- | --- |
| Phone cannot open the site | Firewall (step 4), wrong IP address, or the phone is on mobile data |
| Both servers DOWN | Wrong addresses in `load-balancer\.env`, or firewall on laptops 2 and 3 |
| It worked yesterday | The IP addresses changed. Repeat steps 3 and 5, restart the load balancer |
| `Port ... is already in use` | An old copy is still running. Close its terminal |
| `No built website in ...` | Run `npm run build` |
| Dashboard says "Mock data" | The website was built with mock mode on. Set `VITE_USE_MOCK=false` in `frontend\.env`, run `npm run build` |
| Files stay on "1 of 3 laptops" | The servers run an old version. Update every laptop |
| Log never shows HIT | The browser used its own cache. Use another device or Ctrl+Shift+R |
