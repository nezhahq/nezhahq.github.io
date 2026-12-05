---
description: 哪吒监控 V2 Dashboard REST API 指南，覆盖 /api/v1、JWT、API Token、scope、服务器与服务查询、实时 WebSocket、文件传输、MCP 和调用示例。
outline: deep
---

# API 接口

哪吒监控 V2 Dashboard 当前主要使用 `/api/v1` 路径；这里的 `v1` 是 API 路由版本，并不表示产品仍是 V1。接口返回 JSON，适合自定义前端、机器人、自动化脚本和内部运维工具使用。

如果需要完整、随源码同步的接口列表，建议优先使用 Dashboard 内置 Swagger 文档；本页保留常用接口和调用规则，方便快速上手。

---

## 获取完整 API 文档

Dashboard 在调试模式下会挂载 Swagger UI：

1. 编辑 Dashboard 配置文件，开启调试模式：

   ```yaml
   debug: true
   ```

2. 重启 Dashboard。

3. 查看 Dashboard 日志中的提示，默认地址类似：

   ```text
   http://localhost:8008/swagger/index.html
   ```

如果你是从源码开发，也可以在仓库根目录生成 Swagger 文件：

```shell
./script/bootstrap.sh
```

生成结果位于 `cmd/dashboard/docs`。

::: warning
`debug: true` 会额外暴露调试信息和 Swagger UI，不建议在公网生产环境长期开启。需要线上排查时，建议临时开启，完成后关闭并重启 Dashboard。
:::

---

## 认证方式

### 登录获取 Token

请求：

```http
POST /api/v1/login
Content-Type: application/json
```

请求体：

```json
{
  "username": "admin",
  "password": "your-password"
}
```

成功后返回：

```json
{
  "success": true,
  "data": {
    "token": "JWT_TOKEN",
    "expire": "2026-05-18T12:00:00+02:00"
  }
}
```

后续需要登录的接口，在请求头中携带：

```http
Authorization: Bearer JWT_TOKEN
```

### Personal Access Token (PAT)

JWT 主要用于浏览器和管理前端的登录态；自动化脚本、CI、LLM 工具和 MCP 客户端建议使用 Personal Access Token（PAT）。PAT 请求头格式为：

```http
Authorization: Bearer nzp_<secret>
```

可以在管理前端的 **系统设置 → API Tokens** 中创建和吊销 PAT。创建 PAT 时需要填写：

- `name`：Token 名称，最长 128 个字符。
- `scopes`：权限列表，至少 1 项，最多 32 项。
- `server_ids`：可选的服务器 ID 白名单，最多 1000 项；留空表示不在用户原有服务器权限之外再加限制。
- `expires_in_days`：可选的过期天数，留空或 `0` 表示永不过期，最大值为 `3650`。

创建成功后，明文 Token 只会在响应中返回一次，请立即复制并妥善保存。之后列表接口只会返回脱敏后的 Token 元信息，例如权限、服务器白名单、过期时间、最后使用时间和最后使用 IP。

::: warning
`/api/v1/api-tokens` 这组 Token 管理接口只能使用登录 JWT 调用，不能用 PAT 自己创建、更改或删除 PAT。
:::

### PAT 权限范围

PAT 使用 `nezha:{resource}:{verb}` 命名权限范围。JWT 登录请求不走 PAT scope 校验；PAT 请求必须携带对应接口所需的 scope。

资源名包括：

- `server`
- `service`
- `alertrule`
- `cron`
- `ddns`
- `nat`
- `notification`
- `notification-group`
- `transfer`
- `admin`

动作名包括：

- `read`
- `write`
- `delete`
- `exec`

常见示例：

- `nezha:inventory:read`：列出服务器与服务器分组（`server.list`、`GET /api/v1/server`、`GET /api/v1/server-group`）。
- `nezha:inventory:delete`：删除服务器与服务器分组（`batch-delete/server`、`batch-delete/server-group`）。
- `nezha:server:read`：查看单台服务器、读取其指标与文件，以及服务器相关服务监控。
- `nezha:server:exec`：创建在线终端或调用 MCP 的远程执行工具。
- `nezha:cron:exec`：手动触发计划任务。
- `nezha:transfer:write`：取消或重试服务器转移任务。
- `nezha:admin:*`：用户、WAF、在线用户、系统设置和维护等管理员资源。

通配 scope：

- `nezha:<resource>:*`：允许某个资源下的所有动作，例如 `nezha:server:*`。
- `nezha:admin:*`：允许管理员资源，只有管理员可以签发。
- `nezha:*`：完整权限，只有管理员可以签发。

