# luci-theme-aurora

**Aurora** 是一套面向 **OpenWrt 23.05 / 24.10 / 25.12+（`ucode` LuCI）** 的现代极简主题与共享插件 UI 组件库，融合 **Linear × Apple Settings** 视觉语言，追求极致通透、极简轻量、零外部依赖与完全通用解耦架构。

> A modern, ultra-lightweight OpenWrt LuCI (`ucode`) theme and decoupled shared plugin UI component library (`aurora/ui-kit`) inspired by **Linear × Apple Settings** — zero external CDN, zero build chain, ~63.6 KiB per-page gzipped core load (~164.7 KiB theme-only / ~190.7 KiB full package incl. 24-API `aurora/ui-kit` v3; APK/firmware footprint measured separately).

---

## 核心特性 / Highlights

### 核心模块一：全站 LuCI 现代主题引擎（Theme Engine）

- **极致轻量与路由器低开销**：单包一体化 `luci-theme-aurora`（`v1.7.0`），仅依赖 `+luci-base`，零外部 CDN、零图片背景（纯 CSS 0 KB 极光网格/纯色登录页）、零后台守护进程与额外 RPC 轮询；静态资源逐文件 gzip 汇总：单页核心资源 **~63.6 KiB**（最重单页路由 **~87.0 KiB**、纯主题全部资源 **~164.7 KiB**、含 24-API `aurora/ui-kit` v3 全包共 **~190.7 KiB**，APK 与固件占用另行测量），概览/图表/原生页增强/SSH 密钥脚本均按页面按需加载。
- **零首屏闪烁（Zero-FOUC）明暗双色与 60fps 微动效**：
  - 浅色画布 `#f6f7f9` / 卡片 `#ffffff`；深邃石板暗色 `#0b0e14` / 侧栏 `#0e121a` / 卡片 `#131823` / 次级层 `#181f2e`。
  - 5 套精选强调色（`indigo` / `cyan` / `emerald` / `violet` / `graphite`）+ 自定义 6 位 HEX 强调色；数据指标统一 `tabular-nums`；基于浏览器端原生 `color-mix()` 实现零路由器 CPU 计算的色彩派生；全部微动效严格遵循 `prefers-reduced-motion`。
- **Linear 分组图标侧栏与现代 App Shell**：
  - 桌面端 236px / 68px 可折叠侧栏，升级为 **Linear 分组标签 + 全子路由线性 SVG 图标 + 3px 左侧强调竖条 + 平滑分组折展**，底部状态芯片零额外 RPC 自动同步温度与内核/运行时长；顶栏毛玻璃粘滞导航、实时面包屑、原生 `#indicators`、**三态外观快切（浅色 / 暗色 / 跟随系统，直接安全持久化至 `aurora` UCI）**与动态避让型返回顶部微按钮。
  - **`Ctrl+K` / `Cmd+K` 全局命令跳转面板**：动态索引真实 LuCI 菜单树，内置分类图标与快捷主题/侧栏动作，键盘直达任意配置页。
  - 移动端（`<= 960px` / `<= 640px`）侧滑抽屉、首屏 2×2 紧凑概览 KPI 网格、2×2 紧凑页签网格（`<= 4` 个页签，5~12+ 页签自动优雅排布）、自动换行顶栏与智能卡片化表格。
