+++
title = '移远 EC20F 端口与日常操作备忘'
slug = 'ec20f-gps-lpa3588'
description = '备忘：EC20F 在 LPA3588 上暴露了哪些端口，平时做某件事该连哪个口、发什么命令。端口速查 + 高频操作对照 + 命令细节。'
date = 2026-12-03T09:02:39+08:00
+++

这块是临滴 LPA3588，板上移远 EC20F，固件 `EC20CEFILGR06A09M1G`。

## 端口速查

EC20F 在这块板上枚举出五个接口，日常只用其中两个：

| 端口 | 类型 | 平时干什么 |
| --- | --- | --- |
| `ttyUSB2` | 主 AT 口 | 高频。所有 AT 指令都走这里：查型号、查/启 GNSS、查定位、改配置。也是 ModemManager 的 `primary port`。 |
| `ttyUSB1` | NMEA 口 | 高频。连续吐 RMC / GGA 定位报文，只读。 |
| `ttyUSB3` | 副 AT 口 | 备用，本文没用到。 |
| `ttyUSB0` | QCDM | 高通诊断口，跟 GPS 无关。 |
| `wwan0` | 蜂窝网卡 | 蜂窝数据接口，跟 GPS 无关。 |

两个常用口的稳定路径（建议记这个，`ttyUSB` 编号插拔后会变）：

| 用途 | 节点 | by-path 稳定路径 |
| --- | --- | --- |
| AT 命令 | `/dev/ttyUSB2` | `/dev/serial/by-path/platform-xhci-hcd.4.auto-usb-0:1.4:1.2-port0` |
| NMEA 输出 | `/dev/ttyUSB1` | `/dev/serial/by-path/platform-xhci-hcd.4.auto-usb-0:1.4:1.1-port0` |

都是 `115200/8N1`，软硬件流控关，权限 `root:dialout`。一个口只给一个程序读，操作前确认没被 ModemManager、拨号程序或 Edge Core 占用。

## 高频操作对照

| 想干什么 | 用哪个口 | 具体动作 |
| --- | --- | --- |
| 认模块、看有哪些端口 | 不用串口 | `mmcli -L` 列模块，`mmcli -m any` 看详情，重点看 `ports` |
| 查状态、启停 GNSS、查一次定位、改配置 | AT 口 `ttyUSB2` | Minicom 打开，发 `ATI` / `AT+QGPS?` / `AT+QGPS=1` / `AT+QGPSLOC=2` / `AT+QGPSCFG="autogps",1` |
| 连续读坐标 | NMEA 口 `ttyUSB1` | `stty` 配口后 `timeout 15s cat`，解析 RMC / GGA |
| 核对位置对不对 | 拿到坐标后 | 百度地图打点，`coord_type=wgs84` |

`sim-missing` 不影响 GNSS，没插 SIM 也能从 NMEA 口读到状态 `A` 的 RMC。

## 端口是怎么确认的

天线放到能看见天的地方，进 Linux 终端：

```bash
ls -l /dev/ttyUSB* /dev/serial/by-path/
mmcli -L
mmcli -m any
```

