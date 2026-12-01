# Git-history metrics: 565584a → c18aa95

Base: 565584a3e4bc025920c0ed82414e4cb1a9ab8638; target: c18aa950233a52c7e10fbc51970c703273ffda16. No p2 tag is claimed.

| Category | Snapshot | Files | Physical LOC | Nonempty LOC | Functions | Sum CC | Max CC |
|---|---|---:|---:|---:|---:|---:|---:|
| core | before | 33 | 807 | 807 | 207 | 335 | 17 |
| core | after | 53 | 1674 | 1674 | 243 | 460 | 17 |
| core | delta | 20 | 867 | 867 | 36 | 125 | 0 |
| assembly | before | 2 | 46 | 46 | 5 | 10 | 3 |
| assembly | after | 18 | 606 | 606 | 68 | 183 | 19 |
| assembly | delta | 16 | 560 | 560 | 63 | 173 | 16 |
| plugins | before | 31 | 604 | 604 | 90 | 160 | 5 |
| plugins | after | 36 | 952 | 952 | 149 | 225 | 7 |
| plugins | delta | 5 | 348 | 348 | 59 | 65 | 2 |
| vscode | before | 0 | 0 | 0 | 0 | 0 | 0 |
| vscode | after | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | delta | 6 | 167 | 158 | 31 | 56 | 9 |

Comments count as LOC. Trailing newline adds no line. CC: function base 1, if/loops/catch/non-default case/conditional/logical operators +1; nested functions counted separately. Interface signatures have no body and no CC. VSCode is separate. Deltas are arithmetic, including max(after)-max(before).

Tool SHA256: 97a8f41aab49746cecc4a718806fe4990340ed0c955fb72d6eafea901c1f5e02

Responsibility map SHA256: b1ec05e900f82d08be916ee13ccafe6cb4343f2bc0bb00c60b092017a62a422d

Production hashes: b1d681338aac5974dc30a6552dacb02cf260522448fc241dd7d013f8aa1eced8 → 926187e60bc639b5e0aa72699bd971b00a78967810a7bef541fbc173502619dc

Phase 1 Dispatcher/ShapeFactory are classified as core but contained hardcoded assembly dependencies. Responsibility/classification changes and added contracts inflate core LOC; these metrics are not evidence of coverage or proof of OCP.
