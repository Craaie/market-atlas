# Market Atlas 全球股市涨跌榜

五年总榜比较 15 个市场 2021-10 至 2026-10 的累计涨跌，按各市场的本币价格指数计算。月度回放覆盖 8 个市场，另取 2021-09 点位计算起始月的单月涨跌。两种视图均可按地区筛选并导出 CSV。

## 数据来源与授权

另外 7 个市场的五年涨跌由各自基准月与截止月的收盘点位计算。两期来源见五年总榜的市场详情和 CSV。

### 月度数据

金融监督管理委员会证券期货局（2022–2026），《证券暨期货市场重要指标》表 30〈世界主要证券市场股价指数比较（月末）〉。

原始统计数据依据[政府资料开放授权条款第 1 版](https://data.gov.tw/license)向公众发布，使用者可以在遵守条款的前提下利用。本项目从以下月报提取表 30 的月度行，选取每个市场的代表指数，并计算累计涨跌与当月涨跌。

- [2021-12 月报](https://www.sfb.gov.tw/ch/home.jsp?id=622&parentpath=0,4,109&mcustomize=important_view.jsp&dataserno=202201100001)
- [2022-12 月报](https://www.sfb.gov.tw/ch/home.jsp?id=622&parentpath=0,4,109&mcustomize=important_view.jsp&dataserno=202301120001)
- [2023-12 月报](https://www.sfb.gov.tw/ch/home.jsp?id=622&parentpath=0,4,109&mcustomize=important_view.jsp&dataserno=202401150001)
- [2024-12 月报](https://www.sfb.gov.tw/ch/home.jsp?id=622&parentpath=0,4,109&mcustomize=important_view.jsp&dataserno=202501150001)
- [2025-12 月报](https://www.sfb.gov.tw/ch/home.jsp?id=622&parentpath=0,4,109&mcustomize=important_view.jsp&dataserno=202601150001)
- [2026-10 月报](https://www.sfb.gov.tw/ch/home.jsp?id=622&parentpath=0,4,109&mcustomize=important_view.jsp&dataserno=202611160001)

## GitHub Pages

将本目录中的文件提交到 GitHub Pages 发布分支的根目录。在仓库的 Settings → Pages 中选择 Deploy from a branch，再选发布分支和 `/(root)`。网站为静态页面，无需运行构建命令。
