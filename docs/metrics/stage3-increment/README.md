# Git-history metrics: 72da115 → c18aa95

Base: 72da1152627d61150fbb3a05b1a0f634727f3792; target: c18aa950233a52c7e10fbc51970c703273ffda16. No p2 tag is claimed.

| Category | Snapshot | Files | Physical LOC | Nonempty LOC | Functions | Sum CC | Max CC |
|---|---|---:|---:|---:|---:|---:|---:|
| core | before | 50 | 1658 | 1658 | 243 | 460 | 17 |
| core | after | 53 | 1674 | 1674 | 243 | 460 | 17 |
| core | delta | 3 | 16 | 16 | 0 | 0 | 0 |
| assembly | before | 6 | 145 | 145 | 21 | 29 | 3 |
| assembly | after | 18 | 606 | 606 | 68 | 183 | 19 |
| assembly | delta | 12 | 461 | 461 | 47 | 154 | 16 |
| plugins | before | 36 | 952 | 952 | 149 | 225 | 7 |
| plugins | after | 36 | 952 | 952 | 149 | 225 | 7 |
| plugins | delta | 0 | 0 | 0 | 0 | 0 | 0 |
| vscode | before | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | after | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | delta | 0 | 0 | 0 | 0 | 0 | 0 |

Comments count as LOC. Trailing newline adds no line. CC: function base 1, if/loops/catch/non-default case/conditional/logical operators +1; nested functions counted separately. Interface signatures have no body and no CC. VSCode is separate. Deltas are arithmetic, including max(after)-max(before).

Tool SHA256: 97a8f41aab49746cecc4a718806fe4990340ed0c955fb72d6eafea901c1f5e02

Responsibility map SHA256: b1ec05e900f82d08be916ee13ccafe6cb4343f2bc0bb00c60b092017a62a422d

Production hashes: d2b8b45991da729b6c7148ed6b86930c3135137d6708e7ee2646752d05390cf0 → 926187e60bc639b5e0aa72699bd971b00a78967810a7bef541fbc173502619dc

Phase 1 Dispatcher/ShapeFactory are classified as core but contained hardcoded assembly dependencies. Responsibility/classification changes and added contracts inflate core LOC; these metrics are not evidence of coverage or proof of OCP.
