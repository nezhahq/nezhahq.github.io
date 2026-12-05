---
description: 配置哪吒监控 V2 DDNS，在 Agent IP 变化时更新 DNS 记录，覆盖提供商凭据、域名、IP 选择、触发逻辑和敏感字段编辑。
outline: deep
---

# DDNS

DDNS 功能适用于使用动态 IP 的服务器。当 Agent 上报一个新 IP 时，Dashboard 会根据配置自动更新 DNS 记录。

## 为什么使用哪吒监控的 DDNS 功能？

- **集中管理**：方便在 Dashboard 中集中管理 DDNS 设置，无需在每台服务器上部署单独的 DDNS 服务。
- **更高安全性**：机密信息仅存储在面板服务器中，降低泄露风险。

## 配置说明

可以直接在 Dashboard 的管理页面中添加 DDNS 配置。

1. **进入动态域名解析配置页面**  
   点击菜单栏中的“动态域名解析”，进入配置页面。  
2. **新建配置**  
   点击“新配置”按钮，在弹出窗口中填写相关信息：
   - **名称**：配置的名称，便于管理。
   - **DDNS 供应商**：选择提供服务的供应商类型。
   - **域名（逗号分隔）**：填写需要更新的域名，多个域名用逗号分隔。支持 IDN（国际化域名）。
   - **最大重试次数**：DDNS 更新的最大尝试次数，默认为 3，可设置范围为 1-10 的整数。
   - **DDNS 凭据 1** 和 **DDNS 凭据 2**：凭据选填，具体需求参见[供应商列表](#供应商列表)。
3. **Webhook 特殊说明**  
   如果使用 `webhook` 供应商，请根据[Webhook 配置说明](#webhook-配置说明)填写相关选项。
4. **启用选项**  
   至少勾选 **启用 DDNS IPv4** 或 **启用 DDNS IPv6**，否则不会进行更新。
5. **关联服务器**  
   添加配置后，需要修改服务器设置以启用 DDNS 功能：  
   - **启用 DDNS**：在 `服务器` 页面中为目标服务器启用 DDNS。  
   - **DDNS 配置**：选择适用的 DDNS 配置 ID，支持通过名称搜索。

## IP 地址缺失时的行为

IPv4 和 IPv6 分别处理、分别重试。对已启用的地址类型，如果 Agent 上报地址为空，Dashboard 会尝试删除该域名对应的 A 或 AAAA 记录，而不是写入空地址或始终保留旧记录。

删除依赖 DNS 供应商实现 `RecordDeleter`；不支持时会跳过并记录日志，不代表记录已删除。Webhook 供应商当前不实现此删除接口。升级前请确认所启用的地址类型与节点实际网络一致，避免因地址暂时缺失而删除仍需保留的记录。

## Webhook 配置说明

Webhook 支持自定义 HTTP 请求，适用于第三方供应商或其他定制化需求。

### 选项说明

- **Webhook URL**：目标请求的 URL。占位符只在查询参数的值中替换，替换后的值会经过 URL 编码；路径和域名中的占位符不会被替换。
- **Webhook 请求方式**：支持 `GET`、`POST`、`PATCH`、`DELETE` 和 `PUT`。
- **Webhook 请求类型**：请求体格式，可选择 `JSON` 或 `Form`，分别以 `application/json` 和 `application/x-www-form-urlencoded` 发送（`GET` 请求不设置 `Content-Type`）。
- **Webhook 请求头**：以 JSON 对象填写，键和值都是字符串，不支持嵌套；值中可以使用占位符。例如 `{"Authorization": "Bearer #access_secret#"}`。
- **Webhook 请求体**：`GET` 和 `DELETE` 不发送请求体。
  - `JSON` 类型：模板原样作为请求体发送，占位符替换为经过 JSON 转义、**不带引号**的字符串，请在模板中自行加上引号，例如 `{"ip": "#ip#"}`。需要嵌套结构时使用此类型。
  - `Form` 类型：同样以 JSON 对象填写键值对（不支持嵌套），Dashboard 替换值中的占位符后编码为表单发送。例如 `{"hostname": "#domain#", "myip": "#ip#"}` 会发送 `hostname=www.example.com&myip=203.0.113.10`。

Webhook 目标限制：URL 仅支持 `http` 和 `https`。出于安全考虑，Dashboard 会拒绝指向本机地址、私有网段、链路本地地址、保留地址等非公网目标的请求，不会自动跟随重定向，HTTPS 请求始终校验证书。Dashboard 以 HTTP 状态码判断本次更新是否成功：返回 2xx 视为成功；返回其他状态码（包括因不跟随重定向而收到的 3xx）、请求未能发出或没有收到响应，都记为失败并重试（总尝试次数不超过“最大重试次数”）。Dashboard 不检查响应内容。

读取 DDNS 配置时，API 和管理前端会隐藏凭据 2（`access_secret`）以及 Webhook URL、请求头和请求体。编辑时将这些敏感字段留空会保留原值；如果需要清空已保存的值，请删除并重新创建该 DDNS 配置。

### 占位符说明

| 占位符      | 含义                   |
| ----------- | ---------------------- |
| `#ip#`      | 本次更新的记录地址：A 记录为 IPv4 地址，AAAA 记录为 IPv6 地址 |
| `#domain#`  | 域名（每次单独请求）    |
| `#type#`    | IP 类型：A 记录为 `ipv4`，AAAA 记录为 `ipv6` |
| `#record#`  | 记录类型：`A` 或 `AAAA` |
| `#access_id#` | DDNS 凭据 1           |
| `#access_secret#` | DDNS 凭据 2       |

### 分别更新 IPv4 和 IPv6

Webhook 每次请求只更新一条记录。对配置中的每个域名，Dashboard 先处理 A 记录，再处理 AAAA 记录，两类记录各自独立重试：A 记录的请求中 `#ip#` 是 IPv4 地址，AAAA 记录的请求中 `#ip#` 是 IPv6 地址。请求未能发出、没有收到响应或返回非 2xx 状态码时，会重新发送该类记录的请求（总尝试次数不超过“最大重试次数”），因此同一类记录可能收到多次请求。某一类地址为空时不发送该类请求（见[IP 地址缺失时的行为](#ip-地址缺失时的行为)）。

因此在模板中用 `#record#` 或 `#type#` 告诉服务商本次更新的是哪一类记录，即可用同一个配置分别更新 IPv4 和 IPv6。以下示例中的接口地址和参数名均为虚构，请按服务商文档替换：

- **URL 查询参数**：

  ```
  https://ddns.example.com/update?hostname=#domain#&type=#record#&ip=#ip#
  ```

  服务器同时有 IPv4 地址 `203.0.113.10` 和 IPv6 地址 `2001:db8::10`，且两类请求都一次成功、无需重试时，域名 `www.example.com` 会依次收到两次请求：第一次 `type` 为 `A`、`ip` 为 `203.0.113.10`；第二次 `type` 为 `AAAA`、`ip` 为 `2001:db8::10`（查询参数中的值会经过 URL 编码，`:` 编码为 `%3A`）。

- **JSON 请求体**（请求类型选择 `JSON`）：

  ```json
  {
    "hostname": "#domain#",
    "record_type": "#record#",
    "ip_version": "#type#",
    "content": "#ip#"
  }
  ```

  AAAA 记录的那次请求，请求体为：

  ```json
  {
    "hostname": "www.example.com",
    "record_type": "AAAA",
    "ip_version": "ipv6",
    "content": "2001:db8::10"
  }
  ```

每次请求只包含本次记录的地址；如果服务商接口要求在一次请求中同时提交 IPv4 和 IPv6 地址，现有占位符无法满足。

### 花生壳 Webhook 示例
<details>
  <summary>点击展开/收起</summary>

- **URL**：`http://ddns.oray.com/ph/update?hostname=#domain#&myip=#ip#`
- **请求方式**: `GET`
- **请求头**:  
  ```json
  {
    "Authorization": "Basic dXNlcjpwYXNz"
  }
  ```
  其中 `dXNlcjpwYXNz` 是 `用户名:密码` 经 Base64 编码后的值，示例为 `user:pass` 的编码结果，请替换为你自己的用户名和密码的编码（例如 `printf '%s' 'user:pass' | base64`，注意不要带上换行符）。
- **注意**：花生壳仅支持 A 记录，因此只需启用 IPv4。

</details>

## 供应商列表

| 供应商         | 凭据1（ID） | 凭据2（Secret） |
| -------------- | ----------- | --------------- |
| `dummy`        | ❌️          | ❌️              |
| `webhook`      | 可选        | 可选            |
| `cloudflare`   | ❌️          | ✅               |
| `tencentcloud` | ✅          | ✅               |
| `he`           | ❌️          | ✅              |


### `cloudflare` Token 权限

Token 需要为目标域名分配以下权限:
   `区域.区域:读取`, `区域.DNS:编辑`

### `he` Secret 获取

`he` 供应商使用每个记录独有的 DDNS 密钥作为 Secret，因此必须先创建对应 A/AAAA 记录，勾选 `Enable entry for dynamic dns`，之后再在对应的 DDNS 栏中设置新的 DDNS 密钥。

## 查看日志

DDNS 更新记录输出在 Dashboard 的运行日志中（例如 Docker 部署可通过 `docker logs` 查看），每次尝试和结果各占一行，IPv4 和 IPv6 分别记录。例如：

```shell
2024/03/16 23:16:25 NEZHA>> Updating IPv4 record of domain ddns.example.com: 1/3
2024/03/16 23:16:28 NEZHA>> Update IPv4 record of domain ddns.example.com succeeded
2024/03/16 23:16:28 NEZHA>> Updating IPv6 record of domain ddns.example.com: 1/3
2024/03/16 23:16:29 NEZHA>> Update IPv6 record of domain ddns.example.com succeeded
```

更新失败时会输出 `Failed to update IPv4 record of domain ...` 或 `Failed to update IPv6 record of domain ...` 及原因。使用 Webhook 时，服务商返回非 2xx 状态码的原因写作 `unexpected HTTP status code 401`（数字为实际状态码）。对实际发送了更新请求的记录，“succeeded” 表示服务商返回了 2xx 状态码；Dashboard 不检查响应内容，部分服务商在更新失败时也返回 2xx 并把错误写在响应内容中，请以服务商侧的结果为准。某一类地址为空时，Webhook 不发送请求，日志会先输出 `DNS provider does not support RecordDeleter, safely skipping deletion for A`（IPv6 为 `AAAA`），随后同样输出该类记录的 `succeeded`；这种情况下没有发出任何请求，服务商侧的记录保持原样。
