---
title: "从零 DIY 一只桌面简易四足机器狗（二）：主板验机、免焊双 I²C 接线、固件烧录与桌面控狗 App"
date: 2026-12-08T01:15:00+08:00
author: 亚码社
description: 记录 ESP32-S3-DevKitC-1 开箱串口验机、改用双硬件 I²C 直连 PCA9685 与 OLED、arduino-cli 烧录验收，以及升级矢量动态眼、中文手机遥控器与桌面控狗 App 的完整过程。
image: robo-eyes-preview.png
coverAlt: Sesame-S3 0.96 寸 OLED 矢量动态眼效果图
categories: [机器人]
series: [diy-quadruped-robot]
seriesOrder: 2
seriesTitle: 主板验证与固件烧录
slug: diy-quadruped-robot-board-bringup
---
> **写在前面**：上一篇[《入门与采购篇》](/p/diy-quadruped-robot-parts/)理清了方案与采购清单，这几天核心电子件（ESP32-S3-DevKitC-1、PCA9685、0.96" OLED、UBEC-5V7A 降压模块等）陆续到货了。
> 本篇完整记录晚上的实操过程：包括**串口验机、修改原接线改成双 I²C 直连、搭建命令行工具链烧录验收，最后进行客户端重设计，把 OLED 动态眼睛、中文手机网页遥控器和 Windows 桌面控制 App 一口气全做出来。**
> 说明：过程中的电路核对、固件编写与排错深度借助了 AI 辅助，但每一步均已在实物硬件上烧录实测通过。

---

## 一、开箱验ESP32-S3 

拿到 **ESP32-S3-DevKitC-1** 后，我用一根**带数据传输功能的 USB 线**单独连上电脑，验证串口驱动、芯片型号和自动复位电路是否正常。

1. **端口识别**：插上电脑后，设备管理器中顺利出现 `USB-Enhanced-SERIAL CH343 (COM6)`，说明板载的是 CH343 USB 转串口芯片，驱动已就绪。
2. **串口复位读取启动日志（115200 bps）**：通过串口拉动 RTS 触发硬件复位，立刻读回了芯片 ROM 启动信息：
   ```text
   ESP-ROM:esp32s3-20210327
   rst:0x1 (POWERON),boot:0x8 (SPI_FAST_FLASH_BOOT)
   ...
   RGB Demo
   50%R
   50%G
   ```
   - 芯片确认无误：**ESP32-S3 (QFN56 rev v0.2)**，且后续 `esptool` 读出它内置了 **8 MB Octal PSRAM**
   - 板内目前跑的是出厂自带的 `RGB Demo`（循环点亮板载彩灯），说明主板本身完好无损。

> **学到的小知识点：为什么烧录时不用手动按 `BOOT` 和 `RST`？**
> 之前看教程总说烧录 ESP32 要“按住 BOOT 再短按 RST”，结果这次全程没碰板子上的按键就自动烧进去了。因为板载 CH343 芯片除了传输数据的 `TX/RX`，还有两根流控线 `DTR` 和 `RTS`，开发板用两颗三极管把它们连到了芯片的 `RST (EN)` 和 `BOOT (GPIO 0)` 上。烧录工具 `esptool` 会在几毫秒内自动翻转电平，“替我们按了一遍按键”并自动重启。

---

## 二、实战改造：放弃级联，改用 ESP32-S3 双硬件 I²C 全直连

按照最初的免焊文档，方案原本是把 OLED 挂在 **PCA9685 右端直通的 6P 排针**上做 I²C 级联。但实际拿起杜邦线接线时，我冒出一个很自然的疑问：

> **“为什么 OLED 非要挂在 PCA9685 上，不能直接插在 ESP32-S3 主板上吗？”**

让 gemini 仔细一核对 ESP32-S3-DevKitC-1 的排针布局和芯片手册，发现**不仅能直连，而且直连更优雅**：
- ESP32-S3 内部本来就有 **2 个独立的硬件 I²C 控制器**（`Wire` 和 `Wire1`），且任意普通 GPIO 都能灵活映射；
- 标准 DevKitC-1 排针左侧顶部自带 **2 个相邻的 `3V3` 针**，两侧合计有 **4 个 `GND`（丝印 `G`）针**，正好够 PCA9685 和 OLED 各独占一套电源与信号线，**完全不需要面包板，也不用一分二，两条总线物理隔离、互不干扰！**

