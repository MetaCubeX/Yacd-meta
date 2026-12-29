# Yacd-meta

[中文](./README_CN.md)

Yet Another Clash Dashboard for [mihomo](https://github.com/MetaCubeX/mihomo) (Clash.Meta) and [sing-box](https://github.com/SagerNet/sing-box).

## Usage

### Hosted version

Open http://yacd.metacubex.one directly. The hosted site uses HTTP because browsers block requests from an HTTPS page to a local HTTP `external-controller` API.

### Self-hosting

- **Static files**: Download the [gh-pages archive](https://github.com/MetaCubeX/Yacd-meta/archive/gh-pages.zip), extract it, and serve it via Nginx, any static file server, or mihomo's `external-ui` configuration.
- **Docker**: Build from the included `Dockerfile`. Set the `YACD_DEFAULT_BACKEND` environment variable (default: `http://127.0.0.1:9090`) to customize the default backend URL.

```sh
docker build -t yacd-meta .
docker run -p 8080:80 -e YACD_DEFAULT_BACKEND=http://127.0.0.1:9090 yacd-meta
```

### Fonts and emoji

No manual font installation is required. Yacd-meta bundles a Twemoji flag subset so regional flags render properly on Windows, and includes full Twemoji as an on-demand option under **Config**. Custom UI fonts can also be configured there.

### URL query parameters

| Param      | Description                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------- |
| `hostname` | Backend API hostname, or a full URL with scheme (e.g. `127.0.0.1`, `https://clash.example`) |
| `port`     | Backend API port (from `external-controller`)                                               |
| `secret`   | Backend API secret (`secret` in `config.yaml`)                                              |
| `theme`    | Initial color scheme (`dark` or `light`)                                                    |
| `title`    | Custom browser tab title                                                                    |

`hostname`, `port`, and `secret` are applied once on load and stripped from the address bar afterwards.

## Development

Requires [Bun](https://bun.sh).

```sh
# Install dependencies
bun install

# Start dev server at http://127.0.0.1:3000
bun start

# Build production assets to ./public
bun run build

# Preview production build
bun serve

# Type check, lint, and format
bun typecheck
bun lint
bun format
```
