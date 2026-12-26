import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Download,
  ExternalLink,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "sidebar" | "drawer";
  onAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "sidebar",
  onAction,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isIOSSafari,
    isAndroid,
    isMacSafari,
    isWeChat,
    isQuark,
    isUC,
    isOppoBrowser,
    isOppoDevice,
    install,
  } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGuideOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideOpen]);

  // Hide when already running as an installed desktop/mobile standalone app
  if (isInstalled) {
    return null;
  }

  const label = isInstallable
    ? "安装到桌面"
    : isIOS
      ? "添加到主屏幕"
      : "添加到桌面";

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) onAction?.();
      return;
    }
    setGuideOpen(true);
  };

  const buttonClass =
    variant === "drawer"
      ? "flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#3A3A3C] transition-colors hover:bg-black/[0.04] dark:text-[#D1D1D6] dark:hover:bg-white/[0.06]"
      : "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#3A3A3C] transition-colors hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#D1D1D6] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7] whitespace-nowrap";

  const iconClass =
    variant === "drawer"
      ? "h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]"
      : "h-3.5 w-3.5 shrink-0 text-[#6E6E73] dark:text-[#98989D]";

  const renderAndroidBrowserTip = () => {
    const browserName = isQuark
      ? "夸克"
      : isUC
        ? "UC 浏览器"
        : isOppoBrowser
          ? "浏览器"
          : "当前浏览器";

    return (
      <div className="flex items-start gap-2 rounded-2xl bg-amber-500/[0.1] p-2.5 text-[11px] leading-relaxed text-[#7C4A03] dark:bg-amber-400/[0.12] dark:text-[#FCD34D]">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          {isOppoDevice || isOppoBrowser
            ? `OPPO / ColorOS 设备提示：若添加后桌面未生成图标，请前往系统「设置 → 应用管理 → ${browserName} → 权限管理」，开启「创建桌面快捷方式」后重试。`
            : `若添加后桌面未生成图标（OPPO / ColorOS 等机型常见），请在手机「设置 → 应用管理 → ${browserName} → 权限管理」中开启「创建桌面快捷方式」。`}
        </p>
      </div>
    );
  };

  const modal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {guideOpen && (
              <motion.div
                key="pwa-install-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setGuideOpen(false)}
                className="fixed inset-0 z-[140] flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm"
              >
                <motion.div
                  key="pwa-install-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-label="安装 VinylCard 应用"
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="am-glass-modal w-full max-w-[348px] rounded-3xl p-5 shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src="/apple-touch-icon.png"
                        alt="VinylCard"
                        className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-black/10 dark:ring-white/15"
                      />
                      <div>
                        <h3 className="text-[15px] font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                          安装 VinylCard
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98989D]">
                          {isMacSafari
                            ? "添加到程序坞，作为独立应用使用"
                            : "生成桌面图标，全屏沉浸浏览"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="关闭安装引导"
                      onClick={() => setGuideOpen(false)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#6E6E73] transition-colors hover:bg-black/[0.1] hover:text-[#1D1D1F] dark:bg-white/[0.1] dark:text-[#98989D] dark:hover:bg-white/[0.16] dark:hover:text-[#F5F5F7]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#3A3A3C] dark:text-[#D1D1D6]">
                    {isWeChat ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            微信内置浏览器不支持直接生成桌面图标，请先点击右上角{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              ···
                            </strong>{" "}
                            按钮。
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF]" />
                          <p>
                            选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              在浏览器中打开
                            </strong>
                            （iPhone / iPad 请使用 Safari，安卓可使用系统浏览器 / Chrome / Edge），打开后再点击「添加到桌面 / 主屏幕」。
                          </p>
                        </div>
                      </>
                    ) : isMacSafari ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            点击顶部菜单栏中的{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              文件
                            </strong>{" "}
                            或地址栏右侧的共享按钮{" "}
                            <Share className="inline h-3.5 w-3.5 align-text-bottom text-[#007AFF] dark:text-[#0A84FF]" />
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              添加到程序坞
                            </strong>{" "}
                            并确认名称即可完成安装。
                          </p>
                        </div>
                      </>
                    ) : isIOSSafari ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            在{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              Safari
                            </strong>{" "}
                            浏览器中点击底部或顶部工具栏的{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              分享
                            </strong>{" "}
                            按钮{" "}
                            <Share className="inline h-3.5 w-3.5 align-text-bottom text-[#007AFF] dark:text-[#0A84FF]" />
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            向上滑动菜单，点击{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              添加到主屏幕
                            </strong>{" "}
                            <PlusSquare className="inline h-3.5 w-3.5 align-text-bottom text-[#007AFF] dark:text-[#0A84FF]" />
                            ，再点右上角「添加」即可。
                          </p>
                        </div>
                      </>
                    ) : isIOS ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            点击当前浏览器中的{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              分享
                            </strong>{" "}
                            按钮{" "}
                            <Share className="inline h-3.5 w-3.5 align-text-bottom text-[#007AFF] dark:text-[#0A84FF]" />
                            ，或复制链接后用系统{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              Safari
                            </strong>{" "}
                            打开本页。
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            在菜单中选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              添加到主屏幕
                            </strong>{" "}
                            <PlusSquare className="inline h-3.5 w-3.5 align-text-bottom text-[#007AFF] dark:text-[#0A84FF]" />
                            ，再点右上角「添加」即可。
                          </p>
                        </div>
                      </>
                    ) : isQuark ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            在夸克浏览器中点击底部右侧{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              ≡
                            </strong>{" "}
                            菜单图标，进入工具与设置面板。
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              添加到桌面
                            </strong>{" "}
                            或{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              发送至桌面
                            </strong>
                            ，确认后即可在手机桌面打开。
                          </p>
                        </div>
                        {renderAndroidBrowserTip()}
                      </>
                    ) : isOppoBrowser ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            点击浏览器底部{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              ≡
                            </strong>{" "}
                            更多菜单（部分版本位于底部中央或右下角）。
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              添加到桌面 / 发送到桌面
                            </strong>{" "}
                            （或在收藏弹窗中勾选添加到桌面）即可。
                          </p>
                        </div>
                        {renderAndroidBrowserTip()}
                      </>
                    ) : isAndroid ? (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            点击浏览器右上角{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              ⋮
                            </strong>{" "}
                            或底部{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              ≡
                            </strong>{" "}
                            更多菜单。
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              安装应用 / 添加到主屏幕 / 发送到桌面
                            </strong>{" "}
                            并确认；若当前 Chrome 未显示安装选项，可尝试使用系统自带浏览器或 Edge 打开。
                          </p>
                        </div>
                        {renderAndroidBrowserTip()}
                      </>
                    ) : (
                      <>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            1
                          </span>
                          <p>
                            若浏览器地址栏右侧出现{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              安装图标
                            </strong>
                            可直接点击；若未出现，可打开右上角{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              ⋮ / ···
                            </strong>{" "}
                            菜单。
                          </p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-2xl bg-black/[0.04] p-3 dark:bg-white/[0.06]">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 text-[11px] font-bold text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                            2
                          </span>
                          <p>
                            选择{" "}
                            <strong className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              安装 VinylCard / 应用 → 安装此站点
                            </strong>{" "}
                            或「更多工具 → 创建快捷方式」（如当前浏览器不支持，建议使用 Chrome 或 Edge 打开）。
                          </p>
                        </div>
                      </>
                    )}

                    <p className="px-1 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
                      安装后与网页端数据实时同步；独立应用首次打开时可能需要重新登录一次账号。
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setGuideOpen(false);
                      onAction?.();
                    }}
                    className="am-glass-btn-contrast mt-4 flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-semibold"
                  >
                    我知道了
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClass}>
        {isInstallable ? (
          <Download className={iconClass} />
        ) : (
          <Smartphone className={iconClass} />
        )}
        <span>{label}</span>
      </button>
      {modal}
    </>
  );
};
