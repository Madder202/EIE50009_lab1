# Git-history metrics: 565584a → d9d48c9

Base: 565584a3e4bc025920c0ed82414e4cb1a9ab8638; target: d9d48c954d9fabfe1fd00f50724f7b95eee418f1. No p2 tag is claimed.

| Category | Snapshot | Files | Physical LOC | Nonempty LOC | Functions | Sum CC | Max CC |
|---|---|---:|---:|---:|---:|---:|---:|
| core | before | 33 | 807 | 807 | 207 | 335 | 17 |
| core | after | 50 | 1658 | 1658 | 243 | 460 | 17 |
| core | delta | 17 | 851 | 851 | 36 | 125 | 0 |
| assembly | before | 2 | 46 | 46 | 5 | 10 | 3 |
| assembly | after | 6 | 145 | 145 | 21 | 29 | 3 |
| assembly | delta | 4 | 99 | 99 | 16 | 19 | 0 |
| plugins | before | 31 | 604 | 604 | 90 | 160 | 5 |
| plugins | after | 36 | 952 | 952 | 149 | 225 | 7 |
| plugins | delta | 5 | 348 | 348 | 59 | 65 | 2 |
| vscode | before | 0 | 0 | 0 | 0 | 0 | 0 |
| vscode | after | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | delta | 6 | 167 | 158 | 31 | 56 | 9 |

Comments count as LOC. Trailing newline adds no line. CC: function base 1, if/loops/catch/non-default case/conditional/logical operators +1; nested functions counted separately. Interface signatures have no body and no CC. VSCode is separate. Deltas are arithmetic, including max(after)-max(before).

Tool SHA256: 97a8f41aab49746cecc4a718806fe4990340ed0c955fb72d6eafea901c1f5e02

Responsibility map SHA256: 6e90e62fb6448e51c08e73a1df5d2bbd61c0735a88868abc837487a0574b8311

Production hashes: b1d681338aac5974dc30a6552dacb02cf260522448fc241dd7d013f8aa1eced8 → d2b8b45991da729b6c7148ed6b86930c3135137d6708e7ee2646752d05390cf0

Phase 1 Dispatcher/ShapeFactory are classified as core but contained hardcoded assembly dependencies. Responsibility/classification changes and added contracts inflate core LOC; these metrics are not evidence of coverage or proof of OCP.
