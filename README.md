<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/aurora-banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/aurora-banner-light.svg" />
  <img src=".github/assets/aurora-banner-light.svg" alt="Aurora — Illuminating The Network" width="840" />
</picture>

<p>
  <strong>极净通透的现代 OpenWrt LuCI 主题与插件组件库</strong><br />
  <sub>Crisp, Zero-FOUC Modern Theme &amp; Decoupled UI Kit for OpenWrt LuCI</sub>
</p>

<p>
  <img src="https://img.shields.io/badge/Version-v1.7.0-4f6ef7?style=flat-square" alt="Version v1.7.0" />
  <img src="https://img.shields.io/badge/OpenWrt-23.05%20%7C%2024.10%20%7C%2025.12%2B-0284c7?style=flat-square" alt="OpenWrt 23.05 | 24.10 | 25.12+" />
  <img src="https://img.shields.io/badge/UI--Kit-v3-7c3aed?style=flat-square" alt="UI-Kit v3" />
  <img src="https://img.shields.io/badge/Depends-%2Bluci--base-334155?style=flat-square" alt="Depends +luci-base" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-10b981?style=flat-square" alt="License Apache-2.0" />
</p>

<p>
  <a href="#核心特性">核心特性</a> ·
  <a href="#快速安装与编译">快速安装</a> ·
  <a href="#uci-配置参考">UCI 配置</a> ·
  <a href="#共享插件组件库">UI-Kit v3</a> ·
  <a href="#固件集成与扩展契约">扩展契约</a> ·
  <a href="#本地验证与离线沙盒">本地验证</a>
</p>

</div>

---

**Aurora** 是一套面向 **OpenWrt 23.05 / 24.10 / 25.12+（`ucode` LuCI）** 的现代极简主题与解耦共享组件库，融合 **Linear × Apple Settings** 视觉语言，追求零外部依赖、零首屏闪烁、跨设备形态自适应与单包公共核心架构。

## 设计理念一览

| 维度 | 设计与实现原则 |
| --- | --- |
| **零外部依赖 · 轻量常驻** | 单包仅依赖 `+luci-base`，零外部 CDN、零图片背景、零后台守护进程，概览/图表/原生页增强脚本均按路由按需加载 |
| **零首屏闪烁 · 0ms 预水合** | 样式表绘制前同步注入明暗主题与侧栏密度；`header.ut` 首帧同步预水合导航树、顶栏快捷入口与自动刷新占位，消除跨页闪烁 |
| **全设备中性 · 硬件自适应** | 原生适配无线路由器、纯有线网关与光口 PON/SFP 设备，零特定机型与私有业务硬编码 |
| **单包公共核心 + 解耦 UI-Kit** | 内置 `aurora/ui-kit` v3，借助 `--uk-*` CSS 变量降级链让独立分发插件在 Aurora / Argon / Bootstrap 下皆可整洁运行 |

---

## 核心特性

### 1. 视觉语言与零首屏闪烁

- **Zero-FOUC 明暗双色与高对比推导**：
  - 浅色画布 `#f6f7f9` / 卡片 `#ffffff`；深邃石板暗色 `#0b0e14` / 侧栏 `#0e121a` / 卡片 `#131823` / 次级层 `#181f2e`，数据指标统一 `tabular-nums`。
  - 内置 5 套精选强调色（`indigo` / `cyan` / `emerald` / `violet` / `graphite`）及自定义 6 位 HEX 强调色；服务端 `head.ut` 与客户端配置页同步执行 WCAG AA 对比度计算，并结合浏览器 `color-mix()` 实现零路由器 CPU 计算的色彩派生。
- **渐进增强现代几何与圆角保护**：
  - 显式将现代 `corner-shape: superellipse(1.6)` 仅作用域限定于 Aurora 自身容器，所有主题内及第三方插件的 `50%` 正圆徽章/加载环与 `999px` 胶囊均显式锁定 `corner-shape: round`，防止椭圆化畸变。
- **0 KB 纯 CSS 登录页与实时预览配置页**：
  - 登录页支持 `mesh`（极光渐变网格）、`grid`（细网格）与 `solid`（纯净画布）三种纯 CSS 零图片背景。
  - 提供「**系统 → Aurora 外观**」交互设置页（100% 简体中文翻译，136 条完整词条），所有视觉选项均支持即时实时预览与标准 UCI 持久化。

### 2. 现代 App Shell 与 0ms 跨页体验

