<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/brand-light.svg" />
  <img src="docs/assets/brand-light.svg" width="384" alt="Aurora — Illuminating The Network" />
</picture>

<p><code>luci-theme-aurora</code> · OpenWrt LuCI 现代主题与共享组件库</p>

<p>
  <img src="https://img.shields.io/badge/Version-v1.7.0-4f6ef7?style=flat-square" alt="Version v1.7.0" />
  <img src="https://img.shields.io/badge/OpenWrt-23.05%20%7C%2024.10%20%7C%2025.12%2B-0284c7?style=flat-square" alt="OpenWrt 23.05 | 24.10 | 25.12+" />
  <img src="https://img.shields.io/badge/UI--Kit-v3-7c3aed?style=flat-square" alt="UI-Kit v3" />
  <img src="https://img.shields.io/badge/Depends-%2Bluci--base-334155?style=flat-square" alt="Depends +luci-base" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-10b981?style=flat-square" alt="License Apache-2.0" />
</p>

<p>
  <a href="#界面预览">界面预览</a> ·
  <a href="#主要特性">主要特性</a> ·
  <a href="#安装与编译">安装与编译</a> ·
  <a href="#uci-配置">UCI 配置</a> ·
  <a href="#共享插件组件库">UI-Kit v3</a> ·
  <a href="#固件与插件集成">固件与插件集成</a> ·
  <a href="#本地校验与沙盒预览">本地校验</a>
</p>

</div>

---

**Aurora** 是一套面向 **OpenWrt 23.05 / 24.10 / 25.12+（`ucode` LuCI）** 的现代主题与共享组件库（`aurora/ui-kit`）。它单包仅依赖 `+luci-base`，不依赖外部 CDN 或后台守护进程，可直接运行在无线路由器、纯有线网关及光猫设备上。

---

## 界面预览

<table>
  <thead>
    <tr>
      <th width="50%" align="left">AuroraWrt · 无线路由状态概览</th>
      <th width="50%" align="left">AuroraPON · 光猫终端状态概览</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">
        <p>面向无线路由器与多网口网关，集中展示系统信息、内存与存储、物理网口与网络连接状态。</p>
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/aurorawrt-overview-dark.png" />
          <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/aurorawrt-overview-light.png" />
          <img src="docs/screenshots/aurorawrt-overview-light.png" alt="AuroraWrt 状态概览" />
        </picture>
      </td>
      <td valign="top">
        <p>面向光口与纯有线接入设备，自动略过无线区域，聚焦系统状态、光模块信息与物理网口视图。</p>
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/aurorapon-overview-dark.png" />
          <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/aurorapon-overview-light.png" />
          <img src="docs/screenshots/aurorapon-overview-light.png" alt="AuroraPON 状态概览" />
        </picture>
      </td>
    </tr>
  </tbody>
</table>

---

## 主要特性

### 1. 主题外观

- **明暗双色与强调色**：支持浅色、暗色与跟随系统三种模式切换；内置 `indigo`、`cyan`、`emerald`、`violet`、`graphite` 五套强调色，并支持自定义 6 位 HEX 强调色与自动文字对比度适配。
- **纯 CSS 登录页**：提供 `mesh`（渐变网格）、`grid`（细网格）与 `solid`（纯色画布）三种登录背景样式，不依赖外部图片资源。
- **可视化配置与中文支持**：在 **系统 → Aurora 外观** 提供交互配置页，调整配色、侧栏宽度、帮助气泡与登录背景时支持即时预览；附带完整简体中文语言包（`luci-i18n-aurora-zh-cn`）。

### 2. 导航与交互

- **分组图标侧栏**：桌面端可在 `236px` 标准栏与 `68px` 紧凑图标栏之间切换，支持菜单关键词过滤、分组折叠展开及各类通用功能图标。
- **底部状态摘要**：侧栏底部自动读取系统状态、运行时长及传感器温度（按硬件情况自动显示 CPU、光模块与无线射频温度）。
- **顶栏与快捷跳转**：集成当前位置面包屑、`Ctrl+K` / `Cmd+K` 全局命令跳转面板、原生状态指示器与明暗快切菜单；页面刷新或切换时从本地会话缓存恢复导航与顶栏按钮状态，减少界面跳动。
- **移动端适配**：在窄屏与手机端提供侧滑菜单抽屉、紧凑指标网格以及便于触控阅读的卡片式表格排版。

### 3. 常用页面整理