### 最终定型的 8 根母对母杜邦线直连表

> **接线前务必拔掉 USB 断电操作；阶段 1 暂不接外置 5 V 电源，也不插舵机。**

![ESP32-S3 双硬件 I2C 全直连免焊接线图](dual-i2c-wiring.png)

| 总线 / 设备            | 线色  | ESP32-S3 排针丝印       | 外设排针丝印            | 注意事项                     |
| ------------------ | --- | ------------------- | ----------------- | ------------------------ |
| **I²C0 (`Wire`)**  | 红   | 第 1 个 **`3V3`**     | PCA9685 **`VCC`** | 仅给 PCA9685 芯片供电          |
| **PCA9685**        | 黑   | 任意 **`G` / `GND`**  | PCA9685 **`GND`** | 逻辑共地                     |
| (地址 `0x40`)        | 蓝   | **`8`** (GPIO 8)    | PCA9685 **`SDA`** | 锁定 100 kHz               |
|                    | 黄   | **`9`** (GPIO 9)    | PCA9685 **`SCL`** | PCA9685 的 `V+` / `OE` 悬空 |
| **I²C1 (`Wire1`)** | 红   | 第 2 个 **`3V3`**     | OLED **`VCC`**    | ⚠️ 必须接 3.3 V，严禁接 5 V     |
| **0.96" OLED**     | 黑   | 另一个 **`G` / `GND`** | OLED **`GND`**    | 核对 OLED 实物丝印针序           |
| (地址 `0x3C`)        | 蓝   | **`17`** (GPIO 17)  | OLED **`SDA`**    | 全系列安全空闲引脚                |
|                    | 黄   | **`18`** (GPIO 18)  | OLED **`SCL`**    | 与 GPIO 17 紧邻，理线整齐        |

对应固件改动非常干净（同步更新 `s3-devkitc-solderless/firmware/` 下的测试器与主程序）：
- 在两份 `pca9685-config.h` 中新增 `OLED_I2C_SDA = 17`、`OLED_I2C_SCL = 18`；
- `setup()` 中同时初始化 `Wire.begin(8, 9, 100000)` 和 `Wire1.begin(17, 18, 100000)`；
- `Adafruit_SSD1306 display(..., &Wire1, ...)` 与开机 OLED 自动探测全部切到 `Wire1`，PCA9685 继续独占 `Wire`。

```cpp
// pca9685-config.h：双总线引脚与 100 kHz 统一时钟
#define I2C_SDA      8    // Bus 0 (Wire)  -> PCA9685
#define I2C_SCL      9
#define OLED_I2C_SDA 17   // Bus 1 (Wire1) -> 0.96" OLED
#define OLED_I2C_SCL 18
static const uint32_t I2C_CLOCK_HZ = 100000UL;

// sesame-firmware-main.ino：两路硬件 I2C 物理隔离初始化
Adafruit_PWMServoDriver pwm(PCA9685_I2C_ADDR, Wire);
Adafruit_SSD1306 display(128, 64, &Wire1, -1, I2C_CLOCK_HZ, I2C_CLOCK_HZ);

void setup() {
  Wire.begin(I2C_SDA, I2C_SCL, I2C_CLOCK_HZ);           // 优先初始化 PCA9685 并立即 FULL OFF
  Wire1.begin(OLED_I2C_SDA, OLED_I2C_SCL, I2C_CLOCK_HZ); // 独立总线驱动 OLED
}
```

---

## 三、工具链搭建与首次烧录验收：双总线一次全绿

为了方便在命令行快速迭代，本次直接使用 **`arduino-cli`（v1.6.0）** 搭建编译烧录环境，核心配置与依赖如下：

```powershell
# 1. 配置 Espressif ESP32 板卡索引并安装核心（本次安装为 esp32:esp32@4.0.0）
arduino-cli config set board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index
arduino-cli core install esp32:esp32

# 2. 安装 4 个 Adafruit 依赖库
arduino-cli lib install "Adafruit PWM Servo Driver Library" "Adafruit GFX Library" "Adafruit SSD1306" "Adafruit BusIO"

# 3. 编译并自动烧录测试器（注意：插 CH343 UART 口保持默认 CDCOnBoot，勿切到原生 USB）
arduino-cli compile --fqbn esp32:esp32:esp32s3:PartitionScheme=huge_app s3-devkitc-solderless/firmware/sesame-motor-tester
arduino-cli upload -p COM6 --fqbn esp32:esp32:esp32s3:PartitionScheme=huge_app s3-devkitc-solderless/firmware/sesame-motor-tester
```