- **Linear 分组图标侧栏**：
  - 桌面端支持 `236px` 展开态与 `68px` 紧凑图标栏平滑切换，提供分组标题、3px 左侧强调竖条、分组折展与菜单即时筛选，内置覆盖向导、光口、负载均衡、媒体同步等通用线性 SVG 图标。
- **零额外 RPC 多传感器热力遥测**：
  - 侧栏底部状态芯片零额外 RPC 自动同步运行状态、运行时长与硬件无关多传感器温度，统一展示 `CPU`、`PON` / `SFP` 光模块商用温控（`0~70°C` 分级）、活跃 `2.4G` / `5G` 射频温度及 4 档温控变色徽章。
- **毛玻璃粘滞顶栏与 0ms 同步预水合**：
  - 集成实时面包屑、`Ctrl+K` / `Cmd+K` 全局命令跳转面板、原生 `#indicators`、三态外观快切（直写 `aurora` UCI）及动态避让型返回顶部按钮。
  - `header.ut` 通过 `sessionStorage` 在首帧同步完成三级预水合——左侧导航（`aurora.nav.cache.v1`）、顶栏插件快捷入口（`aurora.topbar.shortcuts.v1`）与自动刷新指示占位（`aurora.topbar.pollpages.v1`），彻底消除跨页切换重排与闪烁。
- **移动端优先响应式**：
  - 针对 `<= 960px` / `<= 640px` 视口提供侧滑导航抽屉、首屏 2×2 紧凑 KPI 网格、自适应页签排列与智能卡片化宽表格。

### 3. 概览仪表板与全站 Bento 化重塑

- **4-KPI Bento 概览与自适应物理网口（`aurora-overview.js`）**：
  - 零额外 RPC 解析原生概览 DOM，桌面端自动整合系统双列网格、内存/存储并排卡与无线客户端联动；遇到无射频的纯有线或纯光口设备时优雅跳过无线区块，零错乱留白。
  - 物理网口升级为含发送/接收语义提示的横向胶囊卡，内置基于 `ResizeObserver` 的 `fitPortNetPills` 自适应 2 行成员徽标排版与 `+X` 溢出角标，并挂载外置于 `body` 的悬浮详情卡（含子设备徽标，永不被滚动容器或粘滞顶栏裁切），同时 100% 保留 OpenWrt 25.12 原生折叠标题。
- **全站语义色彩与形态标识系统**：
  - 按网络家族与接口角色自动映射语义色：内网 LAN 翠绿、外网 WAN / 业务隧道语义色、光口 `PON` / `SFP` 冰青、`Modem` / `ONT` / `Mgmt` 琥珀，未插线或停用状态独占静默灰。
  - 自动区分虚拟动态接口（柔彩虚线边框）与标准 VLAN 子接口，自动拆解 `<dev>.<VID>`、`pon0.<VID>` 及 `sfp*` 复合徽标，并在概览、接口、设备、无线、防火墙、路由与 DHCP 租约间联动。
- **全站原生页面统一重塑**：
  - 全局分段胶囊选项卡（`ul.cbi-tabmenu`，多页签自动完整展开不裁切）与多选项卡编辑弹窗优化；
  - `网络 → 接口` 2 列 Bento 接口卡片（自动解析桥接下挂物理端口/无线成员）与色彩联动设备表；
  - `网络 → 无线` 硬件射频大卡、SSID 子卡网格与 4 档 RSSI 信号条；
  - `网络 → 防火墙`、`状态 → 防火墙 (nftables)`、`状态 → 实时信息`（`aurora-graphs.js` 图表自适应）、`状态 → 系统与内核日志`（暗调终端日志框 + 一键复制）、`状态 → 路由 / 进程 / 信道分析`，以及 `系统` 下的启动项、软件包 (APK)、备份与升级、SSH 密钥增强（`aurora-sshkeys.js`）、重启、计划任务、LED 与挂载点统一 Bento 布局。

### 4. OpenWrt 25.12 兼容与交互细节

- **全站自动 `?` 帮助气泡引擎**：可在外观设置页一键开关，自动将标准 `.cbi-value-description` 纯文本说明（含内联 `<code>`）收敛为标题旁圆形 `?` 弹出气泡，智能跳过含链接、输入控件或告警的说明并自动防视口裁切。
- **OpenWrt 25.12 核心契约完整适配**：
  - `sysauth.ut` 完整保留 `auth_plugin`、`auth_message`、`auth_fields`、`auth_html`、`auth_assets` 扩展认证契约；
  - 兼容 25.12 `ui.js` `UIDropdown` 视口空间判定与上下翻转（`patchDropdownViewportFlip`），不破坏原生存留的 `transitionend` 键盘焦点回调；
  - 统一规整发行版版本显示（`footer.ut` / `sysauth.ut` 自动规整 `-SNAPSHOT` 与 `r0-<hash>` 为 `<dist> <ver>~<commit7>`）；
  - 提供低权重 `:where(#modal_overlay) > .modal` 弹窗契约（不压扁第三方宽弹窗）、`.au-action-bar:last-child` 弹窗底栏自动分隔线回退，以及原生语义 CSS 变量与 `[data-au-surface="light"]` 暗色保白契约。