- **突破 LuCI 原生布局束缚的零损美学升级**：
  - **4-KPI Bento 概览仪表板与横向胶囊网口**（`aurora-overview.js`）：零额外 RPC 实时解析原生概览 DOM，自动合成设备副标题、4 张 Bento 指标卡与 4 档温控变色徽章（`<45°C` 冰蓝 / `45~59.9°C` 翠绿 / `60~74.9°C` 琥珀 / `>=75°C` 警示红，并跨页同步至左下角状态芯片）；桌面端将「系统」收束为 2 列紧凑网格、「内存 + 存储」双栏并排、原生网口升级为含「发送 TX / 接收 RX」中文提示的横向胶囊卡，深度美化「网络」「无线」与「已分配的 DHCP 租约」，100% 保留全部原生信息与 25.12 可折叠标题。
  - **全站「颜色看家族 × 形态看状态」双维接口色彩标识系统与零 RPC 跨区联动（`v1.4.0`）**：
    - **颜色 = 网络家族归属**：外网 WAN 家族（`wan` / `wan6` / `wan_6` / `pppoe-wan`）承接 LuCI 经典心智采用**柔珊瑚粉（`coral`）**（与高饱和警示红严格区分）、内网 LAN 家族**翠玉绿**、无线频段 **2.4G 琥珀金 / 5G 极光靛蓝 / 6G 星云紫**、独立业务接口独立语义色（`IPTV` 青碧色 / `VPN` 冰川青 / `Guest` 暖橙 / 自定义名确定性哈希），**静默灰专属物理未插线 / 停用状态**；
    - **形态 = 实体 / 虚拟动态 / VLAN / 断链**：自动识别 `虚拟动态接口`（如 `wan_6`）继承父家族色并以**柔彩虚线边框 + `虚拟动态` 微标**展示（绝不再发灰误导）；自动拆解 `<设备>.<VID>` 为 **`lan4` + `VLAN 99`** 复合徽标并在设备/路由页继承父设备色；
    - 自动联动 `状态 → 概览`（已链路物理端口、网络、无线、DHCP 租约通过同页 MAC 交叉比对前置 `● LAN` / `● 5G` / `● 2.4G` 微标）、`网络 → 接口 / 设备`、`网络 → 无线`、`网络 → 防火墙` 与 `状态 → 路由`。
  - **摒弃 LuCI 旧表格的全站 Bento 页面与多选项卡重塑（`v1.3.0` ~ `v1.4.0`）**：
    - **全局分段胶囊选项卡条 (`ul.cbi-tabmenu`)** 与 **多选项卡 CBI 编辑弹窗**：统一全站所有二级子页与双区弹窗的交互层级，`>= 7` 个页签（如 12 页签 `DNS`）自动多行完整展开零裁切，修复弹窗内 `.cbi-checkbox` 苹果开关尺寸冲突；
    - **`网络 → 接口`（全 3 子页）**：2 列 Bento 接口卡片网格（醒目 `13px` 加粗设备徽标 `pppoe-wan` / `br-lan` + 自动解析桥接下挂物理端口/无线成员徽标条 `lan1` / `lan2` / `phy0-ap0` / `phy1-ap0`）+ 色彩联动设备表 + 全局网络选项；
    - **`网络 → 无线`**：硬件射频大卡 + 自适应 0~N 个 SSID Bento 子卡网格（启禁用一目了然）+ 4 档 RSSI 信号条与站点频段色标；
    - **`网络 → 防火墙` / `状态 → 防火墙 (nftables)` / `状态 → 实时信息` / `状态 → 系统与内核日志` / `状态 → 路由` / `状态 → 进程` / `状态 → 信道分析`**：接口色区域徽标、nftables 策略色边与语义裁决色、实时流量接口色点页签与活跃连接 `TCP`/`UDP`/`ICMP`/`IPv6` 协议胶囊、暗调终端日志框 + 一键复制、静默分段信号控制 `[挂起 | 关闭 | 强制终止]` 与全表重心对齐；
    - **`系统 → 备份与更新` / `重启` / `启动项` / `软件包 (APK)` / `系统设置` / `管理权` / `挂载点` / `计划任务` / `LED 配置`**：2×2 Bento 操作矩阵 + 全宽配置终端框、图标化 Danger Zone 重启与密码安全卡、Cron 五段速查条、LED 触发器胶囊、挂载容量表、衔接分段服务控制与光学居中 `🔒 版本已固定` 同行徽标。
  - **Apple Settings 视觉外观设置页**（`view/aurora-config.js`）：分段胶囊模式切换、色点强调色板、自定义 HEX 拾色器、侧栏密度与登录背景切换均支持**即时实时预览**与标准 UCI 持久化。
- **OpenWrt 25.12 深度兼容、零私人插件硬编码与低权重高弹性**：
  - 完整对齐 25.12 `ui.js` `UIDropdown` 状态机与**灵活视口空间判定**（下方空间充足时自然向下展开，矮屏或贴底空间不足时自动向上翻转并避开 56px 粘滞顶栏，`patchDropdownViewportFlip`），不破坏原生存留的 `transitionend` 键盘焦点回调。
  - 全面兼容密集行操作表格降噪（启动项/进程/软件包/接口/防火墙）、混合按钮类 `.btn.alert-message` 归一、低权重 `:where(#modal_overlay) > .modal` 弹窗契约（绝不压扁第三方自定义宽弹窗）、实时图表自适应（`aurora-graphs.js`）、SSH 密钥安全操作增强（`aurora-sshkeys.js`）、统计 RRDtool 暗色适配与通用 `[data-au-surface="light"]` 暗色保白契约。
  - 原生桥接 LuCI 核心与主流生态语义 CSS 变量（`--surface-raised`、`--bg-white`、`--border-color`、`--muted-text`、`color-scheme` 等），零特定机型或私人插件硬编码。
