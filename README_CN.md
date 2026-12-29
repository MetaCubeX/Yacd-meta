# Yacd-meta

[English](./README.md)

面向 [mihomo](https://github.com/MetaCubeX/mihomo)（Clash.Meta）与 [sing-box](https://github.com/SagerNet/sing-box) 的前端控制面板。

## 使用

### 在线访问

直接访问 http://yacd.metacubex.one 。站点使用 HTTP 提供服务，避免浏览器因混合内容限制拦截 HTTPS 页面向本地 HTTP `external-controller` 发起的请求。

### 自托管

- **静态文件**：下载 [gh-pages 压缩包](https://github.com/MetaCubeX/Yacd-meta/archive/gh-pages.zip) 解压，通过 Nginx、任意静态文件服务或 mihomo 的 `external-ui` 选项托管。
- **Docker**：使用仓库内置的 `Dockerfile` 构建镜像，可通过环境变量 `YACD_DEFAULT_BACKEND` 指定默认后端地址（默认为 `http://127.0.0.1:9090`）。

```sh
docker build -t yacd-meta .
docker run -p 8080:80 -e YACD_DEFAULT_BACKEND=http://127.0.0.1:9090 yacd-meta
```

### 字体与表情符号

无需手动安装表情字体。面板内置了 Twemoji 国旗子集，Windows 下自动补全缺失的国旗图标；如需统一表情样式，可在**配置**页将表情字体切换为内置的完整 Twemoji，同时支持自定义界面字体。

### URL 查询参数

| 参数       | 说明                                                                   |
| ---------- | ---------------------------------------------------------------------- |
| `hostname` | 后端 API 主机名，或含协议的完整地址（如 `127.0.0.1`、`https://clash.example`） |
| `port`     | 后端 API 端口（对应 `external-controller` 的端口）                     |
| `secret`   | 后端 API 密钥（对应 `config.yaml` 中的 `secret`）                      |
| `theme`    | 初始配色方案（`dark` 或 `light`）                                      |
| `title`    | 自定义浏览器标签页标题                                                 |

`hostname`、`port`、`secret` 在加载生效后会自动从地址栏移除。

## 开发

依赖 [Bun](https://bun.sh)。

```sh
# 安装依赖
bun install

# 启动开发服务器（http://127.0.0.1:3000）
bun start

# 构建生产产物到 ./public
bun run build

# 预览生产构建
bun serve

# 类型检查、代码检查与格式化
bun typecheck
bun lint
bun format
```