---

## 快速安装与编译

### 方式一：GitHub Releases 预编译独立安装包（推荐）

每次版本发布流水线均会输出通用 `all` 架构产物（含主题主包 `luci-theme-aurora`、简体中文语言包 `luci-i18n-aurora-zh-cn` 与 `SHA256SUMS`）：

- **OpenWrt 25.12+（`apk`）**：
  ```sh
  apk add --allow-untrusted luci-theme-aurora*.apk luci-i18n-aurora-zh-cn*.apk
  ```
- **OpenWrt 23.05 / 24.10（`opkg`）**：
  ```sh
  opkg install luci-theme-aurora*.ipk luci-i18n-aurora-zh-cn*.ipk
  ```

### 方式二：作为自定义 Feed 引入（推荐源码联编）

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

运行 `make menuconfig` 选中主题并编译：

```text
LuCI --->
  4. Themes --->
    <*> luci-theme-aurora
```

```sh
make package/luci-theme-aurora/compile V=s
```

> **Makefile 构建规范**：默认设置 `CONFIG_LUCI_CSSTIDY:=`（保留 `color-mix()` 等现代 CSS）与 `LUCI_MINIFY_UT:=0`（确保 `.ut` 模板跨 OpenWrt 发行版本可移植），并在 `conffiles` 中保护 `/etc/config/aurora`。若 SDK 版本严格锁定且需开启 `.ut` 字节码或跳过旧版 `jsmin`，可在编译时传入可选环境变量 `AURORA_UT_BYTECODE=1` 或 `AURORA_PROTECT=1`。

---

## UCI 配置参考

安装后可在 LuCI 后台 **系统 → Aurora 外观**（`admin/system/aurora`）实时预览与保存前 7 项视觉配置，也可直接通过 UCI 或固件默认脚本配置 `/etc/config/aurora` 全部 10 项：

| 选项 | 默认值 | 可选值与说明 |
| --- | --- | --- |
| `mode` | `auto` | `auto`（跟随系统）/ `light` / `dark` |
| `accent` | `indigo` | `indigo` / `cyan` / `emerald` / `violet` / `graphite` / `custom` |
| `custom_accent` | `#4f6ef7` | 当 `accent='custom'` 时生效的 6 位 HEX 色值 |
| `sidebar_compact` | `0` | `0`（236px 展开侧栏）/ `1`（68px 紧凑图标栏） |
| `auto_help_bubbles` | `1` | `1`（启用全站自动 `?` 帮助气泡）/ `0` |
| `command_palette` | `1` | `1`（启用 `Ctrl+K` / `Cmd+K` 全局命令面板）/ `0` |
| `login_backdrop` | `mesh` | `mesh`（极光渐变网格）/ `grid`（建筑细网格）/ `solid`（纯净画布） |
| `brand_title` | `''`（空） | 侧栏与登录页品牌名称；留空时自动读取系统 `version.distname`（回退 `Aurora`） |
| `commit_id` | `''`（空） | 可选固件短提交号；留空时回退读取 `/etc/openwrt_release` `DISTRIB_COMMIT_ID` 或 `distrevision` |
| `commit_url` | `''`（空） | 可选固件提交链接模板（支持 `{commit}` 或 `%s` 占位符，或读取 `DISTRIB_COMMIT_URL`） |

---

## 共享插件组件库

`aurora/ui-kit`（`apiVersion: 3`）随 `luci-theme-aurora` 同包分发，内部按 **Tier 1 基础原语（20 个方法）** 与 **Tier 2 高阶复合模式（5 个模式）** 组织，并借助 `--uk-*` CSS 变量降级链实现完全主题解耦。

### Tier 1 — 基础原语（20 个方法）

