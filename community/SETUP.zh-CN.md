# 社区累计投票：五分钟配置

社区投票使用 Supabase Free Plan。网页只需要低权限的 Publishable Key；不要把 `sb_secret_...`、数据库密码或 Service Role Key 填入网页或 GitHub。

## 1. 创建数据库

1. 打开 <https://supabase.com/dashboard/projects>，创建一个 Free Plan 项目。
2. 进入项目的 **SQL Editor**，新建查询。
3. 完整复制 [`supabase.sql`](./supabase.sql) 的内容并点击 **Run**。

SQL 会创建一张禁止前端直接访问的票表，以及两个受限函数：提交/覆盖当前浏览器的一场排名、读取匿名汇总。

## 2. 找到两个公开配置值

在项目的 **Connect** 对话框或 **Settings → API Keys** 中复制：

- Project URL，例如 `https://xxxx.supabase.co`
- Publishable Key，必须以 `sb_publishable_` 开头

## 3. 配置 GitHub Pages

Windows 下双击仓库根目录的 `配置社区投票.cmd`，依次粘贴 Project URL 和 Publishable Key。脚本会把它们写进 GitHub Actions Secrets 并触发 Pages 部署。

也可以手动在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中创建：

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

然后重新运行 **Deploy GitHub Pages** 工作流。

## 计票口径与限制

- 每个浏览器会生成一个随机匿名 UUID，不收集姓名、账号、IP 或浏览器指纹。
- 同一浏览器对同一场景再次提交会覆盖旧票，不会重复累加。
- 每场第一、第二、第三名分别计 3、2、1 分。
- 社区榜只有在当前听众完成六场盲测后才揭晓，避免影响判断。
- 无登录的公开投票无法彻底阻止恶意刷票，因此社区榜是开放体验数据，不应当作严肃统计结论。
