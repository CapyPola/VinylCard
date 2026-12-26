# VinylCard 自定义鼠标指针目录

将对应皮肤图片放入对应子文件夹即可（推荐使用 `.png` / `.webp` / `.gif` / `.svg`；浏览器不支持 Windows `.ani` 动态指针，如为 `.ani` 请先转为 `.gif` 或 `.webp`）：

- `default/dark/`：默认状态（**网页亮色模式**时自动使用暗色系列指针）
  - `arrow.png`（常规指针，必填）
  - `pointer.png`（悬停按钮/链接时的手势指针，可选）
- `default/light/`：默认状态（**网页暗色模式**时自动使用亮色系列指针）
  - `arrow.png`（常规指针，必填）
  - `pointer.png`（悬停按钮/链接时的手势指针，可选）
- `christmas/`：圣诞限定（每年 **12月23日 ~ 12月25日** 自动启用）
  - `arrow.gif`（常规动态指针，必填）
  - `pointer.gif`（悬停按钮/链接时的指针，可选）

如果上传了其他扩展名（如 `.webp` / `.svg` / `.cur`），告诉 AI 即可同步修改 `src/config/cursorThemes.ts`。