| API | 用途 |
| --- | --- |
| `UIKit.ensureStyles()` | 幂等注入 `aurora/ui-kit.css` 样式表 |
| `UIKit.createCard(opts)` | 通用 Bento 卡片容器（支持 `icon`、标题、副标题、徽章、操作栏、正文、页脚、可折叠） |
| `UIKit.createStatusPill(tone, label, opts)` | 语义状态胶囊（`ok` / `running` / `warn` / `error` / `info` / `idle`，支持 `setState()` 动态更新与脉冲） |
| `UIKit.createMetricGrid(items, opts)` | 自适应 1~4 列 KPI / 遥测指标卡片网格（`tabular-nums`） |
| `UIKit.createKeyValueList(rows, opts)` | 对齐键值信息列表（1~2 列、`align: 'between'`、副标题 `sub`、等宽字体、可选一键复制） |
| `UIKit.createActionBar(actions, opts)` | 统一主 / 次 / 危险操作按钮条 |
| `UIKit.createInlineAction(item)` | 构造单个表格内联按钮或链接元素（支持 `<a>` / `<button>` / `is-pill`） |
| `UIKit.createInlineActions(items, opts)` | 表格单元格内联操作组（支持 `.addAction()` 异步追加与响应式对齐） |
| `UIKit.createNotice(message, opts)` | 语义内联提示条（`info` / `ok` / `warn` / `error`，支持 `setMessage()`、`compact`、`accentBorder`） |
| `UIKit.createSplitGrid(panels, opts)` | 自适应响应式双栏 / 多栏分栏布局 |
| `UIKit.createFormField(opts)` | 统一标签、控件与说明文字的表单字段壳 |
| `UIKit.createInlineInputRow(input, actions, opts)` | 输入框 + 同行操作按钮容器（移动端自动折行） |
| `UIKit.createSearchSelect(opts)` | 明暗自适配可搜索下拉选择器（前置图标、次级说明、数量计数、键盘与外部点击收起） |
| `UIKit.createStatusBar(opts)` | 语义状态圆点横幅条 + 右侧等宽时间戳 / 元信息（支持 `setStatus()`） |
| `UIKit.createTagList(items, opts)` | 自适应胶囊 / 等宽地址标签列表 |
| `UIKit.createDisclosure(opts)` | 原生无障碍 `<details>` 折叠详情块 |
| `UIKit.createMasterDetail(opts)` | 通用双栏主从视图（适用于节点列表、容器、任务、Peer 详情等） |
| `UIKit.createEmptyState(opts)` | 清爽空白态占位组件（可选引导操作按钮） |
| `UIKit.createHelpBadge(opts)` | 圆形 `?` 帮助气泡，支持视口边缘自动翻转 |
| `UIKit.showToast(message, tone, durationMs)` | 轻量非阻塞底部状态提示（`info` / `ok` / `warn` / `err`） |

### Tier 2 — 高阶复合模式（5 个模式）

| API | 用途 |
| --- | --- |
| `UIKit.renderStatusHero(opts)` | 语义状态胶囊、主/次操作按钮、状态提示条与 KPI 漏斗总览卡 |
| `UIKit.renderStepWorkflow(opts)` | 可折叠双栏步骤时间线、进度条与交付结果底栏 |
| `UIKit.renderQrGallery(items, opts)` | 自适应多列居中白底二维码展示网格（支持 HTTP 与安全上下文兼容一键复制） |
| `UIKit.openQrModal(opts)` | 完整生命周期二维码弹窗（加载态 / 错误态 / 异步填充、ESC 与 Tab 焦点闭环、焦点恢复） |
| `UIKit.createTagFilterOption(form, config)` | 基于 `form.Value.extend` 的 1~4 列可定制胶囊 Tag 筛选矩阵 |

### 插件双模按需接入示例

