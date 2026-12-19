---
description: 安装哪吒监控 V2 Agent 并连接 Dashboard，覆盖 Linux、Windows、macOS、群晖等环境的一键或手动安装、配置文件、服务管理和上线验证。
outline: deep
---

# 安装 Agent

**哪吒监控的被控端服务被称为 Agent，本文档将介绍如何在被控端服务器上安装 Agent，并与 Dashboard 连接。**  
::: tip  
Agent 二进制文件仓库地址为：<https://github.com/nezhahq/agent/releases>  
:::

## 一键安装 Agent

哪吒监控支持在 Windows、macOS 和 Linux 上一键安装 Agent。遵循本文档的步骤，你可以轻松地在服务器上部署它。

### 准备工作

在安装前，需要提前在管理面板中设置通信域名，该域名不建议接入 CDN。本文档以示例通信域名 “data.example.com” 为例。

1. 在后台管理面板点击头像，进入“系统设置”页。
2. 在“Agent 对接地址【域名/IP:端口】”项中填入通信域名和端口 “data.example.com:8008”。
3. 点击“确认”保存设置。

### 一键安装步骤

1. 在 `服务器` 页面中，点击 `安装命令` 并选择对应操作系统，安装命令将自动复制到你的剪贴板。
2. 在被控端服务器中运行安装命令，等待安装完成后返回到 `服务器` 页面查看是否上线。
3. 如果安装成功，页面中将自动弹出新的服务器，你可以点击编辑按钮为其设置名称。

### 平台特有说明

#### Windows 特殊说明

1. 在 Windows 服务器中，运行 PowerShell。
2. 在 PowerShell 中粘贴并运行安装命令。
3. 如遇到「执行策略变更」确认提示，输入 `Y` 并回车。

## 其他方式安装 Agent

---

### 在群晖系统中安装 Agent（DSM 7）

<details>
  <summary>点击展开/收起</summary>

