# final CLI 不可变基线

本目录 final/ 来自 git archive 的 final 解引用提交 565584a3e4bc025920c0ed82414e4cb1a9ab8638，不是复用当前 dist 或把历史日志复制当作新测试。隔离源码/依赖/输出位于项目内被忽略的 .phase2-work/final-随机值，不改变当前源码或 VSCode 文件。

执行脚本：python scripts/phase2/capture-final-baseline.py。检测到 manifest 后拒绝覆盖；要复现，应在另一个项目内隔离检出中执行，不能替换此证据。安装、npm test 和 npm run check 的原始 stdout/stderr 均在 final/，全部 exit 0，测试 45/45 通过。install.stderr 中包含 npm 新版本通知，保留原文，并非安装失败。后续比较 CLI stdout/stderr，不比较耗时等测试日志字节。

三份会话为 section6、section6_1a 和 all-commands。前两份输入/other.svg 从 final 源码读出；第三份输入是本轮 doc/transcript/all-commands.txt 的固定补充会话，覆盖全部19命令、help、中文/浮点、历史、结构编辑与失败路径。每份在隔离 cwd 中运行 Node 编译入口，保留启动横幅、svg> 提示符、尾空格/空行、完整 stdout 和 stderr，不做 trim 或去提示符。输入/输出/SVG 均以 SHA-256 记录在 manifest。

.gitattributes 对该证据目录禁用文本换行转换和尾空白警告，避免 Windows checkout 改变原始字节；并非忽略生产源码的空白问题。输入只含命令/注释，预期输出独立存放。

未来兼容性脚本在无可选插件下，于相同初始 fixture/cwd 执行这些原始输入，Buffer.equals 比较原始 stdout/stderr；不能重新写 manifest 或容忍提示符/帮助排序差异。绝对 cwd 不出现在这些命令输出，跨隔离目录仍可比较。SVG 结果另做语义比较（默认命名和属性缺省也验证）。

本轮只生成 final 基线，不声称未来重构已兼容。版本 B、stats、dir 的新能力 transcript 在其阶段另建，dir 使用固定内容临时目录且日志外置。
