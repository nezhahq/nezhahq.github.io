---
description: Configure Nezha Monitoring V2 DDNS to update DNS records after Agent IP changes, including provider credentials, domains, IP selection, triggers, and sensitive-field editing.
outline: deep
---

# DDNS

The DDNS feature is designed for servers using dynamic IP addresses. When an Agent server reports a new IP, the Dashboard automatically updates the DNS records based on your configuration.

## Why Use Nezha's DDNS Feature?

- **Centralized Management**: Conveniently manage DDNS settings in the Dashboard without deploying separate DDNS services on each server.
- **Enhanced Security**: Sensitive information is only stored on the Dashboard server, reducing the risk of data leaks.

## Configuration Instructions

DDNS can be configured directly in the Dashboard's admin panel.

1. **Access the DDNS Configuration Page**  
   Navigate to the **DDNS** option in the menu to open the configuration page.  

2. **Create a New Configuration**  
   Click **New Configuration** and fill in the following details:
   - **Name**: A unique name for identifying the configuration.
   - **DDNS Provider**: Select the DNS provider.
   - **Domain (comma-separated)**: Enter the domains to be updated, separated by commas if multiple. Supports IDNs (Internationalized Domain Names).
   - **Max Retry Attempts**: The maximum number of retries for DDNS updates (default: 3, range: 1–10).
   - **DDNS Credential 1** and **DDNS Credential 2**: Optional credentials depending on the provider (see [Provider List](#provider-list)).

3. **Webhook-Specific Configuration**  
   If using the `webhook` provider, follow the [Webhook Configuration Instructions](#webhook-configuration-instructions).

4. **Enable Options**  
   Enable at least one of **DDNS for IPv4** or **DDNS for IPv6**; otherwise, updates will not occur.

5. **Associate with Servers**  
   After adding a DDNS configuration, modify the server settings to enable DDNS functionality:
   - **Enable DDNS**: Go to the `Servers` page and enable DDNS for the target server.
   - **DDNS Configuration**: Select the appropriate DDNS configuration ID, which can be searched by name.

---

## Missing IP Addresses

IPv4 and IPv6 updates and retries are handled independently. If an enabled address family is empty in the Agent's report, Dashboard attempts to delete the corresponding A or AAAA record rather than writing an empty address or always keeping the old record.

Deletion requires the DNS provider to implement `RecordDeleter`. Unsupported providers skip deletion and log it; this does not mean the record was deleted. The Webhook provider currently does not implement this interface. Before upgrading, ensure enabled address families match the node's actual networking so a temporarily missing address does not remove a record you need to keep.

## Webhook Configuration Instructions

Webhooks allow you to customize HTTP requests for third-party services or other specialized needs.

### Options

- **Webhook URL**: The URL for the HTTP request. Placeholders are only replaced in query parameter values, and the replaced values are URL-encoded; placeholders in the path or host are not replaced.
- **Webhook Request Method**: Choose from `GET`, `POST`, `PATCH`, `DELETE`, or `PUT`.
- **Webhook Request Type**: The request body format, either `JSON` or `Form`, sent as `application/json` or `application/x-www-form-urlencoded` respectively (`GET` requests do not set `Content-Type`).
- **Webhook Request Headers**: A JSON object whose keys and values are strings; nesting is not supported. Values may contain placeholders, for example `{"Authorization": "Bearer #access_secret#"}`.
- **Webhook Request Body**: No body is sent for `GET` and `DELETE`.
  - `JSON`: the template is sent as the request body. Placeholders are replaced with JSON-escaped strings **without quotes**, so add the quotes in the template yourself, for example `{"ip": "#ip#"}`. Use this type when you need a nested structure.
  - `Form`: also written as a JSON object of key-value pairs (nesting is not supported). Dashboard replaces the placeholders in the values and sends them form-encoded. For example, `{"hostname": "#domain#", "myip": "#ip#"}` is sent as `hostname=www.example.com&myip=203.0.113.10`.

Webhook target restrictions: the URL must use `http` or `https`. For security reasons, Dashboard rejects requests to non-public targets such as loopback addresses, private networks, link-local addresses and reserved addresses, does not follow redirects, and always verifies certificates for HTTPS. Dashboard uses the HTTP status code to decide whether an update succeeded: a 2xx response counts as success; any other status code (including a 3xx, since redirects are not followed), a request that cannot be sent, or a missing response counts as a failure and is retried (at most **Max Retry Attempts** attempts in total). Dashboard does not check the response body.

When a DDNS configuration is read, the API and admin frontend hide Credential 2 (`access_secret`) as well as the Webhook URL, request headers, and request body. Leaving these sensitive fields empty while editing preserves their stored values. To clear a stored value, delete and recreate the DDNS configuration.

---

### Placeholders

| Placeholder      | Description                      |
| ---------------- | -------------------------------- |
| `#ip#`           | Address of the record being updated: the IPv4 address for an A record, the IPv6 address for an AAAA record |
| `#domain#`       | Domain (one domain per request) |
| `#type#`         | IP type: `ipv4` for an A record, `ipv6` for an AAAA record |
| `#record#`       | Record type: `A` or `AAAA`      |
| `#access_id#`    | DDNS Credential 1               |
| `#access_secret#`| DDNS Credential 2               |

### Updating IPv4 and IPv6 Separately

Each webhook request updates a single record. For every domain in the configuration, Dashboard handles the A record first and then the AAAA record, and each record is retried independently: `#ip#` is the IPv4 address in requests for the A record and the IPv6 address in requests for the AAAA record. If a request cannot be sent, gets no response, or gets a non-2xx status code, the request for that record is sent again (at most **Max Retry Attempts** attempts in total), so the same record may receive more than one request. No request is sent for an address family whose address is empty (see [Missing IP Addresses](#missing-ip-addresses)).

So use `#record#` or `#type#` in the template to tell the provider which record a request is for, and the same configuration updates both IPv4 and IPv6. The endpoints and parameter names below are made up; replace them according to your provider's documentation:

- **URL query parameters**:

  ```
  https://ddns.example.com/update?hostname=#domain#&type=#record#&ip=#ip#
  ```

  When the server has both the IPv4 address `203.0.113.10` and the IPv6 address `2001:db8::10`, and both requests succeed without retries, the domain `www.example.com` receives two requests: first with `type` set to `A` and `ip` set to `203.0.113.10`, then with `type` set to `AAAA` and `ip` set to `2001:db8::10` (values in query parameters are URL-encoded, so `:` becomes `%3A`).

- **JSON request body** (set the request type to `JSON`):

  ```json
  {
    "hostname": "#domain#",
    "record_type": "#record#",
    "ip_version": "#type#",
    "content": "#ip#"
  }
  ```

  The request for the AAAA record has this body:

  ```json
  {
    "hostname": "www.example.com",
    "record_type": "AAAA",
    "ip_version": "ipv6",
    "content": "2001:db8::10"
  }
  ```

Each request carries only the address of its own record; if your provider's API requires both the IPv4 and the IPv6 address in a single request, the current placeholders cannot express that.

---

### Oray Webhook Example
<details>
  <summary>Click to Expand/Collapse</summary>

- **URL**: `http://ddns.oray.com/ph/update?hostname=#domain#&myip=#ip#`
- **Request Method**: `GET`
- **Request Headers**:  
  ```json
  {
    "Authorization": "Basic dXNlcjpwYXNz"
  }
  ```
  Here, `dXNlcjpwYXNz` is the Base64 encoding of `username:password`; the example encodes `user:pass`. Replace it with the encoding of your own username and password (for example `printf '%s' 'user:pass' | base64`, making sure no trailing newline is encoded).
- **Notes**: Oray only supports A records, so only enable IPv4.

</details>

---

## Provider List

| Provider         | Credential 1 (ID) | Credential 2 (Secret) |
| ---------------- | ---------------- | --------------------- |
| `dummy`          | ❌               | ❌                    |
| `webhook`        | Optional         | Optional              |
| `cloudflare`     | ❌               | ✅                    |
| `tencentcloud`   | ✅               | ✅                    |
| `he`             | ❌               | ✅                    |

### `cloudflare` Token Permissions

The Token needs to assign the following permissions to the target domain name:
   `Zone.Zone:Read`, `Zone.DNS:Edit`

### Obtaining Secret for `he`

Provider `he` uses a DDNS key unique to each record as a Secret. Therefore, you must first create the corresponding A/AAAA record, check `Enable entry for dynamic dns`, and then set the new DDNS key in the corresponding DDNS field.

---

## Viewing Logs

DDNS updates are written to the Dashboard's runtime log (for a Docker deployment, use `docker logs`). Each attempt and its result take one line, and IPv4 and IPv6 are logged separately. For example:

```shell
2024/03/16 23:16:25 NEZHA>> Updating IPv4 record of domain ddns.example.com: 1/3
2024/03/16 23:16:28 NEZHA>> Update IPv4 record of domain ddns.example.com succeeded
2024/03/16 23:16:28 NEZHA>> Updating IPv6 record of domain ddns.example.com: 1/3
2024/03/16 23:16:29 NEZHA>> Update IPv6 record of domain ddns.example.com succeeded
```

A failed attempt logs `Failed to update IPv4 record of domain ...` or `Failed to update IPv6 record of domain ...` with the cause. For webhooks, a non-2xx status code from the provider is logged as the cause `unexpected HTTP status code 401` (with the actual status code). When an update request was actually sent, "succeeded" means the provider returned a 2xx status code; Dashboard does not check the response body, and some providers return 2xx even when the update fails, with the error in the response body, so check the result on the provider's side. When an address family is empty, the webhook sends no request: the log first shows `DNS provider does not support RecordDeleter, safely skipping deletion for A` (`AAAA` for IPv6) and then still shows `succeeded` for that record. In this case no request was sent and the record at the provider is left unchanged.