- **全站自动 `?` 帮助气泡引擎**：在「系统 → Aurora 外观」中一键开关，自动将标准 `.cbi-value-description` 纯文本说明（含内联 `<code>` 语法）收纳为标题旁圆形 `?` 弹出气泡，智能跳过含链接、控件或告警的说明，自动防视口裁切。
- **完全通用与认证契约兼容**：
  - 严禁硬编码特定机型、网口名或私人业务插件；机型与主机名通过 `ubus.call('system', 'board')` 动态读取。
  - `sysauth.ut` 完整保留 OpenWrt 25.12 LuCI 认证契约（`auth_plugin`、`auth_message`、`auth_fields`、`auth_html`、`auth_assets`）。
- **内置外观配置页与完整中文本地化**：提供「系统 → Aurora 外观」（`/etc/config/aurora`，`conffiles` 持久化保护）与 136/136（100%）简体中文翻译覆盖。

### 核心模块二：内置共享插件组件库（`aurora/ui-kit` v3）

本仓库采用**单包公共核心（Layer 1）一体化架构**：`aurora/ui-kit` v3 与 Theme Engine 同包打包分发（内部按 **Tier 1 基础原语** 与 **Tier 2 高阶复合模式** 组织，不拆独立子包），零特定机型、固件发行版或私有插件耦合。任何 OpenWrt LuCI 插件均可直接按需引入 `'require aurora.ui-kit as UIKit'`，无需耦合主题内部实现；组件内置 CSS 变量降级链，在 Argon / Bootstrap 主题下同样整洁可用（完整主题解耦、零插件私有样式冲突）：

#### Tier 1 — 通用基础原语（自由组合）

| API | 用途 |
| --- | --- |
| `UIKit.ensureStyles()` | 幂等注入 `aurora/ui-kit.css` 样式表 |
| `UIKit.createCard(opts)` | 通用卡片容器（支持图标框 `icon`、标题、副标题、徽章、操作栏、正文、页脚、可折叠） |
| `UIKit.createStatusPill(tone, label, opts)` | 语义状态胶囊（`ok` / `running` / `warn` / `error` / `info` / `idle`，支持 `setState()` 动态更新与脉冲） |
| `UIKit.createMetricGrid(items, opts)` | 自适应 1~4 列 KPI / 遥测指标卡片网格（`tabular-nums`） |
| `UIKit.createKeyValueList(rows, opts)` | 对齐键值信息表（1~2 列、`align: 'between'`、副标题 `sub`、等宽字体、可选一键复制） |
| `UIKit.createActionBar(actions, opts)` | 统一主/次/危险操作按钮条 |
| `UIKit.createInlineAction(item)` / `UIKit.createInlineActions(items, opts)` | 表格单元格内联链接/按钮组（`<a>` / `<button>` / `is-pill`，支持 `.addAction()` 异步追加与移动/桌面对齐） |
| `UIKit.createNotice(message, opts)` | 语义内联提示条（`info` / `ok` / `warn` / `error`，支持 `setMessage()`、`compact`、`accentBorder`） |
| `UIKit.createSplitGrid(panels, opts)` | 自适应响应式双栏/多栏分栏布局 |
| `UIKit.createFormField(opts)` | 统一标签、控件与说明文字的表单字段壳 |
| `UIKit.createInlineInputRow(input, actions, opts)` | 输入框 + 同行操作按钮容器（移动端自动折行） |
| `UIKit.createSearchSelect(opts)` | 明暗自适配可搜索下拉选择器（支持前置图标、次级说明、数量计数、键盘 ESC/外部点击收起） |
| `UIKit.createStatusBar(opts)` | 语义状态圆点横幅条 + 右侧等宽时间戳/元信息（支持 `setStatus()`） |
| `UIKit.createTagList(items, opts)` | 自适应胶囊/等宽地址标签列表 |
| `UIKit.createDisclosure(opts)` | 原生无障碍 `<details>` 折叠详情块 |
| `UIKit.createMasterDetail(opts)` | 通用双栏主从视图（适用于节点列表、容器、任务、Peer 详情等） |
| `UIKit.createEmptyState(opts)` | 清爽空白态占位组件（可选操作按钮） |
| `UIKit.createHelpBadge(opts)` | 圆形 `?` 帮助气泡，支持视口边缘自动翻转 |
| `UIKit.showToast(message, tone, durationMs)` | 轻量非阻塞底部状态提示（`info` / `ok` / `warn` / `err`） |

