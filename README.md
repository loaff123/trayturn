# TrayTurn

[Open TrayTurn](https://loaff123.github.io/trayturn/) · [简体中文](#简体中文)

Two of ten tasting trays have gone out. Both started with sample 314 followed by 526. Can you still give each sample two turns in every position without moving samples between trays?

TrayTurn finds a serving order for the remaining three-sample trays. In this example all five samples end up evenly placed. Repeats of the same ordered neighbours drop from 15 to 3. Click the 314 → 526 cell to see why that repeat remains.

## Try it

Run from this directory with Node 24. The solver has no runtime packages.

```sh
node cli.mjs demo
node cli.mjs solve examples/citrus.csv > result.json
node cli.mjs verify examples/citrus.csv result.json
node cli.mjs csv examples/citrus.csv > serving.csv
node cli.mjs audit serving.csv
```

Expect `before.cost` of [48,15] and `after.cost` of [15,3] inside `balance`. The serving CSV preserves tray IDs and all submitted sample sets. Verification reruns the planner and checks the full report. The [technical report](REPORT.md) covers independent tests and search limits.

For a local browser session run `python3 -m http.server 3000 --bind 127.0.0.1` in a clean copy and open [the local planner](http://127.0.0.1:3000/). Use HTTP for modules and the web worker. All computation stays in the tab. Save before refreshing.

1. Switch between **Input** and **Plan**. Inspect **Next sample** and **Position**. Select counts to trace affected trays. Arrow keys move through the matrix.
2. Paste a sheet under **Edit CSV**. **Fix** preserves the submitted order. To freeze part of a proposed plan, first use **Use plan as input**, check the sheet and confirm. Keep already served trays locked.
3. **Serving CSV** always gives the recommended plan with locked rows included. **Print flexible trays** produces cards only for rows still open. **Audit JSON** includes the input and both outcomes when a safeguard intervenes. Keep the input with the audit. A balance-only preview disables serving exports.

### Input

```csv
tray,first,second,third,locked
T01,314,526,681,1
T02,314,526,753,1
T03,314,526,842,0
```

This excerpt illustrates the format. Use the [complete ten-tray sheet](examples/citrus.csv) for the example. Use an unquoted comma-separated table with that header and exactly five fields. Each row needs a unique case-sensitive ID starting with an ASCII letter, up to 16 letters, digits, underscores or hyphens. Use three different blind codes from 100 to 999 and the same code for each recurrence of a product. Use 1 for fixed or 0 for flexible. Limits are 120 trays, 16 products and 16,000 input characters. Leave names and the product key off the sheet.

### Read the result

Each cell with c occurrences contributes c(c−1)/2 repeats. First minimize the total over product × position cells. Among ties minimize the total over immediate directed neighbour cells. Compare scores only for the same assignments. A nonzero score can be perfectly balanced.

- **Citrus** illustrates fixed trays and first-order neighbours.
- **Repeated blocks** uses a constructed three-of-seven allocation. Position repeats stay at 63 while neighbour repeats fall from 42 to 7.
- **Split panel** shows why balance can mislead. Nine of 15 direct comparisons cannot be estimated under the model.
- **Conflicting goals** shows why the serving CSV can differ from the best balance-only order. Read `alternative` when non-null, otherwise read `balance`. In this case protection costs one extra position repeat.

The recommendation preserves previously estimable pairwise product differences and at least one residual degree of freedom if the input had any. It can still reduce precision or residual degrees of freedom. Check the before and after numbers. `balance.proven` concerns the unconstrained scores. `protectedProven` concerns the recommendation under the safeguards. A false value means the search stopped without proving optimality.

The additive model includes tray, position, sample and immediate predecessor effects. It cannot account for arbitrary interactions, long carryover or individual fatigue. Arrange random assignment, blinding and washout separately. All included cases are constructed. There are no panel ratings, sensory effect estimates or participant records.

## Reproduce

[Runtime versions](runtime.lock) and [browser test dependencies](requirements.txt) are pinned. The independent checks use Python's standard library and Node. Only the UI checks require Playwright and a system Chromium executable named `chromium`. Use fresh names for outputs.

```sh
node --test test.mjs
node make-samples.mjs | cmp - samples.mjs
python3 -B reference.py
python3 -B rankcheck.py
python3 -B protected.py
node --max-old-space-size=256 benchmark.mjs > run.json
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -B browser.py screenshots
python3 -B release.py TrayTurn.zip
python3 -B release.py --site TrayTurn-site.zip
```

[MIT license](LICENSE). No external data files or libraries are shipped in the static site.

## 简体中文

十盘品评样品已上桌两盘，两盘都是先尝 314，再尝 526。剩下八盘能否只调整顺序，让五种样品在三个位置各出现两次？

TrayTurn 保留每盘原来的三种样品和已固定的顺序。默认案例实现了位置均衡，同向相邻重复从 15 降至 3。点击 314 → 526 可以追溯到已固定的前两盘。

- 在项目目录用 Node 24 运行 `node cli.mjs demo`，或按上方命令启动本地网页并切换简中。求解无需联网。刷新前保存输入和结果。
- 在“编辑 CSV”中粘贴[完整示例](examples/citrus.csv)格式的表格。首列为不重复的托盘号，以英文字母开头，最多 16 位，仅限英文字母、数字、下划线和短横线。中间三列是 100–999 的不同盲码，同一样品沿用同一编号。末列 1 固定输入顺序，0 允许调整。上限为 120 盘、16 种样品、16000 个输入字符。请勿填写姓名。
- 切换输入与方案，在相邻或位置矩阵中点击计数追溯托盘。要固定新方案中的某盘，先用方案替换输入并确认，再点固定。上样 CSV 始终导出推荐表，含固定行。打印只包含可调整托盘。
- 每个格子出现 c 次计 c(c−1)/2 次重复。先最小化同一样品在同一位置的重复，再减少相同前后组合的重复。“分组断开”展示了平衡却无法比较的案例。“目标冲突”展示了为何推荐方案有时多付一次位置重复。
- 推荐表保留原本可估计的样品差异。若原有残差自由度为正，至少保留一个。精度仍可能下降。审计 JSON 中有 alternative 时使用它，否则使用 balance。protectedProven 表示推荐表是否已证最优，搜索受限时只给出可行结果。
- 模型假定托盘、位置、样品和前一样品的影响相加。随机分派、清口间隔、盲法和更长的残留效应需另行处理。示例采用构造数据，未采集真人评分。验证命令见上节，另附[技术报告](REPORT.md)和 [MIT 许可](LICENSE)。