### 阶段 1 串口验收结果

烧录完成自动复位后，串口立刻吐出双 I²C 总线自检结果：

```text
Scanning I2C0/Wire (PCA9685) @ 100000 Hz (SDA=GPIO8, SCL=GPIO9)...
  Found 0x40 (PCA9685)
Scanning I2C1/Wire1 (OLED) @ 100000 Hz (SDA=GPIO17, SCL=GPIO18)...
  Found 0x3C (SSD1306 OLED)
PCA9685 ready at 0x40 (osc=25000000 Hz, freq=50.0 Hz). All channels FULL OFF.
```

**一次全绿！** `0x40 (PCA9685)` 和 `0x3C (SSD1306 OLED)` 同时检出，8 路舵机通道全部安全锁定 `FULL OFF`，说明 8 根杜邦线 100% 接线正确。随后顺手刷入主程序 `sesame-firmware-main`，OLED 屏幕成功点亮，Wi-Fi 控制热点 `Sesame-Controller`（`192.168.4.1`）顺利拉起！

---

## 四、实操与复盘

今晚硬件验证出现的实践疑问：

1. **为什么插上舵机发了指令却一动不动？**
   - PCA9685 侧边排针的 `VCC (3.3V)` **只给驱动芯片通信供电**，并不给舵机电机供电；舵机要转，必须给 **绿色螺丝端子 `V+ / GND`** 接入 5 V 动力电。
   - 虽然临时可以用主板 `5VIN` 排针引一根线测单只拆盘空载舵机，但绝不能插多只或堵转，否则会瞬间拉垮电脑 USB 口。
2. **脱机单电源合一**：
   - **主板与舵机如何合一供电？** 平时插电脑 USB 调试时拔掉 ESP32 的 `5V` 针防反灌；等脱机独立跑时拔掉 USB，从 UBEC 输出的 5 V 引一根线插回 ESP32 的 `5V` 针，整机就彻底变成单电源供电了。
3. **Windows 下 CH343 串口突然无法切表情**：
   - 排查发现 Windows 报错 `A device attached to the system is not functioning.`——这是 CH343 在供电瞬时波动后串口句柄被系统挂死的常见现象，**拔掉 USB 线等 2 秒再重插**即可秒恢复。

---

## 五、“软件大升级”：把桌面小狗先做活！

电池盒快递还在路上，趁着这套 `ESP32-S3 + OLED + Wi-Fi` 硬件已经完全跑通、随时 10 秒重刷看效果，我顺手把软件交互层一次性升了个大级：

### 1. 丝滑矢量动态眼引擎 + 板载 RGB 联动（`robo-eyes.h`）
原版固件用的是静态 128×64 像素位图硬切，观感偏生硬。我新增了一套基于 `Adafruit_GFX` 的**程序化矢量眼睛引擎**：
- 以 ~18 FPS 进行指数插值（`lerp`）变形，支持 **10 种情绪**：灵动待机（随机自然眨眼 + 25% 概率双击眨眼 + 随机左右偷看）、开心弯月笑眼、双脉冲心跳爱心、俏皮单眼 Wink、惊讶大眼、斜眼思考、委屈八字眉、生气发抖、困倦漂浮 `Zzz`、眩晕 `X_X`；
- **板载 WS2812 RGB 彩灯同步联动**：开心暖黄、爱心粉红、生气警示红、困倦暗蓝呼吸灯，瞬间有了桌面宠物的生命感；
- 完整保留原版像素位图，随时可一键在 **「✨ 矢量动态」** 和 **「👾 经典像素」** 之间切换。

![Sesame-S3 矢量动态眼 10 种情绪与板载 RGB 联动效果图](robo-eyes-preview.png)

核心动画思路非常轻量：每帧通过指数插值（`lerp`）平滑逼近目标眼高、视线偏移与眼睑倾斜角，再用黑色几何遮罩（圆弧/三角形）叠加在白色圆角矩形上，就能在 128×64 单色屏上做出丝滑的表情过渡：