#### Tier 2 — 高阶复合模式（基于原语拼装，100% 向后兼容）

| API | 用途 |
| --- | --- |
| `UIKit.renderStatusHero(opts)` | 语义状态胶囊、主/次操作按钮、状态提示条与 KPI 漏斗卡片 |
| `UIKit.renderStepWorkflow(opts)` | 可折叠双栏步骤时间线、进度条与交付结果底栏 |
| `UIKit.renderQrGallery(items, opts)` | 1 / 2 / 3 / N 列居中白底二维码展示网格（多行标题、等宽文本 + 安全上下文/HTTP 兼容一键复制） |
| `UIKit.openQrModal(opts)` | 完整生命周期二维码弹窗（加载态 / 校验错误态 / 异步填充、ESC 与 Tab 焦点闭环、焦点恢复） |
| `UIKit.createTagFilterOption(form, config)` | 基于 `form.Value.extend` 的 1~4 列可定制胶囊 Tag 筛选矩阵 |

---

## 仓库结构 / Repository Structure

```text
.
├── luci-theme-aurora/                  # OpenWrt 独立软件包（可直接作为 Feed 或拷入 package/）
│   ├── Makefile                        # PKG_NAME:=luci-theme-aurora, LUCI_DEPENDS:=+luci-base
│   ├── LICENSE                         # Apache-2.0 License
│   ├── README.md                       # 包内简明说明
│   ├── ucode/template/themes/aurora/   # LuCI ucode 模板（App Shell / 防 FOUC / 25.12 登录页）
│   ├── htdocs/luci-static/
│   │   ├── aurora/                     # cascade.css, login.css, pages/*.css, img/aurora.svg
│   │   └── resources/                  # menu-aurora.js, aurora-enhance.js, aurora-overview.js,
│   │                                   # aurora-graphs.js, aurora-network.js, aurora-status.js,
│   │                                   # aurora-system.js, aurora-services.js, aurora-sshkeys.js,
│   │                                   # view/aurora-config.js, aurora/ui-kit.{js,css}
│   ├── root/                           # /etc/config/aurora, uci-defaults, menu.d, acl.d
│   ├── po/                             # aurora.pot + zh_Hans/aurora.po
│   └── tests/                          # verify_aurora.mjs（自动化校验）& sandbox*.html（本地多场景沙盒）
└── .github/workflows/
    ├── verify.yml                      # CI 自动化校验与 Unix LF 检查
    └── release-package.yml             # 官方 OpenWrt SDK 通用 all 架构 .apk + .ipk 构建与发布流水线
```

---

## 独立安装包直装与 Buildroot 编译 / Installation & Buildroot Integration

### 方式零：GitHub Releases 预编译独立安装包（推荐终端用户直接安装）

每次版本 Tag 或手动触发打包流水线均会在 GitHub Releases 输出通用 `all` 架构产物（含中文语言包 `luci-i18n-aurora-zh-cn`）与 `SHA256SUMS`：

- **OpenWrt 25.12+（`apk`）**：
  ```sh
  apk add --allow-untrusted luci-theme-aurora*.apk luci-i18n-aurora-zh-cn*.apk
  ```
- **OpenWrt 23.05 / 24.10（`opkg`）**：
  ```sh
  opkg install luci-theme-aurora*.ipk luci-i18n-aurora-zh-cn*.ipk
  ```

### 方式一：作为自定义 Feed 引入（推荐源码联编）

在 OpenWrt 源码根目录的 `feeds.conf.default` 中追加：

```text
src-git aurora https://github.com/SundayRX/luci-theme-aurora.git
```

更新并安装 Feed：

```sh
./scripts/feeds update aurora
./scripts/feeds install -a -p aurora
```

### 方式二：直接放置到 `package/` 目录

```sh
git clone --depth=1 https://github.com/SundayRX/luci-theme-aurora.git /tmp/aurora-repo
cp -r /tmp/aurora-repo/luci-theme-aurora package/luci-theme-aurora
```

### 选择并编译

运行 `make menuconfig`，选中：

```text
LuCI --->
  4. Themes --->
    <*> luci-theme-aurora
```

单包编译：

```sh
make package/luci-theme-aurora/compile V=s
```