群晖 DSM 7 不适用通用 Linux 一键安装脚本。首次安装可按下文手动操作。已有包含 UUID 的 Agent 配置时，也可以使用 [DSM 专用安装脚本](https://github.com/nezhahq/scripts/blob/main/agent/install-dsm.sh) 迁移或更新默认的 `nezha-agent.service`。

---

#### 1. 准备工作

1. **确保拥有管理员权限**

   - 登录群晖的管理界面，或通过 SSH 使用管理员账户登录设备。

2. **安装必要的依赖**  
   使用 `wget` 或 `curl` 下载，并使用 `unzip` 或 `7z` 解压。

:::tip

也可以提前下载并解压好 Nezha Agent 的二进制文件，通过群晖的 DSM File Station 手动上传，免去安装依赖的步骤。

:::

---

#### 2. 下载 Nezha Agent

以下以 `/volume1` 为例。先用 `df -h` 确认数据卷已挂载，再将所有示例路径改为实际卷路径。不要依赖可能由 Entware 管理的 `/opt` 链接。

**已有配置时可选用脚本**：需要 `curl` 和 `unzip` 或 `7z`。先备份原配置和服务文件。将下面第二个参数改为原配置路径，确认其中有顶层 `uuid: ...`。如果目标目录已有 `config.yml`，脚本优先使用它，不会用传入的配置覆盖。脚本会重启默认服务，成功后直接跳到第 6 步。

```bash
curl -fsSL https://raw.githubusercontent.com/nezhahq/scripts/main/agent/install-dsm.sh -o install-dsm.sh
sudo sh install-dsm.sh /volume1 /opt/nezha/agent/config.yml
```

**手动安装**：迁移时先备份旧配置和服务文件，并停止旧实例，避免两个 Agent 使用同一个 UUID。

1. **确定群晖的 CPU 架构**  
   使用以下命令获取设备的架构信息：

   ```bash
   uname -m
   ```

   常见架构对应关系：

   - `x86_64` 对应 `amd64`
   - `armv7l` 对应 `arm`
   - `aarch64` 对应 `arm64`

2. **下载适配的 Nezha Agent 二进制文件**  
   根据设备架构选择正确的下载链接。例如，对于 `amd64` 架构：

   ```bash
   wget -O nezha-agent.zip https://github.com/nezhahq/agent/releases/latest/download/nezha-agent_linux_amd64.zip
   ```

3. **解压文件**  
   将下载的压缩包解压到指定目录，例如 `/volume1/@nezha-agent`：

   ```bash
   sudo mkdir -p /volume1/@nezha-agent
   sudo chmod 700 /volume1/@nezha-agent
   sudo unzip nezha-agent.zip -d /volume1/@nezha-agent
   # 如果没有 unzip，改用：
   # sudo 7z x nezha-agent.zip -o/volume1/@nezha-agent
   ```

4. **赋予运行权限**
   ```bash
   sudo chmod 700 /volume1/@nezha-agent/nezha-agent
   ```

---

#### 3. 创建配置文件

1. **创建并编辑配置文件**  
   首次安装时，用管理员权限编辑配置（也可使用其他已安装的编辑器）：

   ```bash
   sudo vi /volume1/@nezha-agent/config.yml
   ```

   迁移或恢复时，直接使用原配置，保留原 UUID 和连接信息，不要重新生成 UUID。首次安装可参考以下内容：

   ```yaml
   client_secret: your_agent_secret
   debug: false
   disable_auto_update: false
   disable_command_execute: false
   disable_force_update: false
   disable_nat: false
   disable_send_query: false
   gpu: false
   insecure_tls: false
   ip_report_period: 1800
   report_delay: 3
   server: data.example.com:8008
   skip_connection_count: false
   skip_procs_count: false
   temperature: false
   tls: false
   use_atomgit_to_upgrade: false
   use_gitee_to_upgrade: false
   use_ipv6_country_code: false
   uuid: your_uuid
   ```
   - **字段说明**：
     - `server`：替换为 Dashboard 地址和端口，如 `data.example.com:8008` `1.1.1.1:8008` `"[2606:4700:4700::1111]:8008"`。
     - `client_secret`：替换为 Dashboard 中对应用户的连接密钥。当前前台没有单独的连接密钥复制入口，建议直接使用服务器页面生成的安装命令，或从命令中的 `NZ_CLIENT_SECRET` 提取。
     - `uuid`：为该 Agent 生成一个唯一标识符，不要与同一个 Dashboard 中其他的 Agent 重复，可使用 `uuidgen` 命令生成：
       ```bash
       uuidgen
       ```
   - **保存并限制访问权限**：

     ```bash
     sudo chmod 600 /volume1/@nezha-agent/config.yml
     ```

---

#### 4. 创建 systemctl 服务文件

1. **创建服务文件**  
   在 `/etc/systemd/system/` 目录下创建 `nezha-agent.service` 文件：

   ```bash
   sudo vi /etc/systemd/system/nezha-agent.service
   ```

2. **添加以下内容**：

   ```ini
   [Unit]
   Description=Nezha Agent
   After=network-online.target
   Wants=network-online.target
   RequiresMountsFor=/volume1/@nezha-agent

   [Service]
   Type=simple
   User=root
   Group=root
   ExecStart=/volume1/@nezha-agent/nezha-agent -c /volume1/@nezha-agent/config.yml
   Restart=always
   RestartSec=5

   [Install]
   WantedBy=multi-user.target
   ```

3. **保存文件并重新加载服务配置**：
   ```bash
   sudo systemctl daemon-reload
   ```

---

#### 5. 启动 Agent

1. **启动服务**  
   使用以下命令启动 Agent：

   ```bash
   sudo systemctl start nezha-agent
   ```

2. **设置开机自启动**

   ```bash
   sudo systemctl enable nezha-agent
   ```

3. **查看服务状态**  
   确保 Agent 已成功启动：
   ```bash
   sudo systemctl status nezha-agent
   ```

---

#### 6. 验证 Agent 连接

登录 Dashboard。首次安装时确认新节点上线；迁移或恢复时确认原节点恢复上报，没有新增重复节点。若服务启动但节点未上线，运行 `sudo journalctl -u nezha-agent -n 50` 查看日志。

#### 7. 备份服务文件和 DSM 更新后恢复

手动安装验证成功后，将服务文件备份到数据卷。DSM 专用脚本已自动执行此步骤。

```bash
sudo cp /etc/systemd/system/nezha-agent.service /volume1/@nezha-agent/nezha-agent.service
```

数据卷中的文件可以保留，但 DSM 更新可能移除系统服务定义。仅在服务文件丢失时，确认数据卷已挂载，然后从备份恢复：

```bash
sudo cp /volume1/@nezha-agent/nezha-agent.service /etc/systemd/system/nezha-agent.service
sudo systemctl daemon-reload
sudo systemctl enable --now nezha-agent
sudo systemctl status nezha-agent
```

按第 6 步确认原节点恢复上报。

</details>

---

### 在 Windows 系统中手动安装 Agent

<details>
  <summary>点击展开/收起</summary>

Windows 系统除了一键脚本，也可以下载对应的二进制文件并手动配置，以下是详细步骤：

---

#### 1. 准备工作

1. **确保管理员权限**  
   使用管理员账户登录 Windows 系统。

2. **安装必要工具**
   - 确保有解压工具（如 `7-Zip` 或 `WinRAR`）。

---

#### 2. 下载 Nezha Agent

1. **确认系统架构**

   - Windows 系统一般为 `amd64` 架构，可直接下载对应的二进制文件。

2. **下载 Nezha Agent 文件**

   - 访问 [Nezha Agent Releases](https://github.com/nezhahq/agent/releases)，下载适用于 `Windows` 的版本，例如：
     ```plaintext
     nezha-agent_windows_amd64.zip
     ```

3. **解压文件**
   - 将下载的压缩包解压到指定目录，例如：`C:\nezha`。

---

#### 3. 创建配置文件

1. **创建并编辑配置文件**  
   在解压目录中创建 `config.yml` 文件，内容如下：

   ```yaml
   client_secret: your_agent_secret
   debug: false
   disable_auto_update: false
   disable_command_execute: false
   disable_force_update: false
   disable_nat: false
   disable_send_query: false
   gpu: false
   insecure_tls: false
   ip_report_period: 1800
   report_delay: 3
   server: data.example.com:8008
   skip_connection_count: false
   skip_procs_count: false
   temperature: false
   tls: false
   use_atomgit_to_upgrade: false
   use_gitee_to_upgrade: false
   use_ipv6_country_code: false
   uuid: your_uuid
   ```

   - **字段说明**：
     - `server`：替换为您的 Dashboard 地址和端口，例如 `data.example.com:8008` `1.1.1.1:8008` `"[2606:4700:4700::1111]:8008"`。
     - `client_secret`：替换为 Dashboard 中对应用户的连接密钥。当前前台没有单独的连接密钥复制入口，建议直接使用服务器页面生成的安装命令，或从命令中的 `NZ_CLIENT_SECRET` 提取。
     - `uuid`：可以通过在线工具生成。

2. **保存文件**  
   将文件保存为 `config.yml`，存放在 Agent 的目录中。

---

#### 4. 运行 Agent

1. **以管理员权限运行 Agent**  
   打开命令提示符，进入 Agent 的目录并运行以下命令：

   ```powershell
   nezha-agent.exe -c config.yml
   ```

2. **验证连接**
   - 登录 Dashboard，查看是否有新设备上线。
   - 如果日志中没有报错信息，说明安装成功。

---

#### 5. 设置为服务运行

1. **安装为服务**

   - 进入 Agent 的目录，在命令提示符中运行：
     ```powershell
     nezha-agent.exe service install
     ```

2. **启动服务**

   - 安装成功后，Agent 会自动以服务形式启动，重启系统时也会自动运行。

3. **卸载服务**
   - 如需卸载服务，运行以下命令：
     ```powershell
     nezha-agent.exe service uninstall
     ```

</details>

---

### 在 OpenWrt 系统中安装 Agent

<details>
  <summary>点击展开/收起</summary>

OpenWrt 是轻量级 Linux 系统，需通过手动下载和配置安装 Nezha Agent。

---

#### 1. 准备工作

1. **确保管理员权限**

   - 通过 SSH 登录到 OpenWrt，使用 `root` 账户操作。

2. **安装必要工具**
   - 更新软件包列表并安装必要工具：
     ```bash
     opkg update
     opkg install wget unzip
     ```

---

#### 2. 下载 Nezha Agent

1. **确定系统架构**  
   使用以下命令获取架构信息：

   ```bash
   uname -m
   ```

   常见架构对应关系：

   - `x86_64` 对应 `nezha-agent_linux_amd64.zip`
   - `arm` 或 `aarch64` 对应 `nezha-agent_linux_arm.zip`

2. **下载适配的 Nezha Agent**

   ```bash
   wget -O nezha-agent.zip https://github.com/nezhahq/agent/releases/latest/download/nezha-agent_linux_<arch>.zip
   ```

3. **解压文件**  
   解压文件至 `/etc/nezha` 目录：
   ```bash
   mkdir -p /etc/nezha
   unzip nezha-agent.zip -d /etc/nezha
   ```

---

#### 3. 创建配置文件

1. **创建配置文件**  
   创建并编辑 `/etc/nezha/config.yml` 文件并填入以下内容：

   ```bash
   touch /etc/nezha/config.yml
   vi /etc/nezha/config.yml
   ```

   ```yaml
   client_secret: your_agent_secret
   debug: false
   disable_auto_update: false
   disable_command_execute: false
   disable_force_update: false
   disable_nat: false
   disable_send_query: false
   gpu: false
   insecure_tls: false
   ip_report_period: 1800
   report_delay: 3
   server: data.example.com:8008
   skip_connection_count: false
   skip_procs_count: false
   temperature: false
   tls: false
   use_atomgit_to_upgrade: false
   use_gitee_to_upgrade: false
   use_ipv6_country_code: false
   uuid: your_uuid
   ```

   - **字段说明**：
     - `server`：替换为您的 Dashboard 地址和端口，例如 `data.example.com:8008` `1.1.1.1:8008` `"[2606:4700:4700::1111]:8008"`。
     - `client_secret`：替换为 Dashboard 中对应用户的连接密钥。当前前台没有单独的连接密钥复制入口，建议直接使用服务器页面生成的安装命令，或从命令中的 `NZ_CLIENT_SECRET` 提取。
     - `uuid`：可以通过在线工具生成。

2. **保存配置文件**  
   确保配置文件路径正确：`/etc/nezha/config.yml`。

---

#### 4. 运行 Agent

1. **赋予执行权限并启动 Agent**

   ```bash
   chmod +x /etc/nezha/nezha-agent
   /etc/nezha/nezha-agent -c /etc/nezha/config.yml
   ```

2. **验证 Agent 连接**
   - 登录 Dashboard 检查是否有新设备上线。
   - 确认 Agent 运行状态正常。

---

#### 5. 设置为开机自启动

在 OpenWrt 上，可以通过创建服务脚本的方式实现 Nezha Agent 开机自启动。

---

1. **创建服务脚本**  
   在 `/etc/init.d/nezha-service` 中创建一个服务脚本：

   ```bash
   vi /etc/init.d/nezha-service
   ```

2. **添加以下内容**  
   将以下内容复制到文件中，并根据需求修改 `nezha-agent` 的路径和配置文件路径：

   ```bash
   #!/bin/sh /etc/rc.common

   START=99
   USE_PROCD=1

   start_service() {
       procd_open_instance
       procd_set_param command /etc/nezha/nezha-agent -c /etc/nezha/config.yml
       procd_set_param respawn
       procd_close_instance
   }

   stop_service() {
       killall nezha-agent
   }

   restart() {
       stop
       sleep 2
       start
   }
   ```

3. **赋予执行权限**  
   保存文件后，赋予脚本执行权限：

   ```bash
   chmod +x /etc/init.d/nezha-service
   ```

4. **启用服务**  
   运行以下命令启用并启动服务：

   ```bash
   /etc/init.d/nezha-service enable
   /etc/init.d/nezha-service start
   ```

5. **验证启动状态**  
   使用以下命令检查服务是否正常运行：
   ```bash
   ps | grep nezha-agent
   ```

---

#### 注意事项

- **配置文件路径**：确保脚本中配置文件的路径（如 `/etc/nezha/config.yml`）正确。
- **服务管理**：可以使用以下命令管理服务：
  - 手动启动服务：
    ```bash
    /etc/init.d/nezha-service start
    ```
  - 停止服务：
    ```bash
    /etc/init.d/nezha-service stop
    ```
  - 重启服务：
    ```bash
    /etc/init.d/nezha-service restart
    ```
- **日志排查**：如 Agent 无法正常启动，可通过 `logread` 检查相关日志。
</details>

---

## 卸载 Agent

卸载 Agent 包括停止服务、卸载服务，以及删除相关文件。以下是 Ubuntu 系统的卸载步骤：

1. 停止并卸载服务：

   ```bash
   cd /opt/nezha/agent/
   ./nezha-agent service uninstall
   ```

2. 删除 Agent 文件夹：
   ```bash
   rm -rf /opt/nezha/agent/
   ```

如果安装了多个服务并想要全部卸载，可以使用 Agent 安装脚本的卸载功能：

```bash
./agent.sh uninstall
```

---

## 重新安装并指定 Agent 的 UUID

添加参数 UUID 让新的 Agent 连接后会继承原有的服务器记录和配置。

### 操作步骤

1. **复制服务器的 UUID**  
   进入 Dashboard，找到目标服务器并获取其对应的 UUID。

2. **生成安装命令并添加 UUID**  
   在生成的安装命令中，添加 `NZ_UUID=服务器的UUID` 参数。这样可以确保 Agent 正确绑定到指定的服务器记录。

3. **确认是否卸载旧 Agent**  
   如果服务器上已有 Agent，请确保卸载旧的 Agent，避免重复注册或冲突。

### 示例安装命令

以下是一个带有 UUID 参数的完整安装命令示例：

```bash
curl -L https://raw.githubusercontent.com/nezhahq/scripts/main/agent/install.sh -o agent.sh && chmod +x agent.sh && env NZ_SERVER=dashboard.example.com:8008 NZ_TLS=false NZ_CLIENT_SECRET=EXAMPLE NZ_UUID=your_server_uuid ./agent.sh
```

将 `your_server_uuid` 替换为目标服务器的实际 UUID。

`NZ_CLIENT_SECRET` 需要使用目标用户的连接密钥，不是 Dashboard 配置文件中的全局 `agent_secret_key`。当前前台没有单独的连接密钥复制入口，优先以服务器页面生成的安装命令为准；管理员需要批量处理时，可通过管理接口读取对应用户的 `agent_secret`。

## 下一步

- 需要调整采集、更新或执行能力时查看 [Agent 配置](/configuration/agent.html)。
- 配置[服务监控](/guide/services.html)和[通知](/guide/notifications.html)。
- 上线授权终端或任务前阅读[安全与隐私](/guide/security.html)。
- Agent 无法上线时按[启动/上线自检流程](/guide/q2.html)排查。
