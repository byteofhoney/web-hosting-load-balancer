# Testing

## Automated tests

`npm test` runs 29 tests: 5 for the web server and 24 for the load balancer. They
cover round robin, caching, expiry, 304 replies, failover, recovery, timeouts,
the 503 case, the shape of every dashboard event, and file sharing.

## Load test results

Measured on 27 December 2026 with all programs **and** the simulated users on one
2-core Linux machine. This tests the programs, not Wi-Fi. Each simulated user
downloads the whole site on every visit, with no browser cache.

| Test | Requests | Failed | Half answered within | 95% within | Slowest |
| --- | --- | --- | --- | --- | --- |
| 25 users, 30 s | 9,192 | 0 | 1.7 ms | 7.4 ms | 207 ms |
| 200 users, 20 s | 46,752 | 0 | 1.8 ms | 241 ms | 800 ms |
| 25 users without pauses, 10 s | 60,900 | 0 | 15.7 ms | 34.6 ms | 153 ms |
| 25 users, Server B killed and restarted, then Server A frozen | 10,188 | 0 | 1.5 ms | 5.2 ms | 4,008 ms |

The 4-second maximum in the last test is the time limit for a frozen server.

File sharing, same machine, 28 December 2026:

| Test | Result |
| --- | --- |
| 25 people upload 20 MB each at the same time | 0 failed, on all 3 laptops 3.7 s later |
| 25 people make 100 downloads of 20 to 50 MB, Server B killed on the way, 25 others use the website | 0 failed, 0 damaged |

Results on the real LAN:

| Date | Network | Users | Requests | Failed | 95% within |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Demo checklist

Before: follow [DEPLOYMENT.md](DEPLOYMENT.md) up to step 7. The dashboard badge
must say Live.

**Round robin**
- [ ] On Home, press **Ask again** several times. The answer alternates between
      Server A and Server B.

Do not use page reload to show this. Once the files are cached, one reload makes
exactly two server requests: the page goes to one server and the API call to the
other. The box therefore shows the same server every time, although the requests
do alternate. The dashboard log shows it.

**Load balancer cache**
- [ ] Press **Clear LB cache**, open Gallery on a new device: images are MISS
- [ ] Within 30 seconds, open Gallery on a second device: images are HIT

**Browser cache** (DevTools, Network tab, "Disable cache" off)
- [ ] Open Gallery, then go to it again within 60 seconds: images come from disk
      or memory cache, with no new rows in the dashboard
- [ ] Reload after 60 seconds: images return `304`

**Failover**
- [ ] Press Ctrl+C on Server B. The dashboard shows DOWN within about 10 seconds,
      or at once if someone is using the site
- [ ] The site keeps working and every new row says Server A or LB cache
- [ ] Start Server B again: UP within about 5 seconds
- [ ] Stop both servers: `503`. Start them again: the site recovers

**File sharing**
- [ ] Upload an image on the Files page. It appears on another device within a few
      seconds and shows "On 3 of 3 laptops" and the device it came from
- [ ] Download it three times. The dashboard shows LB cache, Server A and Server B
      in turn
- [ ] Try a file over 50 MB: it is refused with a message
- [ ] Stop Server B, upload another file, start Server B again: the file changes
      from "2 of 3" back to "3 of 3"

**Many users**
- [ ] Run the load test with 25 users while the dashboard is open, and stop one
      server halfway. It ends with `Failed: 0`

**Wireshark** (on laptop 1, Wi-Fi adapter)
- [ ] `tcp.port == 8080` shows browser traffic
- [ ] `tcp.port == 3001 || tcp.port == 3002` shows traffic to the servers
- [ ] A cache HIT appears on 8080 only
- [ ] Follow, HTTP Stream shows `X-Served-By`, `X-Cache` and `Cache-Control`