> 打包规范说明：`Makefile` 已针对 OpenWrt 25.12（兼容 APK 与 IPK）对齐：`CONFIG_LUCI_CSSTIDY:=`（保留现代 CSS 如 `color-mix()` 与自定义属性）、`LUCI_MINIFY_UT:=0`（保留跨版本可移植的 `.ut` 模板），并在 `conffiles` 中保留 `/etc/config/aurora`。

---

## UCI 配置参考 / Configuration (`/etc/config/aurora`)

安装后可在 LuCI 后台 **系统 → Aurora 外观** 可视化配置，或直接编辑 `/etc/config/aurora`：

| 选项 | 默认值 | 可选值与说明 |
| --- | --- | --- |
| `mode` | `auto` | `auto`（跟随系统）/ `light` / `dark` |
| `accent` | `indigo` | `indigo` / `cyan` / `emerald` / `violet` / `graphite` / `custom` |
| `custom_accent` | `#4f6ef7` | 当 `accent='custom'` 时生效的 6 位 HEX 色值 |
| `sidebar_compact` | `0` | `0`（236px 展开）/ `1`（68px 紧凑图标栏） |
| `auto_help_bubbles` | `1` | `1`（启用全站自动 `?` 帮助气泡）/ `0` |
| `command_palette` | `1` | `1`（启用 `Ctrl+K` / `Cmd+K` 全局跳转）/ `0` |
| `login_backdrop` | `mesh` | `mesh`（极光渐变网格）/ `grid`（建筑细网格）/ `solid`（纯净画布） |
| `brand_title` | `''`（空） | 侧栏与登录页品牌名；留空时自动读取系统 `version.distname`（回退 `Aurora`） |
| `commit_id` | `''`（空） | 可选固件短提交号；留空时尝试读取 `/etc/openwrt_release` 中 `DISTRIB_COMMIT_ID` 或 `distrevision` |
| `commit_url` | `''`（空） | 可选固件提交跳转链接模板（支持 `{commit}` 或 `%s` 占位符，或读取 `DISTRIB_COMMIT_URL`） |

## 固件集成与分层扩展契约 / Firmware Integration & Layered Extension

下游 OpenWrt 固件可直接锁定本仓库 **Layer 1 公共核心包 `luci-theme-aurora`**，无需修改主题源码即可完成各自硬件/品牌特化（Layer 2）：

- **预设与品牌注入**：通过固件仓自身的 `etc/uci-defaults/` 脚本写入 `/etc/config/aurora` 默认选项（如 `brand_title`、`mode`、`accent` 等）；`luci-theme-aurora` 升级时通过 `conffiles` 自动保留用户配置。
- **概览首页硬件卡片**：通过 LuCI 标准扩展目录 `view/status/include/*.js` 注入 `.cbi-section` 卡片，主题引擎会自动应用统一容器圆角与表格/徽标适配。
- **插件双模适配**：独立分发插件在 `load()` 中通过 `L.resolveDefault(L.require('aurora.ui-kit'), null)` 按需探测 `UIKit v3`，未安装本主题的固件可优雅回退为标准 LuCI 控件。

---

## 插件开发：`aurora/ui-kit` 双模适配示例（支持独立分发插件）

为确保插件在已装 Aurora 的固件呈现原生 Bento 视觉，同时在未装 Aurora（Bootstrap / Argon 等）的固件中也可安全安装运行，推荐在 `load()` 中动态可选探测 `aurora.ui-kit`：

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

> 若插件明确依赖并提供 `UIKit.createTagFilterOption(form, ...)` 等高阶表单控件，亦可通过同样的 `L.resolveDefault(L.require('aurora.ui-kit'), null)` 在加载时按需降级。

---

## 本地校验与沙盒预览 / Local Verification & Sandbox

需要 Node.js（零第三方依赖）：

```sh
node luci-theme-aurora/tests/verify_aurora.mjs
```

如需在浏览器中直接预览真实的 `cascade.css` / `login.css` / `ui-kit.css` / `menu-aurora.js` / `aurora-enhance.js` / `aurora/ui-kit.js`，可在仓库根目录启动任意静态文件服务后访问 `luci-theme-aurora/tests/sandbox.html`（例如 `python3 -m http.server 8765` → 打开 `http://127.0.0.1:8765/luci-theme-aurora/tests/sandbox.html`）。

---

## 版权声明 / License

Copyright 2026 SundayRX — 本项目采用 [Apache License 2.0](LICENSE)（`Apache-2.0`）开源协议分发，欢迎独立打包、集成与分发，请保留版权与许可证声明。
