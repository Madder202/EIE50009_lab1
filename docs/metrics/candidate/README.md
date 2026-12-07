# Git-history metrics: 565584a → 2d761d6

Base: 565584a3e4bc025920c0ed82414e4cb1a9ab8638; target: 2d761d69883af2e2250a027940ca6ec8fd83385a. No p2 tag is claimed.

| Category | Snapshot | Files | Physical LOC | Nonempty LOC | Functions | Sum CC | Max CC |
|---|---|---:|---:|---:|---:|---:|---:|
| core | before | 33 | 807 | 807 | 207 | 335 | 17 |
| core | after | 53 | 1674 | 1674 | 243 | 460 | 17 |
| core | delta | 20 | 867 | 867 | 36 | 125 | 0 |
| assembly | before | 2 | 46 | 46 | 5 | 10 | 3 |
| assembly | after | 22 | 637 | 635 | 68 | 183 | 19 |
| assembly | delta | 20 | 591 | 589 | 63 | 173 | 16 |
| plugins | before | 31 | 604 | 604 | 90 | 160 | 5 |
| plugins | after | 60 | 1312 | 1281 | 223 | 340 | 7 |
| plugins | delta | 29 | 708 | 677 | 133 | 180 | 2 |
| vscode | before | 0 | 0 | 0 | 0 | 0 | 0 |
| vscode | after | 6 | 167 | 158 | 31 | 56 | 9 |
| vscode | delta | 6 | 167 | 158 | 31 | 56 | 9 |

Comments count as LOC. Trailing newline adds no line. CC: function base 1, if/loops/catch/non-default case/conditional/logical operators +1; nested functions counted separately. Interface signatures have no body and no CC. VSCode is separate. Deltas are arithmetic, including max(after)-max(before).

Tool SHA256: f2a13293c0baad6ca0dfbe2ca8b654d6f2cfa9fa10556cd3dca8866d2b118953

Responsibility map SHA256: 40e277cfd5510d61da9d886cb62af2753888fd269426bf6cc90a677605eaa993

Production hashes: b1d681338aac5974dc30a6552dacb02cf260522448fc241dd7d013f8aa1eced8 → 3d1697518d998c6e1a3890366fa6f551a376c6ca634473b16ecdb157abde6e80

Phase 1 Dispatcher/ShapeFactory are classified as core but contained hardcoded assembly dependencies. Responsibility/classification changes and added contracts inflate core LOC; these metrics are not evidence of coverage or proof of OCP.