- **系统概览整理**：在不增加额外 RPC 请求的前提下重新梳理系统信息、内存与存储占用、物理网口卡片以及网络、无线与 DHCP 租约区块；纯有线设备会自动略过无线区域。
- **物理网口与多接口展示**：网口卡片按实测宽度排版所属网络标签并在超出时收束为 `+N` 提示，悬停可查看完整接口与子设备详情，同时保留 OpenWrt 25.12 原生折叠交互。
- **语义配色区分**：按网络家族与用途（内网 LAN、外网 WAN、光口 PON/SFP、Modem/ONT/Mgmt 及自定义隧道/桥接）为接口与路由标签分配清晰配色，区分物理链路与虚拟动态/VLAN 接口，未连接或停用保持中性灰。
- **原生页面统一排版**：覆盖网络接口、无线射频与 SSID、防火墙（含 nftables）、实时流量图表、系统与内核日志、进程、软件包（APK）、备份升级、SSH 密钥及计划任务等常用页面，并支持将纯文本字段说明自动收纳为 `?` 帮助气泡。

### 4. 轻量与兼容

- **按路由按需加载**：主题仅在对应路由加载所需的页面脚本（概览、图表、网络、系统、服务等），降低空闲页面开销。
- **OpenWrt 25.12 兼容与通用性**：完整保留 `sysauth.ut` 认证扩展接口、原生表单与弹窗契约，不硬编码任何特定机型或私有业务插件。

---

## 安装与编译

### 方式一：GitHub Releases 独立安装包

每次版本构建会在 GitHub Releases 提供架构无关的 `.apk` / `.ipk` 安装包（含主包 `luci-theme-aurora` 与语言包 `luci-i18n-aurora-zh-cn`）及 `SHA256SUMS` 校验文件：

- **OpenWrt 25.12+（`apk`）**：
  ```sh
  apk add --allow-untrusted luci-theme-aurora*.apk luci-i18n-aurora-zh-cn*.apk
  ```
- **OpenWrt 23.05 / 24.10（`opkg`）**：
  ```sh
  opkg install luci-theme-aurora*.ipk luci-i18n-aurora-zh-cn*.ipk
  ```

### 方式二：作为自定义 Feed 引入

在 OpenWrt 源码根目录的 `feeds.conf.default` 中追加：

```text
src-git aurora https://github.com/SundayRX/luci-theme-aurora.git
```

更新并安装 Feed：

```sh
./scripts/feeds update aurora
./scripts/feeds install -a -p aurora
```

### 方式三：直接放置到 `package/` 目录

```sh
git clone --depth=1 https://github.com/SundayRX/luci-theme-aurora.git /tmp/aurora-repo
cp -r /tmp/aurora-repo/luci-theme-aurora package/luci-theme-aurora
```

运行 `make menuconfig` 选中主题后编译：

```text
LuCI --->
  4. Themes --->
    <*> luci-theme-aurora
```

```sh
make package/luci-theme-aurora/compile V=s
```

> **Makefile 构建说明**：默认设置 `CONFIG_LUCI_CSSTIDY:=` 与 `LUCI_MINIFY_UT:=0` 以保留现代 CSS 语法及模板跨版本兼容性，并通过 `conffiles` 保留 `/etc/config/aurora`。如需在锁定 SDK 版本的固件构建中开启 `.ut` 字节码或跳过 `jsmin`，可传入环境变量 `AURORA_UT_BYTECODE=1` 或 `AURORA_PROTECT=1`。

---

## UCI 配置

安装后可在 **系统 → Aurora 外观**（`admin/system/aurora`）配置前 7 项外观参数，也可直接编辑 `/etc/config/aurora` 或在固件默认脚本中预置全部 10 项：

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `mode` | `auto` | `auto`（跟随系统）/ `light` / `dark` |
| `accent` | `indigo` | `indigo` / `cyan` / `emerald` / `violet` / `graphite` / `custom` |
| `custom_accent` | `#4f6ef7` | `accent` 设为 `custom` 时使用的 6 位 HEX 颜色 |
| `sidebar_compact` | `0` | `0`（236px 展开侧栏）/ `1`（68px 紧凑图标栏） |
| `auto_help_bubbles` | `1` | `1`（将纯文本字段说明收纳为 `?` 帮助气泡）/ `0` |
| `command_palette` | `1` | `1`（启用 `Ctrl+K` / `Cmd+K` 快速跳转面板）/ `0` |
| `login_backdrop` | `mesh` | 登录页背景：`mesh` / `grid` / `solid` |
| `brand_title` | `''`（空） | 自定义侧栏与登录页品牌名；留空时读取 `version.distname`（回退 `Aurora`） |
| `commit_id` | `''`（空） | 可选固件提交短号；留空时尝试读取 `/etc/openwrt_release` `DISTRIB_COMMIT_ID` 或 `distrevision` |
| `commit_url` | `''`（空） | 可选固件提交链接模板（支持 `{commit}` 或 `%s` 占位符，或读取 `DISTRIB_COMMIT_URL`） |