支持跨主题分发的独立插件应在 `load()` 中可选探测 `aurora.ui-kit`，在已安装 Aurora 的固件中启用原生组件，在未安装时优雅回退为标准 LuCI 控件：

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

		// 未安装 Aurora 时优雅回退标准 LuCI 结构
		return E('div', { 'class': 'cbi-section' }, [ _('My LuCI Service') ]);
	}
});
```

---

## 固件集成与扩展契约

下游 OpenWrt 固件与第三方插件可直接锁定本仓库公共核心包，无需修改主题源码即可完成各自扩展：

- **分层解耦扩展边界**：
  - 固件默认外观与品牌注入：通过固件自身 `etc/uci-defaults/` 写入 `/etc/config/aurora` 选项（升级时由 `conffiles` 自动保留）；
  - 概览首页硬件/业务卡片：通过 LuCI 标准扩展目录 `view/status/include/*.js` 注入 `.cbi-section` 卡片，主题自动施加统一圆角、表格与徽标适配。
- **0ms 顶栏快捷入口与轮询占位预水合契约**：
  - **快捷入口缓存 (`sessionStorage['aurora.topbar.shortcuts.v1']`)**：插件可写入对象数组（字段 `id`, `h` 站内相对路径, `t` 标题, `d` 页面标识, `l` 语言, `o` 排序权重, `i` SVG 图形；最多渲染 8 项，内置语言与菜单权限校验）。`header.ut` 首帧通过白名单 `createElementNS` SVG 构建器（零 `innerHTML` 防 XSS）在 `#au-cmd-trigger` 前同步插入 `.au-topbar-shortcut` 节点（带 `data-au-prehydrated="1"`，`<= 900px` 自动收束为纯图标按钮）。插件视图加载后原地接管绑定逻辑，用户登出时主题自动清理对应缓存。
  - **轮询状态占位 (`aurora.topbar.pollpages.v1`)**：结合 OpenWrt 25.12 轮询页面默认白名单与会话学习机制首帧渲染 `[data-au-poll-ghost]` 占位并在 `poll-start` / `poll-stop` / `luci-loaded` 时自动交接清理，避免顶栏布局抖动。
- **通用视觉与弹窗契约**：
  - 需要在暗色模式下保持浅色白底的区域（如二维码、特定卡片）可标记 `data-au-surface="light"`；
  - 弹窗底部使用 `.au-action-bar:last-child` 时自动获得规范内边距与上分隔线回退；`:where(#modal_overlay) > .modal` 低权重契约保持第三方自定义宽弹窗原有尺寸与行为。

---

## 仓库结构

```text
.
├── luci-theme-aurora/                  # OpenWrt 独立软件包（可直接作为 Feed 或拷入 package/）
│   ├── Makefile                        # PKG_NAME:=luci-theme-aurora, LUCI_DEPENDS:=+luci-base
│   ├── LICENSE                         # Apache-2.0 License
│   ├── README.md                       # 包内英文说明（供 OpenWrt Feed / SDK 索引使用）
│   ├── ucode/template/themes/aurora/   # LuCI ucode 模板（App Shell / 0ms 预水合 / 25.12 登录与页脚）
│   ├── htdocs/luci-static/
│   │   ├── aurora/                     # cascade.css, login.css, pages/*.css, img/aurora.svg
│   │   └── resources/                  # menu-aurora.js, aurora-enhance.js, aurora-overview.js,
│   │                                   # aurora-graphs.js, aurora-network.js, aurora-status.js,
│   │                                   # aurora-system.js, aurora-services.js, aurora-sshkeys.js,
│   │                                   # view/aurora-config.js, aurora/ui-kit.{js,css}
│   ├── root/                           # /etc/config/aurora, uci-defaults, menu.d, acl.d
│   ├── po/                             # aurora.pot + zh_Hans/aurora.po (136 msgids, 100% 覆盖)
│   └── tests/                          # verify_aurora.mjs, sandbox.html, sandbox-login.html
└── .github/
    ├── assets/                         # aurora-banner-{light,dark}.svg（README 双主题品牌横幅）
    └── workflows/
        ├── verify.yml                  # CI 自动化全量校验、Browser E2E 与 Unix LF 检查
        └── release-package.yml         # 官方 OpenWrt 24.10 / 25.12 SDK .ipk + .apk 构建发布流水线
```

---

## 本地验证与离线沙盒

运行基础静态契约、Node VM 全模块实例化与换行/BOM 检查（零第三方依赖）：

```sh
node luci-theme-aurora/tests/verify_aurora.mjs
```

如需运行与 GitHub Actions CI 一致的无头浏览器多视口真实 DOM / CSS / `corner-shape` 实测（需本机安装 Chrome / Chromium / Edge）：

```sh
AURORA_REQUIRE_BROWSER=1 node luci-theme-aurora/tests/verify_aurora.mjs
```

如需在浏览器中直接视觉调试真实的 `cascade.css`、`login.css`、`ui-kit.css`、`menu-aurora.js`、`aurora-enhance.js` 与 `aurora/ui-kit.js`，可在仓库根目录启动任意静态文件服务后访问内置双沙盒：

```sh
python3 -m http.server 8765
```

- 主应用多场景沙盒：`http://127.0.0.1:8765/luci-theme-aurora/tests/sandbox.html`
- 登录页沙盒：`http://127.0.0.1:8765/luci-theme-aurora/tests/sandbox-login.html`

---

## 开源协议

Copyright 2026 SundayRX — 本项目采用 [Apache License 2.0](LICENSE)（`Apache-2.0`）开源协议分发，欢迎独立打包、集成与分发，请保留版权与许可证声明。
