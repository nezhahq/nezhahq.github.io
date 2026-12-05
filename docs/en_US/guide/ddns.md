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

- **Webhook URL**: The URL for the HTTP request, supporting placeholder substitution.
- **Webhook Request Method**: Choose from `GET`, `POST`, `PATCH`, `DELETE`, or `PUT`.
- **Webhook Request Type**: The request body format, either `JSON` or `Form`.
- **Webhook Request Headers**: Input headers in JSON format (nested headers are not supported).
- **Webhook Request Body**: Not used for `GET` and `DELETE`. For nested formats, use `JSON`.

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

Each webhook request updates a single record. For every domain in the configuration, Dashboard handles the A record first and then the AAAA record, and each record is retried independently: `#ip#` is the IPv4 address in requests for the A record and the IPv6 address in requests for the AAAA record. If a request cannot be sent or gets no response, the request for that record is sent again (at most **Max Retry Attempts** attempts in total), so the same record may receive more than one request. No request is sent for an address family whose address is empty (see [Missing IP Addresses](#missing-ip-addresses)).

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
    "Authorization": "Basic pass"
  }
  ```
  Here, `pass` is the Base64-encoded value of your `username:password`. For example, `user:pass` becomes `dXNlcjpwYXNzCg==`.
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

The DDNS logs can be accessed on the Dashboard logs page. If configured correctly, logs will display update statuses. For example:

```shell
dashboard_1  | 2024/03/16 23:16:25 NEZHA>> Attempting to update domain (ddns.example.com) DDNS (1/3)
dashboard_1  | 2024/03/16 23:16:28 NEZHA>> Successfully updated domain (ddns.example.com) DDNS
```
