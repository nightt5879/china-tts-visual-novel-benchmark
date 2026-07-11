# Security / 安全说明

Never commit API keys, SecretKeys, access tokens, `.env.local`, request headers, or screenshots containing credentials.

请勿提交 API Key、SecretKey、Access Token、`.env.local`、请求头或包含凭据的截图。

The benchmark runner reads credentials from `.env.local`; the published website contains only audio, anonymized benchmark metadata, pricing references, and client-side votes.

评测脚本只从本地 `.env.local` 读取凭据；公开网页仅包含音频、匿名评测数据、价格来源和浏览器本地投票。

If you discover a credential in the repository, revoke it first and then report it privately to the repository owner. Do not open a public issue containing the secret.

如果发现仓库中存在凭据，请先撤销凭据，再私下联系仓库所有者；不要在公开 Issue 中粘贴密钥。