### PAT 禁用接口

以下接口属于个人账户自我管理流程，会显式拒绝 PAT，必须使用登录 JWT 调用：

- `POST /api/v1/refresh-token`
- `GET /api/v1/profile`
- `POST /api/v1/profile`
- `POST /api/v1/oauth2/{provider}/unbind`
- `GET /api/v1/api-tokens`
- `POST /api/v1/api-tokens`
- `DELETE /api/v1/api-tokens/{id}`

备份接口（`/api/v1/backup` 及其下的接口、`POST /api/v1/batch-delete/backup`）同样拒绝 PAT，即使 PAT 带有 `nezha:*` 或 `nezha:admin:*`，并且只允许管理员调用。

### 游客可访问接口

部分只读接口支持游客访问，但会受到站点配置和服务器隐藏设置限制：

- 开启 `force_auth` 后，游客不能访问服务器和服务监控数据。
- 如果服务器启用了“对游客隐藏”，游客不能访问该服务器的数据。
- 服务历史和服务器指标接口中，游客只能查询 `1d` 周期数据。

### API Token (PAT)

API Token 是同一套 `/api/v1` REST API 的另一种认证方式，也可以称为 PAT（Personal Access Token）。它和登录接口返回的 JWT 共用 `Authorization: Bearer ...` 请求头，也共用下方的接口返回格式和路由；区别是 JWT 面向浏览器登录会话，API Token 面向脚本、自动化工具和 MCP 客户端。

明文 Token 统一以 `nzp_` 开头。Dashboard 只保存哈希，明文只会在创建成功后显示一次；关闭弹窗后无法再次查看，需要重新创建。

登录管理前端，进入 **设置 > API Tokens**，点击 **Create API Token** 创建。创建时需要填写：

| 字段 | 说明 |
| --- | --- |
| 名称 | 便于识别用途，例如 `homepage-readonly`、`mcp-maintenance`。最长 128 个字符。 |
| Scopes | Token 可以调用哪些资源和动作。至少选择一个。 |
| Server IDs | 可选的服务器 ID 白名单，使用英文逗号分隔，例如 `1,2,3`。留空表示不额外限制服务器，但仍受用户自身权限限制。 |
| Expires in days | 可选过期天数。默认前端填入 `90`；留空或填 `0` 表示永不过期。最大 3650 天。 |

普通用户可以创建、查看和吊销自己的 Token。管理员同样通过该页面管理自己的 Token，并且只有管理员可以签发 `nezha:admin:*` 或 `nezha:*` 这类管理员 scope。

REST API 调用方式与 JWT 相同：

```http
Authorization: Bearer nzp_xxxxxxxxxxxxxxxxxxxx
```

API Token 使用 `nezha:{resource}:{verb}` scope 控制权限，且只会收窄当前用户原本拥有的权限；即使 Token 带有某个 scope，仍然不能越过用户本身的服务器、管理员或资源归属限制。创建 Token 时还可以填写服务器 ID 白名单，空白表示不额外限制服务器。

常见错误：

| 状态码 | 含义 |
| --- | --- |
| `401 Unauthorized` | Token 无效、已过期、所属用户不存在，或 `Authorization` 头格式错误。 |
| `403 Forbidden` | Token 有效，但缺少当前接口需要的 scope，服务器不在白名单内，用户没有该服务器权限，或接口明确禁止 API Token 调用。 |

常用 scope：

| Scope | 说明 |
| --- | --- |
| `nezha:inventory:read` | 读取服务器清单、服务器分组和实时服务器状态流 |
| `nezha:inventory:delete` | 删除服务器和服务器分组 |
| `nezha:server:read` | 读取已知服务器详情、指标、服务状态和文件列表/文件内容 |
| `nezha:server:write` | 修改服务器、下发配置、强制更新、迁移服务器和写入文件 |
| `nezha:server:delete` | 删除服务器上的文件 |
| `nezha:server:exec` | 打开在线终端、执行命令 |
| `nezha:service:read/write/delete` | 读取、创建/修改、删除服务监控 |
| `nezha:alertrule:read/write/delete` | 读取、创建/修改、删除警报规则 |
| `nezha:cron:read/write/delete/exec` | 读取、创建/修改、删除、手动触发计划任务 |
| `nezha:ddns:read/write/delete` | 读取、创建/修改、删除 DDNS 配置 |
| `nezha:nat:read/write/delete` | 读取、创建/修改、删除 NAT 规则 |
| `nezha:notification:read/write/delete` | 读取、创建/修改、删除通知方式 |
| `nezha:notification-group:read/write/delete` | 读取、创建/修改、删除通知组 |
| `nezha:transfer:read/write/delete` | 读取、取消/重试、删除服务器迁移记录 |
| `nezha:<resource>:*` | 某个资源的全部动作，例如 `nezha:server:*` |
| `nezha:admin:*` | 用户、WAF、设置、在线用户等管理员接口，仅管理员可用 |
| `nezha:*` | 全部权限，仅管理员可用 |

