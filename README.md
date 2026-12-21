# Paseo GPU

在 Paseo 侧边栏常驻显示 Linux 服务器上的 NVIDIA GPU 利用率和显存占用。每张卡一个双环，点选即可查看对应 GPU 的负载历史。

## 从 GitHub 安装

在运行 **Paseo Daemon** 的 Linux 服务器上，用启动 Daemon 的账号执行。请先确认该账号可以运行 `git` 和 `nvidia-smi`，并且 Paseo 已启用插件支持。

```sh
paseo plugin add git:wadaxiyang/paseo-gpu
paseo plugin ls paseo-gpu
```

看到 `running` 后，在 Paseo 客户端按提示允许加载 **Paseo GPU**。也可以在 **Settings → Plugins → Plugin source** 填入 `git:wadaxiyang/paseo-gpu` 安装。[官方安装说明](https://paseo.sh/docs/plugins)中的 `git:` 前缀表示直接从 GitHub 安装，请保留该前缀。

侧栏默认自动显示 NVIDIA GPU。要在聊天输入框旁显示 GPU 利用率和显存占比，打开 **Settings → Plugins → Paseo GPU → GPU widget**，将 **Composer metrics** 设为 **GPU**。选择 **All metrics** 可以同时显示 CPU 和内存。

原版 `machine-status` 可以保留。两个插件同时启用会分别采集数据。确认新版正常后，若只想保留一个入口，可执行 `paseo plugin disable machine-status` 暂停原版。

后续更新请执行 `paseo plugin update paseo-gpu`。若安装后没有正常运行，用 `paseo plugin logs paseo-gpu` 查看日志。

[本地安装、配置和回退说明](GPU.md) · [验证记录和截图](docs/gpu/verification.md) · [更新记录](CHANGELOG.md)

## 项目来源

这是我（[wadaxiyang](https://github.com/wadaxiyang)）基于 [dutchakdev 的 Machine Activity 0.7.2](https://github.com/dutchakdev/paseo-plugin-machine-status/tree/095e91c93ef2736bc8c03b0f30f5e2ec02d5e6b0) 做的个人修改版。感谢原作者开源。原项目可在 [Paseo 插件市场](https://paseo.sh/plugins/dutchakdev/machine-status) 找到。Paseo GPU 由我独立维护，保留原作者版权和 [MIT 许可证](LICENSE)。

我主要增加了常驻 GPU 仪表盘、聊天输入框旁的 GPU 指标、多卡筛选和按设备保存的布局设置。原有的 CPU、内存、磁盘、进程、端口和 Docker 管理功能都保留了。

![Paseo GPU 在 Paseo Web 中显示四张模拟 A100](assets/paseo-gpu.png)

## About this fork

Paseo GPU is my independently maintained customization of [Machine Activity by dutchakdev](https://github.com/dutchakdev/paseo-plugin-machine-status), based on v0.7.2 and distributed under the original MIT license. The sidebar shows one gauge per NVIDIA GPU. The outer ring shows compute utilization and the inner ring shows allocated VRAM. The composer can show GPU metrics alone or alongside CPU and RAM.

## Host requirements

Install the plugin on each macOS or Linux daemon and select the host on the Paseo GPU screen.

On Debian and Arch-based systems such as Omarchy, the daemon needs `ps` from
`procps` (Debian) or `procps-ng` (Arch), `getconf` from glibc, and `df` and `du`
from coreutils. Ports & services also uses `ss` from `iproute2`. Commands must be
on the daemon's PATH. The plugin reads counters from `/proc` and sensors from
`/sys` using the daemon account's existing permissions.

On Linux the memory tile and composer pill show used RAM, calculated as
`MemTotal - MemAvailable`. The Overview shows swap, temperatures where
available, and PSI for CPU, memory and I/O. The PSI values are the percentage
of the last ten seconds during which at least one task was stalled. Per-process
CPU uses deltas from `/proc/<pid>/stat` when a recent sample exists and falls
back to the lifetime average from `ps` on the first read.

The GPU tiles in **Paseo GPU → Overview** show each detected card separately.
On Linux, NVIDIA cards use `nvidia-smi` from the daemon's PATH and AMD cards
use the `amdgpu` sysfs counters. They show utilisation, VRAM, temperature and
power when the driver reports those readings. Other PCI graphics cards exposed
through DRM show their identity. AMD chip power also includes the CPU on an APU.
On Apple Silicon, the card shows utilisation
and GPU use of unified memory from the graphics driver. Temperature and power
are currently available through the supported Linux drivers.

GPU readings use the configured interval. Pausing Overview freezes the chart while visible sidebar and composer gauges continue to refresh. Missing readings are omitted. GPU monitoring runs with the
daemon account's existing permissions.

When Linux reports several owners for a listening socket, Ports & services
prefers a process seen in the process list. If all owners are new, it shows
the first owner reported by `ss`.

Docker uses the daemon account's active Docker context and finds Homebrew's
Docker CLI on macOS even when the daemon starts with a minimal PATH. The Docker
tab shows containers, logs, images and disk usage for Colima and other reachable
Docker engines. Start and Quit in the tab are available for a recognized desktop
engine. Manage the Colima VM or the Linux Docker service on the host.

Developer cache cleanup covers known locations under the
daemon user's home, including Linux defaults for Go and pip. Custom cache paths
and redirected paths on Linux are outside the cleanup allowlist.

## The screen

```mermaid
flowchart LR
  subgraph app["Paseo app: client/"]
    S["Paseo GPU screen: tiles, charts, cores, processes"]
    PC["Pill and its card"]
  end
  subgraph agents["Agents on Paseo 0.14+"]
    T["paseo_gpu_status · paseo_gpu_explain_process"]
  end
  subgraph server["Daemon subprocess: server/"]
    M["metrics: tick-counter CPU, memory, disk"]
    A["attribution: CPU by agent"]
    E["explain: one process, with evidence"]
    R["processes · cleanup · services · docker"]
  end
  OS["os.cpus · ioreg · vm_stat · ps -E · lsof · docker"]

  S & PC -- "Zod RPC, validated both ways" --> M & A & E & R
  T -- "agent.session_open hook" --> M & A & E
  M & A & E & R --> OS
```

**Overview** shows CPU, memory, swap, disk and GPU tiles. Choose a tile to change
the main chart and select **5m**, **15m** or **1h**. Search the process table by
name or PID, sort by the column headers, and use **Merge duplicates** to review
related processes together. An expanded group keeps each process's own actions.
The lower cards show temperatures, Linux stall time or battery, disk and the
developer-cache scanner.

**Ports & services** groups ports by Compose project, agents, Paseo, local models
and other services. Search by port, process or project, and switch between
**Reachable** and **Loopback only**. Use **System ports** to include OS listeners.
**Running apps** groups background processes under the agents that started them.
The live control in each tab pauses its automatic updates.

## The pill above the composer

<p align="center">
  <img src="assets/machine-widget.png" alt="Meters layout above the chat composer with CPU, memory, GPU and top processes." width="920">
</p>

Open **Settings → Plugins → Paseo GPU → GPU widget** to choose CPU + RAM, GPU, All metrics or Hidden. The GPU pill shows the mean utilization of selected cards and pooled VRAM occupancy. Detailed mode shows used GB on wider layouts. The original system pill retains its ten-second subscription.

| Layout | What it shows |
| --- | --- |
| **Meters** | CPU and memory meters, a CPU ownership breakdown, one row per GPU, and the top three CPU processes. |
| **History** | A stacked CPU history with memory and GPU tiles for the last 60 seconds, plus the top CPU processes. GPU and CPU ownership history fill while the widget is open. |
| **Rings** | Select a CPU, memory, or GPU ring to see the corresponding details. NVIDIA drivers that support process monitoring on Linux also report per-process VRAM and utilisation when available. |

Under **GPUs in the widget**, choose **All**, **Busiest only**, or **Hide**.
The **Refresh every** setting is 1, 2, 5 or 10 seconds. GPU samples share the plugin's
daemon cache, and process and CPU attribution update at most every three
seconds. The **Open Paseo GPU** icon opens the dashboard for full metrics, GPU details,
process controls and ports. On a phone the widget opens as a bottom sheet.

## Reading the dashboard

**CPU** is utilisation: the share of time the cores spent busy, from the
kernel's own tick counters (`os.cpus()`, which reads `host_processor_info`), the
figure Activity Monitor and `top` show. It cannot pass 100%. Load average sits
under it as threads per core, because load counts threads waiting for a core
too: on 2026-11-08 it read 659 on 8 cores, which the pill used to print as
"6337%".

The first read opens a 250 ms window of its own. After that each read measures
the time since the previous one, so the 3 s and 10 s polls cost nothing extra;
a read more than 15 s after the last opens a fresh window.

Tap the CPU tile for one bar per core. On Apple Silicon the bars split into
efficiency and performance cores, as `ioreg` labels them, and a line under them
reads the pattern:

| Pattern | Meaning |
| ------- | ------- |
| One or two cores pinned, the rest idle | The slow step runs on one thread; more cores would not help it |
| Only efficiency cores busy | macOS background work (Spotlight, backups); your foreground work keeps the performance cores |
| Every core busy | More work than cores; everything waits its turn |

**Memory** follows Activity Monitor's split rather than "free vs used":

| Row | Meaning |
| --- | ------- |
| App | Anonymous pages minus purgeable — what your programs actually hold |
| Wired | Kernel memory that cannot be paged out |
| Compressed | RAM reclaimed by compressing inactive pages |
| Cached files | File-backed pages, reclaimed automatically when needed |

The pressure figure is macOS's own, read from `memory_pressure -Q`, not a value
this plugin invents. Cached files are deliberately excluded from "Used": the
kernel gives them back on demand, so counting them as consumed is misleading.

**Thermal** reads "Not reported" on a healthy machine — macOS records a level only
once it has throttled something. That is honest rather than a failure.

## Who is using the CPU

The card and the Overview split the busy CPU into each agent, Paseo itself,
macOS and other processes, in cores (`ps` %CPU / 100).

```mermaid
flowchart TD
  P["busy process"] --> ENV{"PASEO_AGENT_ID in its environment?"}
  ENV -- "yes, and Paseo lists that agent" --> AG["that agent"]
  ENV -- "no" --> UP{"an ancestor carries one?"}
  UP -- "yes" --> AG
  UP -- "no" --> PS{"under the daemon or Paseo.app?"}
  PS -- "yes" --> PA["Paseo"]
  PS -- "no" --> SYS{"binary under /System, /usr/libexec, /usr/sbin, /sbin?"}
  SYS -- "yes" --> MAC["macOS"]
  SYS -- "no" --> OT["Other"]
```

Paseo starts every agent with `PASEO_AGENT_ID` set, and everything the agent
starts inherits it. The plugin asks Paseo for background agents too, which its
default list leaves out. That catches what the process tree loses: helpers an agent
started with `nohup` or as a daemon, now children of launchd. On the machine this
was built on, 143 such processes carried an agent's id, some of them 78 days old.

Two cases need care, and the tests pin both:

- A daemon started from an agent's terminal passes that agent's id to every
  plugin host. The plugin ignores the id it inherited itself.
- Paseo may start an agent through a launcher called `node`, which binary-name
  matching cannot pair with `claude`. The id names the agent exactly.

`ps -wwE` prints the whole environment, secrets included. The plugin keeps the
agent id from each line and drops the rest in the daemon subprocess; nothing else
is stored, logged or sent to the app.

## History and the charts

Concurrent reads share a sample. The daemon retains the latest 90 samples and
keeps one sample per ten seconds for up to an hour. Collection takes place as
clients request readings. The selected chart window leaves unsampled time
blank. GPU and CPU ownership history accumulate while Overview is open.
The charts use the current Paseo theme on desktop, web and mobile.

### Colour

The expanded screen and widget take their surfaces, text, borders and chart
colours from the active Paseo theme. Labels and values identify readings in
each theme.

## Ports & services

<p align="center">
  <img src="assets/machine-ports.png" alt="Ports &amp; services in Zinc with listening ports grouped by Compose project and agent, reachability filters, and running apps." width="920">
</p>

### Where the port list comes from

On macOS, `netstat` lists listeners and `lsof` fills in process details when the
daemon account can inspect them. On Linux, `ss` supplies both. Ports without a
visible owner stay in the list, and the plugin reports their count.

The dot beside each port is computed from the bind address, not guessed from the
port number: a wildcard bind (`*`, `0.0.0.0`, `::`) is reachable from the network,
a loopback bind is not, and a bind to one interface address is neither.

One process bound to the same port on IPv4 and IPv6 is shown once — that is one
service, and `kubectl port-forward` produces the pair every time. Sockets with no
visible owner are never merged, because without a PID there is no evidence they
belong together.

### Development ports only, by default

Most of what a Mac listens on has nothing to do with development. On this machine
the split is 30 development ports against 44 system ones: AirPlay on 5000 and
7000, Remote Desktop on 3283, Handoff, SMB, Kerberos, and a long tail of
ephemeral UDP. The list shows development ports and keeps the rest behind a
**Show system** toggle with its count — classified, never discarded.

Relevance is decided by evidence, because port ranges cannot separate these
cases: 7000 here is AirPlay, while 49165 is a coding agent.

| Rule | Result |
| ---- | ------ |
| Attributed to an agent, an agent's child, or a container | development |
| Owner not inspectable (root, another account) | system |
| Executable under `/System/`, `/usr/libexec/`, `/usr/sbin/`, `/Library/Apple/` | system |
| A known runtime — node, bun, python, kubectl, next-server, postgres, … | development |
| Anything else under `$HOME`, except `~/Library/` | development |
| Otherwise | system |

The executable path comes from `ps`, not from `lsof`, whose command column is a
bare name: the path is what separates `/System/Library/…/ControlCenter` from
`~/dev/analytics-tool/.venv/bin/python`.

### Attributing background processes to agents

Coding agents leave things running. A single `claude` agent on this machine had
three MCP servers alive under it — `@playwright/mcp`, `chrome-devtools-mcp` and
`prisma mcp` — none of which is obvious from a process list.

Matching agents by name does not work. A substring search for the providers
Paseo supports finds `AMPDeviceDiscoveryAgent`, `Campo` and `CursorUIViewService`
on a stock macOS install. The signal used instead is structural:

1. Paseo starts each agent as a **direct child of the daemon**, and the plugin's
   own parent *is* the daemon — so `process.ppid` gives the root for free.
2. Each daemon child is confirmed against `paseo.agents.list()`, by the
   `PASEO_AGENT_ID` in its environment first (see
   [Who is using the CPU](#who-is-using-the-cpu)). A child without one must match
   the provider's binary **as a whole word**, and its `cwd` (read through
   `lsof -d cwd`) must match the agent's. Anything else under the daemon —
   `esbuild`, Paseo's helpers, this plugin — is left out.
3. `cwd` also tells two agents of the same provider apart, which is the ordinary
   case when the same model runs in two workspaces.
4. Everything below a confirmed agent is its background process.
5. A listening socket is attributed by walking its owner's parents until an agent
   root appears — so a dev server three levels down still names the agent that
   started it.

If `paseo.agents.list()` is unavailable or changes shape, the panel says
attribution is off and still lists the ports. It never falls back to guessing by
name.

## Docker

<p align="center">
  <img src="assets/machine-docker.png" alt="Docker tab with Compose groups, disk usage, cleanup actions and images." width="920">
</p>

The third tab manages the container engine and what runs on it.

The top row shows the engine, version, running container count and disk usage.
Use the search field to find a container, image or published port. Expand
a Compose group for its containers or use the group controls to restart or stop
its running containers. Right-click a container for logs, restart, stop or
remove. Start a stopped container from its row.

**Free up space** offers separate actions for unused build cache, unused images,
stopped containers and dangling images. Each action asks for confirmation.
Unused images include tagged images with no container reference. Docker volumes
are shown with **keeps data** and have no cleanup action.

## Quick actions

Both actions are two-step. The first press states what will happen and what it
costs; the second carries it out. An armed button disarms itself after six
seconds so it cannot be triggered later by a stray tap.

### Dev caches

Scanning walks the directories with `du`, so it runs only when asked. Every
candidate is a cache its own tool recreates; clearing one costs a re-download or a
rebuild, never data.

| Target | Path | Cost of clearing |
| ------ | ---- | ---------------- |
| npm cache | `~/.npm/_cacache` | Re-download on next install |
| pnpm store | `~/Library/pnpm/store` | Rebuilt on next install |
| Yarn cache | `~/Library/Caches/Yarn` | Re-download on next install |
| Bun install cache | `~/.bun/install/cache` | Re-download on next install |
| Turbo cache | `~/.cache/turbo` | Next run rebuilds instead of replaying |
| Xcode DerivedData | `~/Library/Developer/Xcode/DerivedData` | Next build is a full rebuild |
| Cargo registry cache | `~/.cargo/registry/cache` | Re-download on next build |
| Go build cache | `~/Library/Caches/go-build` | Next build is a full rebuild |
| pip cache | `~/Library/Caches/pip` | Re-download on next install |
| uv cache | `~/.cache/uv` | Re-download on next sync |

`~/Library/Caches` as a whole is deliberately absent: it also holds application
state that does not regenerate.

Three guards stand between the plugin and `fs.rm`:

1. Only paths in the table above can ever be touched — the plugin takes a target
   id, never a path from the client.
2. Each path is resolved through `realpath` and must land at least two levels
   below the real home directory. A symlink planted inside a cache cannot
   redirect the deletion outside it.
3. Only the directory's contents are removed; the directory itself stays, because
   several tools expect it to exist.

### Top processes

The list refreshes every five seconds and pauses while a process is selected — a
list that reorders under your finger is how the wrong PID gets terminated. Each
row carries a CPU bar scaled to the heaviest process on screen.

**AVG** is the process's CPU time over its whole life (`ps -o time,etime`). Far
below the CPU column, it says the process became busy recently. Finder read 99%
with an AVG of 5% after three days up, so it could not have been busy for more
than four of those hours. **Explain** uses the same arithmetic and says so in
words instead of reading uptime as load.

Paseo and its parent processes are greyed out and marked `protected`. The plugin
recomputes that set from a fresh process table before sending a signal.

SIGTERM is sent first and the result is reported honestly: a process that ignores
it is reported as still running, and force kill becomes a separate, separately
confirmed step.

## For agents

On Paseo 0.14 and newer every agent gets two read-only tools. Older daemons send
no tool list, and the plugin adds nothing there.

| Tool | Returns |
| ---- | ------- |
| `paseo_gpu_status` | CPU in use, load, the core pattern, memory pressure on macOS or used RAM and available PSI on Linux, disk, per-agent CPU and one line of guidance about available headroom |
| `paseo_gpu_explain_process` | The Explain verdict for one PID: what it is, which agent started it, burst or steady, what to do |

Ask an agent to call `paseo_gpu_status` before a large build or test run, or tell it
so in your project instructions. The tools reach the agent through the
`agent.session_open` hook, which can stop an agent from starting if it throws.
This one cannot: any error inside it returns the request untouched, and the agent
starts without the tools.

## Development

```bash
npm run check                         # typecheck, then the tests
paseo plugin reload paseo-gpu    # source edits need an explicit reload
paseo plugin logs paseo-gpu
```

The README and plugin manifest use screenshots from Paseo in the built-in Zinc
theme with sample data. Capture them in 16:9 so they fit the catalog gallery.

Tests cover the command-output parsers against captured real output (including
`os.cpus()` tick pairs, `ioreg` core clusters and `ps -E` lines with the
environment trimmed to harmless keys), the path and
PID guards, the rolling history buffer, the palette and chart geometry, the
port parsers against captured `netstat`/`lsof`/`docker` output, the agent-matching
rules including the real false positives above, and a
round-trip of every handler result through its own Zod contract — the drift that
would otherwise surface as an RPC rejection at runtime. The live tests never
mutate anything: cleanup is only planned, and the kill tests assert refusals,
including a refusal to terminate the test runner itself.

### Paseo versions

The SDK stays pinned to 0.11.4 for typechecking and tests, so the compiler proves
the plugin uses only the 0.11 API, which every supported release still provides.
Paseo supplies the runtime instances on every supported release line, so none of
it ships with the plugin.

Paseo 0.11 replaced surfaces with screens and kept the old calls as deprecated
aliases. Up to 0.2.3 the manifest admitted 0.8, and each connected app evaluates the
client entry against its own version, so `client/compat.tsx` describes the 0.11
additions locally and calls them only after checking that the app has them. Since the
manifest asks for 0.11, every app that loads the plugin takes the first row; the
fallback stays in the code until it is removed on its own:

| App version | Screen | Sidebar | Opens with | Tab shortcuts in ⌘K |
| ----------- | ------ | ------- | ---------- | ------------------- |
| 0.11 and newer | `addScreen` | `addSidebarHeaderItem` + `SidebarRow` | `openScreen`, with `?tab=` | yes |
| 0.8 to 0.10 | `addSurface` | `addSidebarItem` | `openSurface`, overview tab | not offered |

The dashboard uses screen ID `main` under plugin ID `paseo-gpu`. The original plugin retains its own links and settings.

## Troubleshooting

| Symptom | Check |
| ------- | ----- |
| Sidebar item missing | `paseo plugin ls` reports `running`, the client is on this host, and on 0.11+ the item is not hidden in **Settings → Sidebar** |
| "Metrics unavailable" | Check the selected daemon OS, its PATH and access to `/proc` on Linux |
| Charts look empty | History starts empty; it fills as the tab stays open |
| A port shows "another user" | The daemon user cannot see the owning PID through `lsof` on macOS or `ss` on Linux |
| No agent attribution | `paseo.agents.list()` failed — the note under the service list says so |
| An agent's CPU shows under Paseo | The daemon was started from that agent's terminal, so its id is the one every plugin inherits and proves nothing; restart the daemon from the app |
| Agents have no `paseo_gpu_status` | The daemon is older than 0.14, or Paseo's tools are off for agents: `paseo daemon config set daemon.mcp.injectIntoAgents true` |
| A port you expected is missing | It was classified as a system port; use **Show system** |
| Docker containers missing | Docker is not installed or not running; the note says so |
| A cache shows "not present" | The tool is not installed, or it moved its cache |
| Edits do not appear | `npm run typecheck`, then `paseo plugin reload paseo-gpu` |

## Other plugins by dutchakdev

- [Machine Cleaner](https://github.com/dutchakdev/paseo-plugin-machine-cleaner) finds orphaned Paseo worktrees, leftover plugin files, and developer caches for cleanup after confirmation.
- [Account Switcher](https://paseo.sh/plugins/dutchakdev/account-switcher) ([source](https://github.com/dutchakdev/paseo-plugin-account-switcher)): several Claude and ChatGPT/Codex subscription accounts in Paseo, with an account per agent, switching of an existing chat, and every account's limits.
- [Mermaid](https://paseo.sh/plugins/dutchakdev/mermaid) ([source](https://github.com/dutchakdev/paseo-plugin-mermaid)): draws Mermaid flowcharts and sequence diagrams from chat messages and `.mmd` files, on desktop and mobile.
- [secure-input](https://paseo.sh/plugins/dutchakdev/secure-input) ([source](https://github.com/dutchakdev/paseo-plugin-secure-input)): agents ask you for secrets through a form, and each value lands in a short-lived file the agent moves without reading it.

## License

MIT

For Paseo 0.19, use Node.js 22.16 or later on the daemon. This plugin also supports the earlier Paseo versions listed above.