```cpp
// robo-eyes.h：核心平滑插值与情绪遮罩（节选）
curH_L_    = lerpF(curH_L_, blinking_ ? 3.0f : tgtH_L_, alpha);
curGazeX_  = lerpF(curGazeX_, tgtGazeX_, 0.24f);
curBotArc_ = lerpF(curBotArc_, tgtBotArc_, 0.28f); // >0 底部弯月笑眼
curTilt_   = lerpF(curTilt_, tgtTilt_, 0.28f);     // >0 生气斜眉, <0 委屈八字眉

// 绘制单眼：白色圆角主体 + 黑色底部笑眼圆弧 / 斜眼睑三角遮罩
disp.fillRoundRect(x0, y0, w, h, rr, SSD1306_WHITE);
if (botArc > 0.05f) disp.fillCircle(cx, cutY, cutR, SSD1306_BLACK);
if (tilt > 0.05f)   disp.fillTriangle(x0-1, y0-1, x0+w+1, y0-1, innerX, y0+drop, SSD1306_BLACK);
```

### 2. 全新中文暗黑风手机 Web 遥控器（`captive-portal.h`）
把原本偏简陋的英文网页重做成了离线秒开的中文暗黑毛玻璃控制台（手机连 `Sesame-Controller` 打开 `http://192.168.4.1/`）：
- 顶部实时显示 `OLED` / `PCA9685` 状态指示灯 + 醒目红色 **🛑 急停卸力（DETACH）** 按钮；
- 置顶 12 宫格表情互动面板 + 矢量/像素模式切换 + 手动眨眼；
- 下方整合方向十字键、站立/趴下/招手/跳舞等动作快捷键，以及折叠式步态参数滑块与 2.4G Wi-Fi 配网。

### 3. Windows 桌面控制中心 App + AI 具身对话接口
不想每次调试都敲命令行，用 Python 内置的 `tkinter`（零第三方库依赖）写了一个桌面控制中心 `sesame_desktop_app.py`，并在桌面建了一键快捷方式：
- **USB 串口 / Wi-Fi 双通道**：电脑连着外网 Wi-Fi 时也能直接走 `COM6` 控狗，不用反复切热点；
- **内置单路舵机测试台**：选通道 `CH0–CH7` 拖动角度滑块、一键回中 `90°`、一键扫动 `30°↔150°` 与急停卸力，为下一篇测 8 只舵机铺好路；
- **提前打通 AI 具身对话闭环**（`sesame_ai_controller.py`）：填入任意 OpenAI 兼容大模型 API（DeepSeek / 通义千问 / OpenAI / 本地 Ollama），聊天时大模型返回结构化 JSON，实时驱动桌上 OLED 切换对应情绪表情，等后面舵机装好即可无缝联动动作：

```json
// 大模型结构化输出协议 -> 实时驱动 ESP32-S3 表情与动作
{
  "reply": "汪！今天主板和眼睛都一次点亮啦，太开心了！",
  "face": "happy",
  "command": "wave"
}
```

---

## 六、阶段小结与后续系列预告

到这一步，这只四足机器狗的 **“大脑、眼睛、神经和遥控器”** 已经全部点亮并实机跑通：
- ✅ ESP32-S3 双 I²C 独立驱动 PCA9685 与 OLED，无引脚冲突、开机安全 `FULL OFF`；
- ✅ 丝滑矢量动态眼 + 板载 RGB 联动 + 全新中文手机 Web 端 + Windows 桌面控狗 App + AI 对话接口全部就绪。

接下来只差最后两块拼图——动力与身体：

- **下一篇（第三篇）预告：舵机与硬件实测篇**
  等 2 节 14500 串联电池盒到货，接入 `UBEC-5V7A` 稳压供电，正式开展硬件动力验收：单只拆盘 MG90S 实测、逐只扫出 8 路舵机的真实安全脉宽窗口（`{minUs, maxUs}`）、8 路齐动换向压降与温升测试，以及拔掉 USB 后的脱机无线供电验收。
- **第四篇预告：3D 打印实战篇**
  拿卡尺核对实物孔距、微调切片公差与支撑策略，把 11 件机身关节件与开顶电控托架/电池仓全部打印出来，完成整机机械组装与调零，让这只小狗真正装上四条腿“站起来”走两步！