`inventory` 与 `server` 是两个不同的资源域：前者管“能看到和删除哪些机器清单”，后者管“对已知服务器执行运行态操作”。因此只给 `nezha:server:exec` 的 Token 可以执行指定服务器命令，但不能枚举服务器列表；需要列表时还要授予 `nezha:inventory:read`。

REST 路由常见 scope 对照：

| 路由 | API Token 所需 scope |
| --- | --- |
| `GET /api/v1/server`、`GET /api/v1/ws/server`、`GET /api/v1/server-group` | `nezha:inventory:read` |
| `POST /api/v1/batch-delete/server`、`POST /api/v1/batch-delete/server-group` | `nezha:inventory:delete` |
| `PATCH /api/v1/server/{id}`、`GET /api/v1/server/config/{id}`、`POST /api/v1/server/config`、`POST /api/v1/batch-move/server`、`POST /api/v1/force-update/server` | `nezha:server:write` |
| `POST /api/v1/file`、`GET /api/v1/ws/file/{id}` | 同时需要 `nezha:server:read`、`nezha:server:write`、`nezha:server:delete` |
| `GET /api/v1/transfer`、`GET /api/v1/ws/transfer` | `nezha:transfer:read` |
| `POST /api/v1/transfer/{id}/cancel`、`POST /api/v1/transfer/{id}/retry` | `nezha:transfer:write` |
| `GET/POST/PATCH/DELETE` 各资源管理接口 | 对应资源的 `read`、`write`、`delete` scope |
| `/api/v1/user`、`/api/v1/waf`、`/api/v1/online-user`、`PATCH /api/v1/setting`、`POST /api/v1/maintenance`、`GET /api/v1/database/usage`、`POST /api/v1/database/history-cleanup`、`POST /api/v1/database/compact`、`PUT /api/v1/database/history-retention` | `nezha:admin:*` 或 `nezha:*`，且调用用户必须是管理员 |

常见授权组合：

| 场景 | 建议 scope |
| --- | --- |
| 外部看板只读展示服务器清单 | `nezha:inventory:read` |
| 外部看板读取服务器详情和指标 | `nezha:inventory:read`、`nezha:server:read` |
| MCP 客户端查询服务器和读取小文件 | `nezha:inventory:read`、`nezha:server:read` |
| MCP 客户端执行维护命令 | `nezha:inventory:read`、`nezha:server:read`、`nezha:server:exec`，并设置服务器 ID 白名单 |
| MCP 客户端写入或上传文件 | `nezha:server:read`、`nezha:server:write`，并设置服务器 ID 白名单 |
| CI/CD 只触发指定计划任务 | `nezha:cron:read`、`nezha:cron:exec` |
| 运维脚本管理服务监控 | `nezha:service:read`、`nezha:service:write`，需要删除时再加 `nezha:service:delete` |
| 管理员自动化维护设置 | `nezha:admin:*`，仅管理员 Token 可用 |

如果 Token 用于单台或少量服务器，建议始终填写 `Server IDs` 白名单。这样即使 scope 较宽，也只能作用于指定服务器。

旧版 `mcp:*` scope 不再作为运行时权限使用。创建 Token 时，`mcp:server:read`、`mcp:server:exec`、`mcp:fs:read` 会被兼容重写为对应的 `nezha:*` scope；`mcp:fs:write`、`mcp:fs:delete`、`mcp:*` 会被拒绝。启动迁移会清理数据库中残留的危险旧 scope，清理后没有任何 scope 的 Token 会被删除。

::: warning
API Token 不能调用账号自管理接口，例如 `/api/v1/profile`、`/api/v1/refresh-token`、`/api/v1/oauth2/{provider}/unbind` 和 `/api/v1/api-tokens`。这些接口只能使用网页登录产生的 JWT。
:::

在 **设置 > API Tokens** 列表中点击 **Revoke** 可以吊销 Token。吊销后，新请求会立即失败；使用该 Token 的长连接会被取消，包括服务器实时状态流、迁移流、在线终端、文件管理连接，以及正在执行的 MCP `tools/call`、文件上传/下载传输和临时传输 URL。

