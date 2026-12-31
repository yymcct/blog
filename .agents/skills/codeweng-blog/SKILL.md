---
name: codeweng-blog
description: 在 CodeWeng Hugo 博客中新增、导入或编辑文章，管理配图与 Mermaid 图表，启动或排查本地预览，构建站点，清理生成目录，以及通过 GitHub 和 Cloudflare Pages 发布并验证文章。
---

# CodeWeng Blog 日常操作

在含有 `hugo.toml` 和 `Makefile` 的项目根目录执行命令。先用 `git status -sb` 检查分支和已有改动，用 `hugo version` 检查 Hugo。保留用户已有改动。

## 命令速查

默认使用 PowerShell。若 `make help` 报 DLL 重定位错误、找不到 make 或无法调用 PowerShell，直接用右列。示例中的标题和日期按实际任务替换。

| 操作 | Makefile | PowerShell |
| --- | --- | --- |
| 查看目标 | `make help` | `Get-Content Makefile` |
| 新建草稿 | `make new TITLE="SIP协议入门"` | `hugo new content "content/posts/$(Get-Date -Format yyyy-MM-dd)-SIP协议入门.md"` |
| 完整预览，含草稿 | `make preview` | `hugo server -D --disableFastRender` |
| 快速预览，含草稿 | `make preview-fast` | `hugo server -D` |
| 正式构建 | `make build` | `hugo` |
| 压缩构建 | `make minify` | `hugo --minify` |
| 清理生成目录 | `make clean` | `Remove-Item -LiteralPath public,resources -Recurse -Force` |

清理会递归删除 `public/` 和 `resources/`。仅在用户要求清理时执行，先确认目录内没有需要保留的文件。常规构建直接运行 Hugo。

## 新建或导入文章

1. 先检查 `content/posts/` 是否已有同题文章或相同 `slug`。编辑时沿用原路径和链接。
2. 单篇文章用 `YYYY-MM-DD-中文标题.md`。配图较多时用 `YYYY-MM-DD-中文标题/index.md`，可通过 `hugo new content` 创建。文件名中的标点用连字符代替。
3. 按 `archetypes/default.md` 填写 `+++` 包围的 TOML 元数据。设置中文 `title`、唯一的英文短横线 `slug`、简短 `description` 和实际发布日期 `date`。新稿保留 `draft = true`，明确发布时改为 `false`。
4. 导入 Markdown 时保留原文、代码、表格和参考链接。主题自动显示标题，若正文开头的一级标题与标题重复，去掉该行。核查本地文件链接和项目内部信息，按用户指定范围整理公开内容。
5. 同目录配图用 `![说明](diagram.png)`，公共图片放在 `static/images/YYYY-MM-DD/`，引用时从 `/images/` 开始。图片名避免空格和括号。Mermaid 使用带 `mermaid` 标记的围栏代码块，由 `layouts/_markup/render-codeblock-mermaid.html` 加载 jsDelivr 上的 Mermaid。

## 本地预览与排障

1. 优先使用完整预览。让 Hugo 在持续运行的终端或后台会话中启动，记录实际监听地址和端口。检查已有服务，能复用时直接打开文章。
2. 默认文章地址为 `http://localhost:1313/posts/<slug>/`。用浏览器打开并核对标题、正文、图片和图表。需要检查正式发布效果时用 `hugo server`，未来日期的文章可用 `-F` 预览。
3. 页面打不开时，检查 `Get-NetTCPConnection -LocalPort 1313 -State Listen` 和 `Get-Process hugo`。核对进程、端口与项目。端口冲突时用 `hugo server -D --disableFastRender -p 1314`，同步更新链接。停止自己启动的服务时在原终端按 Ctrl+C。
4. 用 `curl.exe -L -sS --max-time 8 -o NUL -w '%{http_code}' http://localhost:1313/posts/<slug>/` 检查实际响应，替换占位符。连接超时就从用户所在环境复查地址和服务是否仍在运行。返回 404 时核对路径、草稿状态和日期。图表显示源码时检查浏览器控制台及 CDN 加载情况。
5. 向用户提供实际预览链接，说明验证结果。端口监听只证明服务已启动，页面能否访问以 HTTP 请求或浏览器结果为准。

## 正式发布

1. 用户要求发布时，确认文章已设为 `draft = false`，日期已到。运行 `hugo --minify`，确认构建成功并检查 `public/posts/<slug>/index.html`。
2. 检查 `git status -sb` 和 `git diff`，仅暂存任务涉及的文章、配图和必要模板。用 `git diff --cached --stat` 检查暂存范围，避免混入其他改动。生成目录留在本地。
3. 确认发布分支和远端。仓库常规流程是提交到 `main` 后执行 `git push origin main`，由 Cloudflare Pages 自动部署。仅写稿或预览时保留本地修改。
4. 部署后访问 `https://codeweng.com/posts/<slug>/`，核对 HTTP 状态和文章标题。刚推送时若返回 404，稍后重试。持续失败时检查 Cloudflare Pages 的 Deployments 日志和 `HUGO_VERSION`。
5. 给出文章链接、提交号及实际部署结果。更多配置和主题操作见 [readme.md](../../../readme.md)。
