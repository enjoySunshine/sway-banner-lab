sway-banner-lab
npm test

三层横幅图：四列、三层（甲 / 乙 / 丙），用 stack + stackOffsetWiggle 排布。
甲 2 3 2 6 · 乙 1 5 2 1 · 丙 4 1 3 1，自下而上叠加；整组底边随 wiggle 离开零线，
只有第一列的底边落在 0.0000。

  npm run banner   # 生成 img/sway-banner.svg 与 img/sway-banner.png
