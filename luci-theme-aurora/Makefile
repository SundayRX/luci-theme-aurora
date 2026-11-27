# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026 SundayRX

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-theme-aurora
PKG_VERSION:=1.7.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0
PKG_LICENSE_FILES:=LICENSE

LUCI_TITLE:=Aurora — Modern minimal LuCI theme & UI kit
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all
LUCI_BASENAME:=aurora

# Keep translation package versions deterministic across APK and IPK builds.
ifneq ($(CONFIG_USE_APK),)
PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)
else
PKG_PO_VERSION:=v$(PKG_VERSION)
endif

# Preserve modern CSS (color-mix, custom properties) and portable ucode templates
# across OpenWrt stable and snapshot runtimes.
# Firmware-integrated builds (SDK version locked) may opt in via AURORA_UT_BYTECODE=1;
# pre-protected builds may pass AURORA_PROTECT=1 to skip legacy luci.mk jsmin.
CONFIG_LUCI_CSSTIDY:=
ifneq ($(AURORA_PROTECT),)
CONFIG_LUCI_JSMIN:=
endif
ifeq ($(AURORA_UT_BYTECODE),1)
LUCI_MINIFY_UT:=1
else
CONFIG_LUCI_UTMIN:=
LUCI_MINIFY_UT:=0
endif

define Package/luci-theme-aurora/conffiles
/etc/config/aurora
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