---

## 共享插件组件库

`aurora/ui-kit`（`apiVersion: 3`）随主题同包安装，提供 **Tier 1 基础原语（20 个方法）** 与 **Tier 2 复合模式（5 个模式）**，并通过 `--uk-*` CSS 变量降级链保证插件在未安装 Aurora 的主题（如 Bootstrap / Argon）下也能正常回退。

### Tier 1 — 基础原语（20 个方法）

| API | 用途 |
| --- | --- |
| `UIKit.ensureStyles()` | 幂等加载 `aurora/ui-kit.css` 样式表 |
| `UIKit.createCard(opts)` | 卡片容器（支持图标 `icon`、标题、副标题、徽章、操作栏、正文、页脚及折叠） |
| `UIKit.createStatusPill(tone, label, opts)` | 状态胶囊（`ok` / `running` / `warn` / `error` / `info` / `idle`，支持 `setState()` 动态更新） |
| `UIKit.createMetricGrid(items, opts)` | 1~4 列自适应指标卡片网格 |
| `UIKit.createKeyValueList(rows, opts)` | 键值信息列表（1~2 列、`align: 'between'`、副标题 `sub`、等宽值、可选一键复制） |
| `UIKit.createActionBar(actions, opts)` | 主 / 次 / 危险操作按钮条 |
| `UIKit.createInlineAction(item)` | 构造单个表格内联按钮或链接（`<a>` / `<button>` / `is-pill`） |
| `UIKit.createInlineActions(items, opts)` | 表格单元格内联操作组（支持 `.addAction()` 动态追加） |
| `UIKit.createNotice(message, opts)` | 内联提示条（`info` / `ok` / `warn` / `error`，支持 `setMessage()`、`compact`、`accentBorder`） |
| `UIKit.createSplitGrid(panels, opts)` | 响应式双栏 / 多栏布局容器 |
| `UIKit.createFormField(opts)` | 统一标签、控件与说明的表单字段外壳 |
| `UIKit.createInlineInputRow(input, actions, opts)` | 输入框与同行操作按钮容器（窄屏自动折行） |
| `UIKit.createSearchSelect(opts)` | 可搜索下拉选择器（支持前缀图标、次级说明、数量统计、键盘与外部点击收起） |
| `UIKit.createStatusBar(opts)` | 带状态圆点的横幅条及右侧等宽时间戳/元信息（支持 `setStatus()`） |
| `UIKit.createTagList(items, opts)` | 标签与等宽地址胶囊列表 |
| `UIKit.createDisclosure(opts)` | 基于原生 `<details>` 的折叠详情区块 |
| `UIKit.createMasterDetail(opts)` | 通用双栏主从列表视图 |
| `UIKit.createEmptyState(opts)` | 空白状态占位组件（可选操作按钮） |
| `UIKit.createHelpBadge(opts)` | 圆形 `?` 帮助气泡（自动避让视口边缘） |
| `UIKit.showToast(message, tone, durationMs)` | 底部轻量状态提示（`info` / `ok` / `warn` / `err`） |

### Tier 2 — 复合模式（5 个模式）

| API | 用途 |
| --- | --- |
| `UIKit.renderStatusHero(opts)` | 组合状态胶囊、操作按钮、状态条与 KPI 指标的总览卡 |
| `UIKit.renderStepWorkflow(opts)` | 可折叠双栏步骤时间线、进度条与结果底栏 |
| `UIKit.renderQrGallery(items, opts)` | 多列白底二维码展示网格（支持 HTTP 环境与安全上下文一键复制） |
| `UIKit.openQrModal(opts)` | 二维码弹窗（支持加载态、错误态、异步更新及焦点管理） |
| `UIKit.createTagFilterOption(form, config)` | 基于 `form.Value.extend` 的 1~4 列标签筛选矩阵 |

### 插件按需接入示例

支持跨主题分发的插件可在 `load()` 中可选探测 `aurora.ui-kit`，在已安装 Aurora 时启用组件库，未安装时回退标准 LuCI 控件：

