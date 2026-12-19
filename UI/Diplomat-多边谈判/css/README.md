# 这个目录里的样式已经搬走了

`Diplomat-多边谈判/css/` 下原来的 37 个文件已经整体搬进组件库：

    UI/ui-kit/components/<编号-组件名>/<编号-组件名>.css

`index.html` 现在只引一个入口：

```html
<link rel="stylesheet" href="../ui-kit/kit.css">
```

`kit.css` 里的 34 条 `@import` 顺序就是原来的级联顺序，一个字节都没改（搬的时候做了逐字节校验）。

**改 UI 请去 `UI/ui-kit/components/`**，不要在这个目录里新建样式表——
两个牌桌（本页 + `Diplomat-单文件版`）共用那一套，写在这里只有本页生效。

两份没被页面加载的样式（`34-role-card`、`36-server-integration`）放在
`UI/ui-kit/unused/`，没有搬回来。