装了 ModemManager 才有 `mmcli`，这里只查不改。[手册](https://www.freedesktop.org/software/ModemManager/man/latest/mmcli.1.html)。

`mmcli -L` 列模块，`mmcli -m any` 看详情，重点看 `primary port` 和 `ports`。挂了多个模块时先用 `-L` 看清编号，再写 `mmcli -m 0` 指名道姓——重新枚举后编号会变。

LPA3588 输出如下：

```text
$ mmcli -L
    /org/freedesktop/ModemManager1/Modem/0 [Quectel] EC20F

$ mmcli -m any
General  |              path: /org/freedesktop/ModemManager1/Modem/0
         |         device id: <省略>
Hardware |      manufacturer: Quectel
         |             model: EC20F
         | firmware revision: EC20CEFILGR06A09M1G
         |         supported: gsm-umts, lte
         |           current: gsm-umts, lte
         |      equipment id: <省略>
System   |            device: /sys/devices/platform/usbdrd3_1/fc400000.usb/xhci-hcd.4.auto/usb3/3-1/3-1.4
         |           drivers: qmi_wwan_q, option
         |            plugin: quectel
         |      primary port: ttyUSB2
         |             ports: ttyUSB0 (qcdm), ttyUSB1 (gps), ttyUSB2 (at), ttyUSB3 (at),
         |                    wwan0 (net)
Status   |             state: failed
         |     failed reason: sim-missing
         |       power state: on
Modes    |         supported: allowed: 2g, 3g, 4g; preferred: none
         |           current: allowed: 2g, 3g, 4g; preferred: none
IP       |         supported: ipv4, ipv6, ipv4v6
```

| 区块 | 备注 |
| --- | --- |
| General | `path` 是 D-Bus 对象路径，`device id` 是 ModemManager 认模块的标识。 |
| Hardware | 厂商、型号、固件、IMEI（`equipment id`）。`supported` 和 `current` 分别是模块支持的制式和当前用的制式，`gsm-umts, lte` 就是 2G/3G/4G 都支持。 |
| System | `device` 是 sysfs 里的硬件路径。`option` 提供 USB 串口，`qmi_wwan_q` 提供蜂窝数据口，`quectel` 是 ModemManager 用的插件。`primary port` 是主控制口，`ports` 列出所有接口及用途。 |
| Status | `failed / sim-missing` 是没插 SIM，蜂窝这块没初始化完；`power state: on` 说明模块上电了。 |
| Modes | 允许 2G/3G/4G，`preferred: none` 是没指定优先制式，实际用哪个看网络注册。 |
| IP | 支持 IPv4、IPv6 和双栈。至于拨没拨上号、拿到 IP 没有，得看实际连接状态。 |

[字段定义](https://www.freedesktop.org/software/ModemManager/doc/latest/ModemManager/gdbus-org.freedesktop.ModemManager1.Modem.html)。

## 手动定位一次

盒子上装了 Minicom：

```bash
sudo minicom -D /dev/ttyUSB2 -b 115200
```

串口设置确认 `8N1`、流控全关，然后逐条敲回车：

| AT 命令 | 作用与预期结果 |
| --- | --- |
| `ATI` | 看型号和固件，回 `EC20F`、`Revision: EC20CEFILGR06A09M1G`。 |
| `AT+QGPS?` | 查引擎，`+QGPS: 1` 在跑，`+QGPS: 0` 关着。 |
| `AT+QGPS=1` | 引擎没跑就启动，收到 `OK` 后等搜星。 |
| `AT+QGPSLOC=2` | 查一次定位，经纬度按十进制度返回。`+CME ERROR: 516` 是还没解算出来。 |
| `AT+QGPSEND` | 停掉会话，测完且不需要继续定位时用。 |

`AT+QGPSLOC=2` 里的 `2` 是坐标格式，别跟回包里的 `fix` 混淆——后者表示二维还是三维。引擎跑起来不等于定位成功，有没有解看 `QGPSLOC` 返回或 NMEA 状态。[AT 指令手册](https://fw.gl-inet.com/download/mifi/Quectel_EC20_GNSS_AT_Commands_Manual_V1.0.pdf#page=16)。

回包示例：

```text
+QGPSLOC: 010203.0,39.90000,116.40000,0.9,48.3,3,0.0,0.0,0.0,021226,08
OK
```

| 字段 | 怎么看 |
| --- | --- |
| `010203.0`、`021226` | UTC `01:02:03`，日期按日月年读是 `2026-12-02`，中国标准时间加 8 小时为 `09:02:03`。 |
| `39.90000,116.40000` | 纬度在前、经度在后，正值北纬/东经，负值南纬/西经。 |
| `0.9` | HDOP，反映卫星分布对水平精度的影响，无单位、越小越好，不能直接换算成米。 |
| `48.3`、`3` | 海拔 `48.3 m`，`fix=3` 三维解；`fix=2` 二维，海拔只能参考。 |
| `0.0,0.0,0.0` | 对地航迹角、地速（km/h）、地速（节）。静止时航迹角判断不了车头方向。 |
| `08` | 参与解算的卫星数。 |

## 上电自启动

空闲 AT 口发设置，再查一遍确认：

```text
AT+QGPSCFG="autogps",1
AT+QGPSCFG="autogps"
```

第一条回 `OK`，第二条回 `+QGPSCFG: "autogps",1`。取消就把 `1` 改成 `0`。[Neardi 设置](https://wiki.neardi.net/docs/peripheral-modules/communication-module/GPS/quectel-gps/#auto-start-configuration)。

验证挑能重启的维护窗口：上线后先查 `AT+QGPSCFG="autogps"` 和 `AT+QGPS?`，再读 NMEA 口，中间别发手动启动命令。一次 Linux 重启后回读 `autogps=1`、`+QGPS: 1`，12 秒内 12 条校验正确的 RMC，状态全 `V`——引擎起来了，但还没等到有效定位。整机断电再上电是另一回事，得单独试。

## 从独立 USB 口读 NMEA

先查 `AT+QGPSCFG="outport"`，这台返回 `usbnmea`。确认 NMEA 口没被占用后，读 15 秒并在退出时还原串口设置：

```bash
(
  nmea=/dev/serial/by-path/platform-xhci-hcd.4.auto-usb-0:1.4:1.1-port0
  original_tty=$(sudo stty -F "$nmea" -g) || exit 1
  trap 'sudo stty -F "$nmea" "$original_tty"' EXIT
  sudo stty -F "$nmea" raw -echo 115200 cs8 -parenb -cstopb -crtscts -ixon -ixoff clocal cread || exit 1
  sudo timeout 15s cat "$nmea"
)
```

`timeout` 到点退出码 `124`。模块会持续推报文，业务程序直接消费。三条报文示例如下：

```text
$GPRMC,010203.00,A,3954.0000,N,11624.0000,E,0.0,0.0,021226,,,A*50
$GPGGA,010203.00,3954.0000,N,11624.0000,E,1,08,0.9,48.3,M,-9.2,M,,*4F
$GPRMC,,V,,,,,,,,,,N*53
```

- **RMC**：有效状态、日期时间、经纬度、地速、航迹角。UTC 后紧跟的状态 `A` 有效、`V` 无效。`3954.0000,N` 是北纬 `39°54.0000′`，按 `39 + 54 ÷ 60` 换成 `39.9°`；`11624.0000,E` 同理是东经 `116.4°`。南纬、西经换算后取负。地速单位是节。
- **GGA**：定位质量、解算卫星数、HDOP、海拔。`1,08,0.9,48.3,M` 即自主定位、8 星、HDOP `0.9`、海拔 `48.3 m`，质量字段 `0` 是无定位。二维/三维看 GSA 的定位类型：`1` 无、`2` 二维、`3` 三维。
- **校验和**：`*` 后两位十六进制，`$` 与 `*` 之间的字节逐个异或后比对。校验对只说明传输没坏，坐标能不能用还得看定位状态、坐标字段和时间。

## 拿百度地图核对

原始坐标是 `WGS84`，百度国内默认 `BD-09`。让百度按 `coord_type=wgs84` 解释就行，不用自己先转。把链接里的 `location` 换成自己的值，顺序是**纬度、经度**：

[用百度地图打开示例点](https://api.map.baidu.com/marker?location=39.90000,116.40000&coord_type=wgs84&title=EC20F&content=GNSS&output=html&src=webapp.yuan.gnss)

已转成 BD-09 的用 `coord_type=bd09ll`。百度数值转换 API 里 GPS 转 BD-09 是 `model=2`、要 AK，`coords` 顺序是**经度、纬度**，跟打点链接相反。坐标系统一后还偏得厉害，就把天线挪到开阔处，等三维定位稳了再比——GPS 本身不是厘米级精度。[打点](https://lbsyun.baidu.com/docs/webapi?title=mapadjustment%2Furi%2Fweb) · [转换 API](https://lbsyun.baidu.com/docs/webapi?title=geoconv%2Fguide%2Fchangeposition-base) · [精度说明](https://www.gps.gov/gps-accuracy)

## 快速排查

| 现象 | 先查什么 |
| --- | --- |
| 找不到 `/dev/ttyUSB*` | `lsusb` 认不认模块，再查供电、USB 枚举、串口驱动。 |
| 打不开端口或 AT 没应答 | AT 口、用户权限、串口占用、串口参数，确认指令以回车结束。 |
| `AT+QGPS?` 是 `1` 但 NMEA 无输出 | `outport` 是不是 `usbnmea`，再查端口映射、权限、占用、读口参数。 |
| QGPSLOC 回 `516` 或 RMC 长期 `V` | 天线接口对不对，挪到开阔处留搜星时间，看 GSV 可见卫星和 GGA 解算状态。 |
| 有定位但偏几百米或乱跳 | 固定方向偏先核对坐标系；来回跳就看卫星参与数、定位类型和 HDOP，检查遮挡反射。 |

端口映射、固件版本和 Edge Core 读口记录来自项目内部的 EC-030 验证记录，EC20 GNSS V1.1 手册在项目资料包里。
