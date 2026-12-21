# Paseo GPU 验证记录

## 独立版本 0.7.3-gpu.2

在独立的 Paseo 0.21.5 Daemon 和 Web 客户端中同时加载了上游 Machine Activity 0.7.2 和 Paseo GPU。两个插件均为 running。原版仍显示 CPU 与 RAM，独立版设置为 GPU 后显示计算和显存占比。停用原版后，独立版的侧栏、设置和 Rings 弹窗继续工作。测试采用模拟四卡数据。锁定的开发 SDK 下通过类型检查、构建和 393 项测试，另有 29 项 macOS 测试跳过。

[独立版截图](../../assets/paseo-gpu.png) · [与上游同时启用的截图](both-plugins.png)

## 改名前的 0.7.3-gpu.1 验证记录

以下为旧版实测记录和截图。旧版与上游共用插件 ID，旧版的设置继承和切换来源步骤不适用于独立版。请按[当前安装指南](../../GPU.md)操作。

测试于 Linux x64、Node 22.23.4、Paseo 0.21.5、Chromium 无头浏览器。使用官方 CLI 包自带的 Web 客户端和本机回环地址上的独立 Daemon，禁用中继。Agent 由 Paseo 自带的 mock provider 创建，未提交提示词。未更改 Paseo 或 cli-remote 源码。

## 结果

| 范围 | 结果 |
| --- | --- |
| 上游与新增测试 | 锁定 SDK 0.20.0 和单独副本中的 0.21.5 分别通过 `npm run check`。各 25 个测试文件、391 项通过、29 项 macOS 专用测试跳过、0 失败。 |
| 构建和安装 | 两套 SDK 均通过 `npm run build`。包内 68 个文件，通过原有 `check-package.mjs`。在 0.21.5 中解压注册，显示 running，日志为 Plugin ready。点击模拟 GPU 3 后打开的主图 PCI 地址为 `0000:04:00.0`。 |
| 设置升级与回退 | 在隔离环境中从本地分支切至原始 v0.7.2，确认恢复 CPU/RAM Pill，再切回分支。原版设置 Rings 和 5 秒被继承。切换来源须先移除同 ID 注册，并按客户端提示重新允许。 |
| 设置和布局 | 实测四种 Composer 模式、显存数字和比例、隐藏显存、单/双环、折叠后重载、完全隐藏、温度、自动/指定列数、手选多卡与排序、Active 和 Busiest。两台设备之间的设置隔离未做实体设备交叉测试。 |
| 采样 | 1、2、5、10 秒均在 Web 客户端切换，并核对命令启动时间。两个同时可见的 Agent 页面、侧栏及其中一个弹窗共享 Daemon，全卡命令在 20 秒内启动 10 次。客户端计时器单测覆盖 12 个订阅者，Daemon 测试覆盖 16 个并发调用。 |
| 不可见与恢复 | 在 Chromium 中模拟页面 visibilitychange，经 React Native AppState 触发暂停。14 秒内没有新全卡查询，恢复后重新采集。常驻组件关闭且没有其他查看者时也停止轮询。 |
| 异常 | 在独立 Daemon 的 PATH 中用临时命令模拟超时、非零退出和部分 N/A。显示缺测，恢复后重新出数。无卡、DRM 降级和离线卡选择由单测覆盖。未拔卡、重启驱动或人为断开生产网络。 |
| 原有功能 | 实测 Overview 曲线切换、进程表、Ports & services 监听列表、Docker 容器与镜像概览、Meters / History / Rings 和设置页。进程终止、停止或删除容器、磁盘清理等有副作用的操作只保留上游测试覆盖，未在真实机器执行。 |
| 依赖 | 无新增第三方依赖。`npm audit --omit=dev` 报告 0 项。安装上游锁定的开发依赖时 npm 报告 17 项，包括 1 项 critical。未做跨版本依赖升级，开发依赖不进入插件包。 |

### 实机数据

唯一实卡为 NVIDIA GeForce RTX 5070 Ti。时间戳记录器透传 `/usr/bin/nvidia-smi` 的原始标准输出。一次取样为 PCI `00000000:01:00.0`、编号 0、计算利用率 2%、显存 950 / 16303 MiB、温度 43°C。界面同步显示 2%、0.9/15.9 GB、6% 和 43°C。下图为另一帧，实时负载有波动。

![真实 RTX 5070 Ti 的侧栏、Pill 和弹窗](real.png)

两个 Agent 页面同时可见时，从 20 秒观察窗口起点计算，十次全卡命令启动偏移量依次为 0.206、2.211、4.210、6.212、8.207、10.210、12.212、14.213、16.209、18.207 秒。统计对象是 `--query-gpu`，不含原 Rings 详情的 `pmon`。计数只反映这次测试的同一 Daemon。

### 模拟 GPU，真实 Paseo Web 界面

[测试数据](../../tests/fixtures/nvidia-a100.csv) 用于模拟两卡、四卡和八卡。可在隔离测试 Daemon 中将 `nvidia-smi --query-gpu` 的输出替换为该 CSV 的前 N 行，其他调用保持透传。请勿替换系统命令。单卡使用上方实卡，16 卡布局另有单元测试。模拟数据仅用于验证 UI，不能验证四张真实 A100 的驱动、MIG、负载与性能。

![四卡浅色模式与 GPU Pill](four-meters.png)

![四卡深色模式与双 Pill](four-dark.png)

![八卡换行和缺测数据](eight.png)

其他截图包括 [两卡](two.png)、[History](four-history.png)、[GPU 详情](detail.png) 和 [设置预览](gpu-settings.png)。

### 窄屏

下图来自同一 Web 客户端的 390 × 844 视口。验证了侧栏抽屉、简化的 Pill 和底部弹窗。未实测独立 Electron 桌面客户端、iOS 或 Android 原生客户端。未在 AMD 或 Apple Silicon 硬件上运行。

<img src="mobile-sidebar.png" width="320" alt="窄屏侧栏"> <img src="mobile-rings.png" width="320" alt="窄屏弹窗">

## 实现依据

- [上游 v0.7.2](https://github.com/dutchakdev/paseo-plugin-machine-status/tree/095e91c93ef2736bc8c03b0f30f5e2ec02d5e6b0) 已有主屏幕、侧栏入口、设备设置、React Query、GPU 采集器和 Ring。
- [Paseo 官方插件 API](https://paseo.sh/zh-CN/docs/reference/plugins) 与 [0.21.5 接口定义](https://github.com/getpaseo/paseo/blob/v0.21.5/packages/plugin/src/client/contracts.ts) 提供侧栏、屏幕参数和弹窗接口。
- [侧栏宿主](https://github.com/getpaseo/paseo/blob/v0.21.5/packages/app/src/plugins/sidebar-items/index.tsx) 允许在原入口旁渲染组件。桌面位置受用户的 Sidebar 排序控制。窄屏需要展开抽屉。
- [ComposerPill 实现](https://github.com/getpaseo/paseo/blob/v0.21.5/packages/app/src/plugins/composer-pill-items/kit.tsx) 将单个 Pill 宽度限制为 160 像素。全部模式使用两个原生 Pill，放在 Paseo 的横向滚动区域中。
