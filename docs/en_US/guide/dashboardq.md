---
description: Troubleshoot common Nezha Monitoring V2 Dashboard issues involving IPs, reverse proxies, database locks, service history, IOStream quotas, configuration, login, and runtime logs.
outline: deep
---

# Dashboard FAQ

---

## Why is the IP displayed in the Dashboard different from the Agent's actual IP?

The IP displayed in the Dashboard is the outbound IP detected and reported by the Agent using [IP-API](https://github.com/nezhahq/agent/blob/main/pkg/monitor/myip.go).  
If the displayed IP differs from the one provided by your service provider, possible reasons include:

1. **Service Provider Uses an Inbound IP**: The IP provided by your service provider might be a high-defense or mapped inbound IP rather than the actual outbound IP.
2. **Multi-line or Dedicated Line Environments**: Multi-line servers or IPLC dedicated lines may cause discrepancies in outbound IPs.

### Verify the Outbound IP
Run the following commands on the Agent server to test the outbound IP:
```shell
curl https://ipapi.co/ip/
curl ip.sb
curl ip-api.com
```

---

## Dashboard Installation/Restart/Update Fails with: `iptables ......`

1. **Restart Docker**  
   Run the following commands to restart Docker:
   ```shell
   systemctl status docker
   systemctl restart docker
   systemctl status docker
   ```

2. **Disable or Remove iptables**  
   If the issue persists, try disabling or removing `iptables`.

3. **Switch to an Official Kernel**  
   Some issues might be related to the kernel. Switching to the official kernel could help resolve the problem.

---

## Dashboard Layout Errors or Missing CSS Resources

This is typically caused by missing or inaccessible CSS files. Solutions:

1. **Restart and Update the Dashboard**  
   Use the one-click script and select `Update Dashboard`.

2. **Check Nginx Configuration**  
   If the issue persists, check and modify the Nginx vhost configuration:
   - Remove the following section:
     ```nginx
     location ~ .*\.(js|css)?$
         {
             expires      12h;
             error_log /dev/null;
             access_log /dev/null;
         }
     ```
   - Save the configuration and clear the cache for the browser, Nginx, and CDN.

3. **Refresh the Page**  
   The layout should return to normal.

---

## DDNS Is Not Updated and the Log Shows `cannot find DDNS provider ...`

The provider in the DDNS configuration is not a value Dashboard supports. Supported values are `dummy`, `webhook`, `cloudflare`, `tencentcloud`, and `he` (the options in the **DDNS Provider** drop-down in the admin panel). Choosing a provider in the admin panel cannot cause this, and Dashboard also rejects unsupported providers when a DDNS configuration is created or saved ("unsupported DDNS provider"). It usually means another value was written through the API by an earlier version, or directly into the database.

When this happens, Dashboard keeps running, but none of the DDNS configurations linked to that server are updated this time, and the log shows `NEZHA>> Failed to update DDNS for server ...: cannot find DDNS provider ...`. Edit the DDNS configuration in the admin panel, select the provider again, and save it.

---

## DDNS Update Fails: `Failed to update IPv4 record of domain ...`

`Failed to update IPv4 record of domain ...` or `Failed to update IPv6 record of domain ...` in the log is followed by the cause. A common cause is incorrect credentials; check them against the [DDNS provider list](/en_US/guide/ddns.html#provider-list): the `cloudflare` token and the `he` DDNS key go in **DDNS Credential 2**; for `tencentcloud`, the SecretId goes in **DDNS Credential 1** and the SecretKey in **DDNS Credential 2**. Also make sure the domain's zone belongs to that provider account. For `webhook`, a cause of `unexpected HTTP status code ...` means the provider returned a non-2xx status code; check the webhook URL, request method, headers, body and credentials against the provider's documentation.

If the log shows `Failed to split domain SOA for ...`, Dashboard could not determine the domain's zone through DNS queries. Check that the domain is spelled correctly and that Dashboard can reach the configured DNS servers (see the `dns_servers` setting).

---

## Dashboard Warning: `NEZHA>> Invalid service monitoring report...`

This issue usually arises from version mismatches between the Dashboard and Agent.  
**Solution**: Update both the Dashboard and Agent to the latest versions.

---

## Server Network Monitoring Page Displays Empty

This error indicates:
1. `TCP-Ping` or `ICMP-Ping` monitoring has not been configured in the Services page.
2. Monitoring data has not yet been generated.  
**Solution**: Complete the configuration and wait for some time before checking the data.

---

## `/terminal` or `/ws` Not Working After Enabling HTTPS

This issue is often caused by incomplete certificates:

1. Check the logs for the following error:
   ```plaintext
   x509: certificate signed by unknown authority
   ```
2. If this error appears, replace the certificate with a complete one to resolve the issue.

---

## Data Modification or Feature Extensions

If you need to modify Dashboard data (e.g., batch creation of Agents), you can operate directly on the database.  
### Caution:
- The database is `sqlite3` and is located at `/opt/nezha/dashboard/data/sqlite.db`.
- Always back up the database before making changes.
- Stop the Dashboard container before making changes.  
::: danger  
Do not modify the database carelessly! Incorrect changes may corrupt data or prevent the Dashboard from starting.
:::

---

## Does the Dashboard Update Automatically?

The Dashboard does not update automatically. Updates must be performed manually using the script.  
Agents, by default, update automatically.

---

## Error: `Agent signaling dispatch failed` when connecting to the Online Terminal

This issue may be caused by:
1. **Agent Offline**: Check if the Agent is running normally.
2. **Unstable Connection**: Ensure the connection between the Agent and Dashboard is stable, and troubleshoot any network issues.

---

## Error: `You have not specify the installed host.` when Copying Installation Commands

### Cause

This error occurs if the **`Dashboard Server Domain/IP (without CDN)`** field is not configured in the settings.  
This configuration is required to generate the installation commands correctly.

### Solution

1. **Go to Settings**  
   Log in to the Dashboard, click on the avatar in the top-right corner, and select **`System Settings`**.

2. **Configure the Server Domain/IP**  
   In the **`Dashboard Server Domain/IP (without CDN)`** field, enter your server's domain or IP address.  
   Example:
   - **Domain**: `data.example.com`
   - **IP**: `123.123.123.123`

3. **Save Settings**  
   After configuring, save the settings and return to the installation commands page. Copy the commands again.

---

## File Manager Upload/Download Freezes

### Cause

1. **Buffer Size Issue**  
   File Manager (FM) sends data in 1 MiB chunks. If the proxy's buffer size is smaller than 1 MiB, transfers may freeze.

2. **CDN Performance Impact**  
   Using a CDN can significantly degrade performance or cause freezes during transfers.

### Solution

#### 1. Adjust Proxy Buffer Size

For common proxies like Nginx and Caddy, ensure the buffer size is set to at least 1 MiB:

**Nginx Example**:
```nginx
proxy_buffer_size 2m;
proxy_buffers 4 2m;
proxy_busy_buffers_size 4m;
```
Reload the configuration:
```bash
sudo nginx -s reload
```

**Caddy Example**:
```caddy
reverse_proxy {
    transport http {
        read_buffer 2MB
        write_buffer 2MB
    }
}
```
Restart the Caddy service after saving the configuration.

#### 2. Direct Connection

Bypass the CDN and connect directly to the origin server for file transfers. Ensure the connection points directly to the server's IP or domain and is stable.

---

## Unable to Connect Agent with Nginx Reverse Proxy for gRPC

Current Agents send both the hyphenated `client-secret` and `client-uuid` authentication headers and the legacy underscore variants. Dashboard accepts both forms as well. You normally do not need `underscores_in_headers` or `ignore_invalid_headers` for Agent authentication.

If the connection still fails, check the following first:

1. Upgrade both Dashboard and Agent, then regenerate or verify the connection address, UUID, and secret in the installation command.
2. Make sure the Nginx gRPC location uses `grpc_pass` and does not clear `client-secret` or `client-uuid`.
3. Make sure the TLS option matches the proxy entry protocol, and inspect the Dashboard, Agent, and Nginx error logs.

Keep the legacy configuration only when an older Agent or Dashboard must remain compatible: enable `underscores_in_headers on;` and `ignore_invalid_headers off;` in the `server` block, then forward `client_secret` and `client_uuid` as needed. Remove this compatibility configuration after upgrading.

---

## Terminal, File Manager, or NAT Reports Too Many Concurrent Streams

Dashboard limits active IOStreams so that terminal sessions, file transfers, or NAT connections cannot exhaust resources:

- `too many concurrent streams for this user`: one user already occupies 20 online-terminal or file-manager streams.
- `too many concurrent streams for this server`: one target server already occupies 40 streams in total. This count includes terminal, file manager, NAT, and MCP file transfers.

Close unused terminals, file-manager windows, NAT connections, or file transfers and retry. If the count appears incorrect, first confirm that the clients have actually disconnected, then inspect Dashboard logs for connections that have not ended.

---

## Dashboard log: `agent task queue full` {#agent-task-queue-full}

For every connected Agent the Dashboard keeps one bounded queue of service monitor probes and one of scheduled task commands waiting to be sent. When more tasks are due at the same moment than a queue holds, the extra tasks are dropped (those probes produce no data point in that round) and the log shows a line like:

```text
NEZHA>> agent task queue full: server=12 queue=probe depth=256/256, dropped 55 task(s) in the last 1s. Monitoring probes that fire at the same moment exceed the per-agent queue; raise agent_task_queue.probe_capacity in config.yaml (or NZ_AGENTTASKQUEUE_PROBECAPACITY) and restart the dashboard.
```

- `server` is the server ID, `queue` is the queue (`probe` for service monitors, `command` for scheduled tasks), `depth` is the current depth/capacity, and `dropped` is the number of tasks dropped in that period. For each server and queue, the first drops are logged about 1 second later in one line (a whole wave together), then at most one line per minute; an Agent that reconnects stays in the same window.
- A single occurrence can be ignored. If it appears in every monitoring interval, raise the matching capacity under [`agent_task_queue`](/en_US/configuration/dashboard.html#agent-task-queue) as the log suggests (within the allowed range, otherwise the Dashboard refuses to start) and restart the Dashboard. Size it to the number of service monitors (or scheduled tasks) that are due at the same moment and cover the same server.
- A line starting with `agent task delivery to server=... timed out` means the Dashboard could not send tasks within 1 second, usually because the Dashboard host is overloaded or that Agent connection is stalling. A larger queue does not help; check the Dashboard host load and that Agent's network.