```js
'use strict';
'require view';
'require form';

return view.extend({
	load: function () {
		return L.resolveDefault(L.require('aurora.ui-kit'), null);
	},

	render: function (UIKit) {
		if (UIKit && Number(UIKit.apiVersion) >= 3) {
			UIKit.ensureStyles();

			var hero = UIKit.renderStatusHero({
				status: 'ok',
				statusLabel: _('Running'),
				title: _('My LuCI Service'),
				subtitle: _('Powered by aurora/ui-kit'),
				actions: [
					{
						label: _('Run Now'),
						primary: true,
						onClick: function () {
							UIKit.showToast(_('Task triggered'), 'ok');
						}
					}
				],
				kpis: [
					{ label: _('Total'), value: 128, unit: _('items') },
					{ label: _('Published'), value: 38, accent: true, badge: '-70%' }
				]
			});

			return E('div', {}, [ hero ]);
		}

		// 未安装 Aurora 时回退标准 LuCI 结构
		return E('div', { 'class': 'cbi-section' }, [ _('My LuCI Service') ]);
	}
});
```

---

## 固件与插件集成

下游固件发行版或第三方插件无需修改主题源码，即可通过标准扩展接口完成集成：

- **固件默认预设与概览卡片**：通过固件自身的 `etc/uci-defaults/` 脚本写入 `/etc/config/aurora` 默认选项（主题升级时由 `conffiles` 自动保留）；通过 LuCI 标准的 `view/status/include/*.js` 注入概览卡片，主题会自动应用对应的圆角与表格样式。
- **顶栏快捷入口约定**：插件可将快捷入口元数据写入 `sessionStorage['aurora.topbar.shortcuts.v1']`（支持 `id`、`h`、`t`、`d`、`l`、`o`、`i` 字段，最多 8 项，由主题校验安全路径、语言与菜单可见性并使用 `createElementNS` 渲染为 `.au-topbar-shortcut` 按钮）；视图加载后可就地接管事件绑定，用户登出时缓存由主题自动清理。
- **浅色底面保护**：在暗色模式下仍需保持白底显示的特定区域（例如二维码、画布或第三方插件嵌入块）可添加 `data-au-surface="light"`；弹窗底部使用 `.au-action-bar:last-child` 时会自动适配底栏间距与分隔线。

---

## 仓库结构

```text
.
├── luci-theme-aurora/                  # OpenWrt 独立软件包（可直接作为 Feed 或拷入 package/）
│   ├── Makefile                        # PKG_NAME:=luci-theme-aurora, LUCI_DEPENDS:=+luci-base
│   ├── LICENSE                         # Apache-2.0 License
│   ├── README.md                       # 包内英文说明（供 OpenWrt Feed / SDK 使用）
│   ├── ucode/template/themes/aurora/   # LuCI ucode 模板（页面框架、导航与登录页）
│   ├── htdocs/luci-static/
│   │   ├── aurora/                     # cascade.css, login.css, pages/*.css, img/aurora.svg
│   │   └── resources/                  # menu-aurora.js, aurora-enhance.js, aurora-overview.js,
│   │                                   # aurora-graphs.js, aurora-network.js, aurora-status.js,
│   │                                   # aurora-system.js, aurora-services.js, aurora-sshkeys.js,
│   │                                   # view/aurora-config.js, aurora/ui-kit.{js,css}
│   ├── root/                           # /etc/config/aurora, uci-defaults, menu.d, acl.d
│   ├── po/                             # aurora.pot + zh_Hans/aurora.po
│   └── tests/                          # verify_aurora.mjs, sandbox.html, sandbox-login.html
├── docs/
│   ├── assets/                         # brand-{light,dark}.svg（README 双主题品牌标题）
│   └── screenshots/                    # README 界面预览截图
└── .github/workflows/
    ├── verify.yml                      # CI 自动化校验与 Unix LF 检查
    └── release-package.yml             # 官方 OpenWrt 24.10 / 25.12 SDK .ipk + .apk 构建与发布
```

---

## 本地校验与沙盒预览

运行静态规则、Node VM 模块检查与换行/BOM 校验：

```sh
node luci-theme-aurora/tests/verify_aurora.mjs
```

如需同时运行与 GitHub Actions CI 一致的无头浏览器多视口页面测试（需本机安装 Chrome / Chromium / Edge）：

```sh
AURORA_REQUIRE_BROWSER=1 node luci-theme-aurora/tests/verify_aurora.mjs
```

如需在浏览器中本地预览实际样式与交互脚本，可在仓库根目录启动静态服务并访问沙盒页面：

```sh
python3 -m http.server 8765
```

- 主应用沙盒：`http://127.0.0.1:8765/luci-theme-aurora/tests/sandbox.html`
- 登录页沙盒：`http://127.0.0.1:8765/luci-theme-aurora/tests/sandbox-login.html`

---

## 开源协议

Copyright 2026 SundayRX — 本项目采用 [Apache License 2.0](LICENSE)（`Apache-2.0`）开源协议分发。