---

## MCP 接入

Dashboard 提供独立的 MCP 入口：

```http
POST /mcp
Authorization: Bearer nzp_<secret>
```

MCP 不在 `/api/v1` 下，并且只接受 PAT，不接受 JWT。启用前需要在 Dashboard 配置或管理前端中打开 [`enable_mcp`](/configuration/dashboard.html#enable-mcp)。关闭后，Dashboard 会拒绝新的 MCP 调用，并中断相关的 MCP 传输任务。

为兼容 Streamable HTTP 客户端，`GET /mcp` 和 `DELETE /mcp` 会明确返回 method-not-allowed；实际调用应使用 `POST /mcp`。文件传输类工具会使用 `GET /mcp/download/:token` 和 `POST /mcp/upload/:token` 作为临时传输地址。

MCP 入口带有 Origin 防护，用于降低浏览器跨站调用和 DNS rebinding 风险。仍然建议只给 MCP 客户端签发最小权限 PAT，并在不使用 MCP 时关闭 `enable_mcp`。

### MCP 工具权限

| 工具 | 所需 scope |
| --- | --- |
| `meta.whoami` | 任意有效 PAT |
| `server.list` | `nezha:inventory:read` |
| `server.get` | `nezha:server:read` |
| `server.exec` | `nezha:server:exec` |
| `fs.list` / `fs.read` / `fs.download_url` | `nezha:server:read` |
| `fs.write` / `fs.upload_url` | `nezha:server:write` |
| `fs.delete` | `nezha:server:delete` |

## 返回格式

普通接口返回：

```json
{
  "success": true,
  "data": {}
}
```

失败时通常返回：

```json
{
  "success": false,
  "error": "error message"
}
```

带分页的列表接口返回：

```json
{
  "success": true,
  "data": {
    "value": [],
    "pagination": {
      "offset": 0,
      "limit": 10,
      "total": 100
    }
  }
}
```

---

## 常用接口

### 获取系统设置

请求：

```http
GET /api/v1/setting
```

说明：

- 可用于读取站点名称、语言、前端模板、OAuth2 提供方、TSDB 是否启用等基础信息。
- 未登录访问时只返回允许游客读取的配置。

### 获取服务器列表

请求：

```http
GET /api/v1/server
Authorization: Bearer JWT_TOKEN
```

说明：

- 返回当前用户有权限管理的服务器列表。
- 管理员可见所有服务器，普通用户只能看到自己名下的服务器。
- 如需实时状态流，请使用 `GET /api/v1/ws/server` WebSocket 接口。

### 获取服务器在线历史

请求：

```http
GET /api/v1/server/{id}/online-history?days=1
```

- 不依赖 TSDB，查询 Dashboard 数据库中的在线会话。
- `days` 必须为不小于 1 的整数；省略时使用后台的 `online_stats_days`，超过该配置时会被截断到配置值。响应中的 `days` 是实际查询天数，`max_days` 是后台上限（默认 7，范围 7–3650）。
- 游客仅可查询 1 天，仍受 `force_auth` 和服务器“对游客隐藏”的限制。**游客应显式传入 `days=1`**：省略参数会使用后台范围，因超过 1 天而返回权限错误，不会自动降为 1 天。
- 登录用户按服务器可见权限访问：管理员或所有者可查看对应服务器，其他成员只能查看未对游客隐藏的服务器。PAT 还需要 `nezha:server:read`，并受服务器 ID 白名单限制；管理员签发的受限 PAT 也不能越过白名单。
- 数据从功能启用后积累，不回填升级前历史。窗口按面板 `location` 时区回溯指定天数至当前时刻，而不是从首日零点起算。

成功响应的 `data` 主要字段：

| 字段 | 含义 |
| --- | --- |
| `server_id`、`server_name` | 服务器标识与名称 |
| `days`、`max_days` | 实际查询天数与后台最大范围 |
| `timezone`、`tz_offset` | 面板时区名称、窗口末端的 UTC 偏移秒数；跨夏令时按时区名称解释日期 |
| `window_start`、`window_end` | 查询窗口起止时间，以 UTC 序列化 |
| `total_online_seconds` | 每日在线秒数之和；每日先累加原始时长再向下取整 |
| `online_rate` | 在线秒数占整个查询窗口秒数的百分比（0–100） |
| `currently_online` | 最近 30 秒内是否收到状态上报 |
| `last_active` | 最后活跃时间（UTC）；从未上报时可能省略 |
| `periods` | 裁剪到窗口内的在线时段，含 UTC `start`、`end` 和 `ongoing`；进行中时段以窗口末端作为 `end` |
| `daily` | 按面板时区日期升序排列的 `{date, online_seconds}`，包含在线为 0 的日期 |

### 获取服务器实时状态流

请求：

```http
GET /api/v1/ws/server
Authorization: Bearer JWT_TOKEN
```

说明：

- 返回 WebSocket 数据流，用于实时刷新服务器在线状态和资源占用。
- 如果站点未开启 `force_auth`，游客也可以连接，但隐藏服务器不会出现在游客数据中。

### 获取服务监控概览

请求：

```http
GET /api/v1/service
```

说明：

- 返回服务监控当前状态和周期流量统计。
- 登录用户可以看到自己有权限查看的数据；游客访问会受到 `force_auth` 和隐藏配置限制。

### 获取服务监控历史

请求：

```http
GET /api/v1/service/{id}/history?period=1d
```

参数：

- `id`：服务监控 ID。
- `period`：查询周期，可选 `1d`、`7d`、`30d`，默认 `1d`。

`1d` 周期使用 30 秒粒度，适合展示最近 24 小时的细粒度曲线；`7d` 和 `30d` 周期会使用更粗的聚合粒度，以减少查询和传输开销。

返回示例：

```json
{
  "success": true,
  "data": {
    "service_id": 1,
    "service_name": "HTTPS",
    "servers": [
      {
        "server_id": 1,
        "server_name": "Server 1",
        "stats": {
          "avg_delay": 68.2,
          "up_percent": 99.9,
          "total_up": 1440,
          "total_down": 1,
          "data_points": [
            {
              "ts": 1760000000000,
              "delay": 68.2,
              "status": 1
            }
          ]
        }
      }
    ]
  }
}
```

::: tip
如果 Dashboard 未启用 TSDB，服务监控历史会从数据库读取；启用 TSDB 后会从 TSDB 查询。
:::

### 获取服务器指标历史

请求：

```http
GET /api/v1/server/{id}/metrics?metric=cpu&period=1d
```

参数：

- `id`：服务器 ID。
- `metric`：指标名称，必填。
- `period`：查询周期，可选 `1d`、`7d`、`30d`，默认 `1d`。

`1d` 周期使用 30 秒粒度，适合展示最近 24 小时的细粒度曲线；`7d` 和 `30d` 周期会使用更粗的聚合粒度，以减少查询和传输开销。

支持的 `metric`：

- `cpu`
- `memory`
- `swap`
- `disk`
- `net_in_speed`
- `net_out_speed`
- `net_in_transfer`
- `net_out_transfer`
- `load1`
- `load5`
- `load15`
- `tcp_conn`
- `udp_conn`
- `process_count`
- `temperature`
- `uptime`
- `gpu`

返回示例：

```json
{
  "success": true,
  "data": {
    "server_id": 1,
    "server_name": "Server 1",
    "metric": "cpu",
    "data_points": [
      {
        "ts": 1760000000000,
        "value": 12.34
      }
    ]
  }
}
```

::: warning
该接口依赖 TSDB。未启用 TSDB 时，接口仍会返回成功，但 `data_points` 为空。TSDB 配置详见 [管理面板配置](/configuration/dashboard.html#tsdb)。
:::

### 获取服务下的服务器

请求：

```http
GET /api/v1/service/{id}/server
```

说明：

- 返回某个服务监控关联的服务器列表。
- 常用于自定义前端展示某个监控项的节点维度状态。

### 获取服务器下的服务监控

请求：

```http
GET /api/v1/server/{id}/service
```

说明：

- 返回某台服务器关联的服务监控列表。
- 常用于服务器详情页展示该服务器参与的 HTTP、TCP、Ping 等监控项。

---

## 管理类接口

管理类接口均需要登录。使用 JWT 时按用户角色和资源归属判断权限；使用 PAT 时，还会额外校验所需 scope。常见路径和 PAT scope 如下，字段和请求体请以 Swagger 文档为准。

| 功能 | 常见路径 | PAT scope |
| --- | --- | --- |
| 用户和个人资料 | `/api/v1/profile`、`/api/v1/user`、`/api/v1/batch-delete/user` | 个人资料接口禁止 PAT；用户管理需要 `nezha:admin:*` |
| 服务器台账 | `GET /api/v1/server`、`/api/v1/batch-delete/server`、`GET /api/v1/server-group`、`/api/v1/batch-delete/server-group` | `nezha:inventory:read` / `delete` |
| 服务器 | `/api/v1/server/config`、`/api/v1/batch-move/server`、`/api/v1/force-update/server`、`PATCH /api/v1/server/{id}` | `nezha:server:read` / `write` |
| 服务器分组 | `POST /api/v1/server-group`、`PATCH /api/v1/server-group/{id}` | `nezha:server:write` |
| 服务器转移 | `/api/v1/transfer`、`/api/v1/transfer/{id}/cancel`、`/api/v1/transfer/{id}/retry`、`/api/v1/ws/transfer` | `nezha:transfer:read` / `write` |
| 通知方式 | `/api/v1/notification`、`/api/v1/batch-delete/notification` | `nezha:notification:read` / `write` / `delete` |
| 通知组 | `/api/v1/notification-group`、`/api/v1/batch-delete/notification-group` | `nezha:notification-group:read` / `write` / `delete` |
| 警报规则 | `/api/v1/alert-rule`、`/api/v1/batch-delete/alert-rule` | `nezha:alertrule:read` / `write` / `delete` |
| 服务监控 | `/api/v1/service/list`、`/api/v1/service`、`/api/v1/batch-delete/service` | `nezha:service:read` / `write` / `delete` |
| 定时任务 | `/api/v1/cron`、`/api/v1/cron/{id}/manual`、`/api/v1/batch-delete/cron` | `nezha:cron:read` / `write` / `exec` / `delete` |
| DDNS | `/api/v1/ddns`、`/api/v1/ddns/providers`、`/api/v1/batch-delete/ddns` | `nezha:ddns:read` / `write` / `delete` |
| NAT | `/api/v1/nat`、`/api/v1/batch-delete/nat` | `nezha:nat:read` / `write` / `delete` |
| 在线终端 | `/api/v1/terminal`、`/api/v1/ws/terminal/{id}` | `nezha:server:exec` |
| 文件管理 | `/api/v1/file`、`/api/v1/ws/file/{id}` | 同时需要 `nezha:server:read`、`nezha:server:write`、`nezha:server:delete` |
| WAF 和在线用户 | `/api/v1/waf`、`/api/v1/batch-delete/waf`、`/api/v1/online-user`、`/api/v1/online-user/batch-block` | `nezha:admin:*` |
| 系统设置和维护 | `PATCH /api/v1/setting`、`POST /api/v1/maintenance` | `nezha:admin:*` |
| 数据库维护 | `GET /api/v1/database/usage`、`POST /api/v1/database/history-cleanup`、`POST /api/v1/database/compact`、`PUT /api/v1/database/history-retention` | `nezha:admin:*` |

### 数据库维护接口

`POST /api/v1/maintenance` 与每周日 04:00 的自动维护相同：按需把 SQLite 数据库空出的空间还给磁盘，并执行 TSDB 维护（如已启用）。它不再无条件压缩整个数据库：空出的空间不多时不做任何事；数据库是增量模式时分小批次回收；还不是增量模式、预计压缩超过 3 秒时跳过，只在日志中记录。规则详见[数据库设置](/guide/settings.html#定期维护与压缩建议)。接口路径和返回不变；另一项数据库清理、压缩或恢复正在进行时返回错误。

`GET /api/v1/database/usage` 返回的 `vacuum_recommended` 为 `true` 时，表示维护会跳过压缩，建议“重启面板时压缩”一次；该字段为 `false` 时不返回。

`POST /api/v1/database/compact` 只压缩数据库，不删除任何记录。`GET /api/v1/database/usage` 返回 `compact_available: true` 表示面板支持这个接口，较早的版本不返回该字段。请求体为 `{"vacuum_mode": "online"}`（现场压缩；数据库还不是增量模式时期间面板不响应）或 `{"vacuum_mode": "restart"}`（面板重启，并在开始服务前压缩，需要 `restart_available` 为 `true`）。返回的任务带有 `compact_only: true`，进度和结果通过 `GET /api/v1/database/usage` 的 `job` 查询：

- 压缩成功：`state` 为 `"succeeded"`，`vacuum_skipped` 为空，`freed_size` 为释放的字节数。只有这时数据库才会转为增量模式。
- 磁盘剩余空间不足：不执行压缩，数据库不变。任务同样以 `state: "succeeded"` 结束，但 `vacuum_skipped` 为 `"insufficient_disk"`。客户端要先检查 `vacuum_skipped`，不能只看 `state` 就当作已压缩。
- 压缩失败：`state` 为 `"failed"`，原因在 `error` 中。
- 选择 `restart` 时，任务先进入 `"restarting"`，面板重启后 `job` 为上面三种结果之一。

`GET /api/v1/database/usage` 还返回以下字段，客户端按字段判断，不要按文案：

- `disk_free_known`：为 `true` 时，`disk_free` 是测得的剩余空间，`0` 表示磁盘已满。为 `false` 时，剩余空间未知。
- `incremental_vacuum`：数据库已是增量模式时为 `true`，否则不返回。此时 `POST /api/v1/database/history-cleanup` 和 `POST /api/v1/database/compact` 的 `"online"` 改为分小批次原地回收，不锁库；带 `retention_days` 查询时，估算 `estimate` 中的 `vacuum_required_size` 和 `online_vacuum_seconds` 为 `0`，`recommended_vacuum_mode` 为 `"online"`，`recommendation_reason` 为 `"incremental"`。
- `vacuum_required_size` 只表示现场压缩所需的空间。`"restart"` 总是整库压缩，需要约 `db_size + estimate.size_after` 的剩余空间；`POST /api/v1/database/history-cleanup` 选择 `"restart"` 时，已知空间不足会在删除任何记录前返回错误，不删除记录也不重启。
- `auto_retention_days`：自动清理的保留天数，`0` 表示关闭。支持自动清理的面板总会返回该字段，较早的版本不返回。
- `job`：管理后台发起的最近一次清理或压缩（含重启时压缩的结果）。`job.trigger` 为 `"manual"`；空闲时或较早的版本不返回，按 `"manual"` 处理。
- `auto_job`：最近一次（或正在进行的）每日自动清理，结构与 `job` 相同，`trigger` 为 `"auto"`；面板启动后还没执行过时为 `{"state": "idle", …}`。两者分开记录，互不覆盖。较早的版本不返回该字段，自动清理的结果写在 `job` 中（`job.trigger` 为 `"auto"`）。
- `job.error` / `auto_job.error`：任务失败时只写失败的步骤（清理任务还写已删除的行数），例如 `deleted 12 rows, but VACUUM failed; see the dashboard log for details`；具体错误只写入面板日志。

`PUT /api/v1/database/history-retention` 修改[自动清理](/guide/settings.html#自动清理)的保留天数，即配置项 [`service_history_retention_days`](/configuration/dashboard.html#service-history-retention-days)。请求体为 `{"retention_days": N}`，`retention_days` 必填：`0` 关闭，`7`–`3650` 开启；超出范围或缺少字段时返回错误。服务监控历史不在 SQLite 中（如已启用 TSDB）时只能关闭：`0` 始终可以保存，开启会返回错误。成功时返回保存后的 `{"retention_days": N}`。保存成功后新设置立即生效，但不会立即删除，删除从下一次计划执行（默认每天 03:00）开始；自动清理正在运行时，关闭或修改天数会使它在当前这一批删除完成后停止。

与清理（含自动清理）、维护、恢复同一时间只能进行一项。以上接口的权限：调用用户必须是管理员；使用 API Token 调用时，Token 还需要 `nezha:admin:*`（或 `nezha:*`）作用域。

直接写管理类自动化脚本前，建议先在测试环境验证，避免批量修改服务器、通知、任务或用户配置。

`/api/v1/ws/transfer` 事件流每用户最多同时订阅 8 条，整个 Dashboard 进程最多 1024 条；达到上限时请关闭不用的转移页面或 WebSocket 客户端后重试。这是订阅数限制，不是可转移服务器数量。

自定义 WebSocket 客户端还需遵守输入消息上限：终端为 `512 * 1024 + 64` 字节，文件管理为 1 MiB。文件上传需按协议分块，1 MiB 并非整个文件的大小上限。

通知方式和 DDNS 的读取接口会对敏感字段脱敏：通知方式不会返回已保存的 `url`、`request_header`、`request_body`，DDNS 不会返回已保存的 `access_secret`、`webhook_url`、`webhook_headers`、`webhook_request_body`。更新这些对象时，省略相应字段或传入空值会保留数据库中的原值，不会将其清空。自动化脚本不应把读取到的空值当作真实配置再覆盖回去；如需清空这些敏感字段，请删除并重新创建对象。

---

## MCP 入口

Dashboard 内置一个面向自动化客户端和 LLM 工具调用的 MCP (Model Context Protocol) HTTP 入口：

完整的客户端配置、工具参数示例和文件传输说明，见 [MCP 使用指南](/guide/mcp.html)。

```http
POST /mcp
Authorization: Bearer nzp_xxxxxxxxxxxxxxxxxxxx
Content-Type: application/json
```

使用前需要在 Dashboard 配置或管理前端中启用 `enable_mcp`。该入口只接受 API Token，不接受 JWT；`GET /mcp` 和 `DELETE /mcp` 会返回 405。

当前实现支持 Streamable HTTP 的 POST 请求/响应，不提供 SSE 会话。JSON-RPC 请求体最大为 8 MiB，每个 Token 默认限制约为每秒 10 次、每分钟 120 次请求。常用 JSON-RPC 方法：

- `initialize`
- `tools/list`
- `tools/call`
- `notifications/initialized`
- `ping`

`tools/list` 会返回每个工具的 `inputSchema` 和 `outputSchema`。`tools/call` 成功时，结构化结果放在 `structuredContent`，并在 `content[0].text` 中提供同一结果的 JSON 文本；工具报错时只返回 `isError: true` 和文本错误信息，避免严格 MCP 客户端用成功输出 schema 校验错误对象。

已注册的 MCP 工具和所需 scope：

| 工具 | 所需 scope |
| --- | --- |
| `meta.whoami` | 任意有效 API Token |
| `server.list` | `nezha:inventory:read` |
| `server.get` | `nezha:server:read` |
| `server.exec` | `nezha:server:exec` |
| `fs.list`、`fs.read`、`fs.download_url` | `nezha:server:read` |
| `fs.write`、`fs.upload_url` | `nezha:server:write` |
| `fs.delete` | `nezha:server:delete` |

需要调用 Agent 的 MCP 工具依赖目标 Agent 支持对应能力。`server.exec` 是非交互一次性命令，不分配 PTY，默认超时 30 秒，`timeout_seconds` 硬上限 300 秒；需要管道、重定向等 shell 语法时，请显式使用 `cmd: "sh"` 和 `args: ["-c", "..."]`。

文件工具分为两类：

- `fs.read` / `fs.write` 适合小文件或分段读取写入。`fs.read` 默认最多返回约 1 MiB，可使用 `offset`、`length` 和 `encoding: "utf8" | "base64"`。
- `fs.download_url` / `fs.upload_url` 会签发一次性临时 URL，通过 `GET /mcp/download/{token}` 或 `POST /mcp/upload/{token}` 走 Dashboard 到 Agent 的 IOStream 传输，单文件硬上限 100 MiB，`ttl_seconds` 范围为 30 到 600 秒。上传时必须发送 `Content-Length`，可在 URL 查询参数追加 `sha256=<64位十六进制>` 做端到端校验；`fs.upload_url` 还支持 `mode`、`create_dirs`、`if_match_sha256`。
- 同一目标服务器最多同时承载 40 条活跃 IOStream。MCP 文件传输会与在线终端、文件管理和内网穿透共同计入该上限；达到上限时应结束不用的流后重试。

MCP 调用同时受 API Token 的服务器 ID 白名单和用户原本权限限制。临时上传/下载 URL 在使用时还会重新校验 Token、scope、服务器白名单和服务器归属；Token 被撤销或关闭 `enable_mcp` 时，Dashboard 会撤销 MCP 传输流、清理临时 URL 并取消正在执行的 MCP RPC。

---

## 使用案例

### 获取服务器列表

```python
import requests

base_url = "https://nezha.example.com"
token = "JWT_TOKEN_OR_NZP_API_TOKEN"

response = requests.get(
    f"{base_url}/api/v1/server",
    headers={"Authorization": f"Bearer {token}"},
    timeout=10,
)
response.raise_for_status()

payload = response.json()
if not payload.get("success"):
    raise RuntimeError(payload.get("error", "unknown error"))

for server in payload["data"]:
    print(server["id"], server["name"])
```

### 查询 24 小时 CPU 历史

```python
import requests

base_url = "https://nezha.example.com"
server_id = 1

response = requests.get(
    f"{base_url}/api/v1/server/{server_id}/metrics",
    params={"metric": "cpu", "period": "1d"},
    timeout=10,
)
response.raise_for_status()

payload = response.json()
if not payload.get("success"):
    raise RuntimeError(payload.get("error", "unknown error"))

for point in payload["data"]["data_points"]:
    print(point["ts"], point["value"])
```

## 相关文档

- [版本与兼容性](/guide/version-compatibility.html)：区分产品 V2、组件 Release 与 `/api/v1`。
- [安全与隐私](/guide/security.html)：PAT 最小 scope、到期、存储与 MCP 风险。
- [架构与数据流](/guide/architecture.html)：API、WebSocket、gRPC、任务与 IOStream 的关系。
