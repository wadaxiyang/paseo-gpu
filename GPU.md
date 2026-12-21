# Paseo GPU · 使用指南

本地版本 **0.7.3-gpu.2** 基于 [dutchakdev 的 0.7.2](https://github.com/dutchakdev/paseo-plugin-machine-status/tree/095e91c93ef2736bc8c03b0f30f5e2ec02d5e6b0)，提交 `095e91c93ef2736bc8c03b0f30f5e2ec02d5e6b0`。保留原作者及 [MIT 许可证](LICENSE)。目标环境为 Linux 和 Paseo 0.21.5。独立插件 ID 为 `paseo-gpu`，主屏幕为 `main`。

## 安装

在 **Daemon 所在机器** 用运行 Paseo 的账号操作。确认 `nvidia-smi` 可从 Daemon 的 PATH 执行。在插件设置中启用插件支持。首次加载时，Paseo 会要求客户端确认信任该来源。只安装自己信任的代码。

Paseo GPU 与原版 Machine Activity 使用不同的插件 ID，可同时安装。旧版的设备设置不会自动迁移。若只需要一套监控，执行 `paseo plugin disable machine-status` 暂停原版，避免重复的侧栏入口、Pill 和采样。若之前用相同路径安装过旧 ID 的开发版，请将新插件解压到独立目录。

以下三种安装方式任选一种。若已安装 `paseo-gpu`，请参考下方的升级说明。

**从 GitHub 安装（推荐）**。Daemon 需要能运行 Git 并访问 GitHub。无需手动克隆仓库或安装 npm 依赖。

```sh
paseo plugin add git:wadaxiyang/paseo-gpu
paseo plugin ls paseo-gpu
```

**项目目录安装**。在本项目根目录执行，保持该目录长期可用。无需在 Daemon 额外安装 npm 依赖。

```sh
paseo plugin add "$PWD"
paseo plugin ls paseo-gpu
paseo plugin logs paseo-gpu
```

**压缩包安装**。将安装包放到 Daemon 机器，在文件所在目录执行。请选择新的空目录。

```sh
target="$HOME/.local/share/paseo-plugins/paseo-gpu-0.7.3-gpu.2"
mkdir -p "$target"
tar -xzf paseo-gpu-0.7.3-gpu.2.tgz -C "$target" --strip-components=1
paseo plugin add "$target"
paseo plugin ls paseo-gpu
```

看到 `running` 和 `Plugin ready` 后，打开相应主机的工作区。若无入口，在 Settings → Sidebar 检查 Paseo GPU 是否隐藏。插件使用 [官方扩展接口](https://paseo.sh/zh-CN/docs/reference/plugins)。位置及排序由 Paseo 管理，移动窄屏要先拉开侧栏。Pill 仅出现在已创建的 Agent 标签页。原版市场安装命令会装回上游。

## 四卡使用建议

在 Settings → Plugins → Paseo GPU → GPU widget，或从 Paseo GPU 面板的齿轮进入。每台设备独立保存。沿用上游英文界面。

| 选项 | 行为 |
| --- | --- |
| Sidebar GPU widget | 默认 Auto，检测到 NVIDIA 后展开。On 在无卡时也保留状态提示。Off 完全移除卡片，保留 Paseo GPU 入口。点击右侧箭头切换并记住折叠状态。 |
| Double ring | 默认外环和圆心表示计算利用率，内环表示已分配显存占比。关闭后仅显示计算环。显存数字、编号和温度分别开关。虚线和 `—` 代表缺测。 |
| GPUs per row | 默认 Auto。也可选 1 至 8 列作为上限，窄屏会减少列数。卡片区最高 222 像素，超过后内部滚动。点击某张卡直接打开 Overview 并选中其曲线。 |
| Composer metrics | 默认保留 CPU + RAM。推荐选 GPU 或 All metrics。Hidden 隐藏 Pill。点击任一 Pill 打开 GPU widget，紧凑布局使用底部弹窗。 |
| Show VRAM / Detailed | 默认第二个百分比为显存占比。Detailed 在宽屏改为已用 GB 数，悬停可看总量。紧凑布局仍显示百分比。关闭 Show VRAM 只显示计算利用率。 |
| GPU selection | All、Busiest、Active 或 Manual 多选。Active 指计算利用率或已用显存大于零，桌面显示占用也计入。可按编号升序或利用率降序显示。按 PCI 地址记忆选择，换槽后需重新核对。 |
| GPUs in the widget | 保留原弹窗的 All、Busiest only 和 Hide。GPU 或全部模式优先展示所选卡，弹窗仍遵循此项。完整 Overview 保留所有设备。 |
| Refresh every | GPU 和弹窗主指标支持 1、2、5、10 秒，默认 2 秒。原 CPU/RAM Pill 仍使用上游 10 秒共享推送。Overview 的系统指标仍为 3 秒，端口和 Docker 为 5 秒。 |

例如四张卡利用率为 88%、49%、0%、97%，Pill 第一个值为平均值 59%。第二个值取所有所选卡已用显存之和除以总容量之和。计算均值只使用有效读数。任一卡显存数据不全时不显示合计。容量沿用上游二进制换算，标为 GB，按驱动可见总量显示。显存容量占比与显存带宽利用率是不同指标。

## 采集与故障排查

- 复用 `gpu.read` 和 Linux DRM 降级逻辑。每次全卡查询使用下方命令，限制 1.5 秒。进程明细沿用上游 Rings 的按需 `pmon` 查询。常驻卡片不会为每张卡启动单独进程。
- 同一客户端按主机共用一个定时器和 React Query 数据。Daemon 复用已有缓存并合并并发请求。客户端进入后台或所有使用者卸载后停止 GPU 定时器。仅常驻组件在无 NVIDIA 卡时降至每 30 秒探测一次。折叠时摘要仍可见，继续刷新。
- 驱动不可用时可能仅有 DRM 设备信息，或完全无卡。先切到 On 检查提示，并在 Daemon 账号下运行下方命令。显卡在线但部分读数不可用时也会显示缺测。手动选择中可以移除离线卡。
- GPU 功能仅作读取，没有新增模型调用、权限申请、运行时依赖或 Agent 工具。上游 Docker、进程和缓存等原有管理操作仍然可用。

```sh
nvidia-smi --query-gpu=pci.bus_id,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,index,name --format=csv,noheader,nounits
```

## 升级和同步

从 GitHub 安装的用户执行 `paseo plugin update paseo-gpu`，查看并确认更新。只检查是否有新版本可执行 `paseo plugin update paseo-gpu --check`。

本地目录安装的用户用新代码更新目录并执行 `paseo plugin reload paseo-gpu`。如要从本地目录改为 GitHub 来源，先记录原目录，再用 `paseo plugin remove paseo-gpu` 移除旧注册，然后按上面的 GitHub 安装步骤操作。请保留旧目录直至验证完成。

本项目在 `main` 分支独立维护。同步上游时，可在单独的目录克隆原项目，比较基准提交和上游最新版，挑选需要的文件生成补丁，然后在本项目中检查并应用。这样本地日志只记录本项目的提交。

```sh
work=$(mktemp -d)
git clone https://github.com/dutchakdev/paseo-plugin-machine-status.git "$work/upstream"
git -C "$work/upstream" diff 095e91c93ef2736bc8c03b0f30f5e2ec02d5e6b0 HEAD -- client server shared > "$work/update.patch"
git apply --stat "$work/update.patch"
git apply --check "$work/update.patch"
```

审核补丁后再用 `git apply "$work/update.patch"` 应用，冲突处手动合并。保留独立 ID、工具名称、缓存键和 GPU 设置。另行检查上游入口及依赖变化。同步完成后更新基准提交号，并运行以下检查。

```sh
npm ci --legacy-peer-deps
npm run check
npm run build
paseo plugin reload paseo-gpu
```

使用 Node 22.12 或更新版本。构建命令在 `dist/` 生成经过清单校验的安装包。Paseo 在加载时编译 TypeScript。完整源码包含测试、[验证记录及截图](docs/gpu/verification.md)，精简安装包不带开发文件。

## 恢复原版

先执行 `paseo plugin disable paseo-gpu`。如果原版仍在，执行 `paseo plugin enable machine-status` 即可。未安装原版时，使用 `paseo plugin add dutchakdev/machine-status` 安装市场版。若希望固定在 0.7.2，可另外克隆原作者的版本标签后安装。

```sh
git clone --branch v0.7.2 --depth 1 https://github.com/dutchakdev/paseo-plugin-machine-status.git machine-activity-0.7.2
paseo plugin add "$PWD/machine-activity-0.7.2"
```
