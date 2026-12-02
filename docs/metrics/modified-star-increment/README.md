# Git-history metrics: 75ebdc7 → d4865ec

Base: 75ebdc7e69e4255683023b09546b622a9ea13b0c; target: d4865ec9499eab70ebbf0e1e4dc3b76738e96bc6. No p2 tag is claimed.

| Category | Snapshot | Files | Physical LOC | Nonempty LOC | Functions | Sum CC | Max CC |
|---|---|---:|---:|---:|---:|---:|---:|
| core | before | 53 | 1674 | 1674 | 243 | 460 | 17 |
| core | after | 53 | 1674 | 1674 | 243 | 460 | 17 |
| core | delta | 0 | 0 | 0 | 0 | 0 | 0 |
| assembly | before | 21 | 624 | 623 | 68 | 183 | 19 |
| assembly | after | 22 | 637 | 635 | 68 | 183 | 19 |
| assembly | delta | 1 | 13 | 12 | 0 | 0 | 0 |
| plugins | before | 56 | 1231 | 1211 | 208 | 314 | 7 |
| plugins | after | 60 | 1312 | 1281 | 223 | 340 | 7 |
| plugins | delta | 4 | 81 | 70 | 15 | 26 | 0 |
| vscode | before | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | after | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | delta | 0 | 0 | 0 | 0 | 0 | 0 |

Comments count as LOC. Trailing newline adds no line. CC: function base 1, if/loops/catch/non-default case/conditional/logical operators +1; nested functions counted separately. Interface signatures have no body and no CC. VSCode is separate. Deltas are arithmetic, including max(after)-max(before).

Tool SHA256: f2a13293c0baad6ca0dfbe2ca8b654d6f2cfa9fa10556cd3dca8866d2b118953

Responsibility map SHA256: 40e277cfd5510d61da9d886cb62af2753888fd269426bf6cc90a677605eaa993

Production hashes: 71f1b5703d84978af8195004717640f4558d8cc294d3ccd9753cc41652a7d934 → 3d1697518d998c6e1a3890366fa6f551a376c6ca634473b16ecdb157abde6e80

Phase 1 Dispatcher/ShapeFactory are classified as core but contained hardcoded assembly dependencies. Responsibility/classification changes and added contracts inflate core LOC; these metrics are not evidence of coverage or proof of OCP.
