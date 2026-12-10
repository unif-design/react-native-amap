---
sidebar_position: 2
---

# API

所有入口和类型从 `@unif/react-native-amap` 根入口导入。源码产生的 TypeScript 声明为类型依据；不支持深层内部文件导入。

## 完整定位与选点流程

`locate(options?)` 复用 `getCurrentLocation({ includeAddress: false }, options)`，返回库现有的 `LocationObservation`，包括实际取得的 `timestampMs / accuracyMeters / address` 等字段。

`locateWithAddress({ reverseRadiusMeters, aroundRadiusMeters, page, pageSize }, options?)` 先纯定位，再按设备坐标逆地理、查询一页周边，`poi` 取周边第一笔。成功返回 `{ status: 'success', location }`：`location` 保留原生定位字段，`address` 采用逆地理行政地址，`geocode` 保存完整 `ReverseGeocodeData`，`poi` 为实际周边 `PlaceReadView`。失败或取消的 `stage` 区分 `location / places`，未补查旧定位方式。

`openLocationPicker(input, options?)` 在同一个 `MapPickerHost` 上复用原有选点组件。调用方传入 `LocationPickerInput`，不再维护定位、候选和逆地理时序。原有 `MapPicker / openMapPicker` 保留为自定义组合入口。

- 首次进入：纯定位，视野移到设备坐标；周边列表默认选中第一笔，按所选 POI 坐标逆地理一次。
- 重新定位：重复首次进入流程。
- 拖图：按拖图中心逆地理和查询周边，原周边列表保持显示，不进入骨架屏；首笔作为顶部唯一的地图选点，再次拖图替换这一条，首次/重新定位才重建周边列表。完成复用该次逆地理结果。
- 手动勾选：更新选点和视野，完成时按最终 POI 坐标逆地理。
- 预设位置、预选 ID、限定城市、范围检查和确认弹窗依输入执行。搜索防抖由 `debounceMs` 指定；限定城市时等城市解析后才能进入搜索。
- `unmatchedOption` 只在显式配置后显示调用方提供的名称、地址与提示；选中后沿用当前地图坐标，不发完成补全请求。

成功结果为 `{ status: 'success', data: { locate, marker, unmatched? } }`。`locate` 是本轮设备观测或 `null`；`marker` 使用同一原生位置字段并携带 `poi / geocode / address`。POI 的 `id / name` 只在 `poi` 内，库不生成旧 H5 的 `poiId / poiName`。`unmatched: true` 表示明确选中了未匹配选项。

`input` 的范围、分类、预选、面板、确认、重新定位开关和请求尺寸见根导出的 `LocationPickerInput`。`options` 支持取消信号以及下述高级查询策略。`requireLocation` 决定完成时是否要求实际设备观测，库不读取 H5 协议版本。

## 纯地图展示

原生场景从 `@unif/react-native-amap` 引入 `MapView / Marker / Polyline / Circle / getRouteBounds` 及 SDK 对应类型。这是原生 SDK 的公开转出，不增加定位、选点或 Web 替代显示。根入口的 Web 图仍不加载原生 SDK。

`distanceMeters(a, b)` 只计算米制球面距离。坐标可用性和拜访准入规则仍由调用场景判断。

## MapPicker

`MapPicker(props)`、`MapPickerHost({ children? })`、`openMapPicker(config, { signal }?)` 共用选点行为。组件的 `onResult` 与函数 Promise 返回 `MapPickerResult`：

- `success`：`selection: { coordinates, place? }`，只包含实际选择资料。
- `cancelled`：返回、调用信号取消或被下一次函数调用接替。
- `failed`：`error.reason` 为 `invalid_input` 或 `unavailable`，包含中文 `message`。

| 配置                                                | 含义                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------- |
| `initialCameraPosition`                             | SDK 初始视野，独立于查询中心、选择和范围圈                                |
| `initialLocationRequest`                            | 显式配置后执行一次定位；`includeAddress` 必须给定                         |
| `initialQueryCenter`                                | 初始查询中心；缺省时仅采用本轮请求的初始定位                              |
| `initialSelection` / `initialSelectionPresentation` | 原有选择及其展示资料，摘要中的名称和地址可换行                            |
| `selectInitialLocation`                             | 默认启用；已有初始定位可成为待选，不另发定位                              |
| `initialDisplay`                                    | 拖动/缩放开关、位置图层和独立 `circle`                                    |
| `search`                                            | `debounceMs`、查询函数、入口判断 `canEnter` 和 `onClear` / `onExit`       |
| `panel`                                             | `visible`、`unselectedTitle`、`renderAdditionalOptions`                   |
| `beforeConfirm`                                     | 同步或异步返回 `{ canConfirm: true }` 或 `{ canConfirm: false, message }` |
| `getConfirmationOptions`                            | 直接使用 Design `ConfirmOptions`，取消确认保留选点窗口                    |
| `showCompleteButton`                                | 控制完成按钮；不改变选择或业务校验                                        |
| `onReady` / `onInitialLocationResult`               | 地图可操作与初始观测分别交接                                              |

初始定位或当前候选查询加载期间，搜索入口等待就绪。点击时可通过 `search.canEnter()` 检查场景条件，返回 `false` 时停在选点页。

事件还包括 SDK 的 `onLoad / onCameraMove / onCameraIdle / onMapPress / onUserDragStart`，以及 `onUserDragEnd(center, controls)`、`onRequestRelocate(controls)`、`onSelectionChange(selection)`。移动视野不等于用户拖图；业务查询只由显式组合触发。

`MapPickerControls` 提供 SDK 相机操作 `setCenter / moveCamera / setZoom / getCameraPosition`，以及 `updateDisplay / setQueryCenter / setSelection / setCandidates / loadCandidates / restoreCandidates / exitSearch`。`setCandidates` 直接采用已取得的候选数据，不发起查询或显示加载骨架；`loadCandidates` 承接完整列表查询。`setSelection` 返回本次是否实际采用，`signal` 标识操作有效范围。候选与搜索各自取消，旧回调不能覆盖新选择；圈整体替换，地图实例保持。

`MapPickerRow(props)` 供场景的附加候选行使用，同样保留选中、无障碍和点击交接；选中状态只在右侧显示勾选，不改变行背景色。它不构造地点资料。相关类型包括 `MapPickerConfig / MapPickerProps / MapPickerControls / MapPickerResult / MapSelection / MapPickerSelectionPresentation / MapPickerRowProps` 及各输入、事件、搜索、面板与确认类型。

## 定位

```ts
getCurrentLocation({ includeAddress: false }, { signal });
startLocationUpdates(
  { intervalMs: 1000 },
  {
    onLocation(location) {},
    onStopped(reason) {},
  },
  { signal },
);
```

单次返回 `success / cancelled / failed`。持续定位返回 `subscribed` 时，`updates.setInterval(intervalMs)` 可调整请求间隔，`updates.stop()` 可重复结束本轮。`subscribed` 不代表已获得位置；新有效观察接管旧观察，旧句柄与迟到结果不能误停新观察。停止原因是 `stopped / cancelled / replaced`。

`includeAddress` 只影响本次原生单次请求，持续观察不附带地址。`intervalMs` 为 0 到 2147483647 的整数；Android 交给 SDK，iOS 限制事件交付频率，均不保证固定采样。

`LocationObservation` 的经纬度为有限合法坐标，0 合法；时间、精度、海拔、速度、方向、坐标系、地址和来源信息只保留实际值。`projectLocationObservation(value)` 投影同一结构，不用收到事件的时间补采集时间。

失败原因：`invalid_input / permission_denied / unsupported / unavailable / invalid_coordinates`。取消仅结束本次等待；已经发出的原生单次请求按其自身完成后释放，不调用全局 stop。相关类型包括 `LocationCoordinates / LocationObservation / LocationAddress / GetCurrentLocationInput / GetCurrentLocationResult / StartLocationUpdatesInput / StartLocationUpdatesResult / LocationUpdates / LocationCallOptions`。

## 地点查询

| 操作                               | 必需输入                                                                         |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| `searchAround(input, options?)`    | `center`、`radiusMeters`、`keyword`、`page`、`pageSize`                          |
| `searchByKeyword(input, options?)` | `keyword`、`page`、`pageSize`，可给 `center / sortByDistance / city / cityLimit` |
| `getPoiById(id, options?)`         | 地点 ID                                                                          |
| `reverseGeocode(input, options?)`  | `location`、`radiusMeters`、`includeExtensions`                                  |

`keyword` 必须是字符串，可传空字符串；可选 `categories` 用于类别筛选。`options.signal` 取消当前等待。周边、关键词和 ID 查询可传 `options.premium: true` 使用高级 POI。限定关键词搜索城市时一起传入 `city` 和 `cityLimit: true`。这两项功能需要宿主接入对应的原生 SDK 补丁。`options.premiumOnEmpty: true` 时，普通查询成功但结果为空才查询一次高级 POI；普通失败不重查，高级失败保留普通空结果。可通过 `onPremiumQuery({ operation, value, status }, signal)` 接回既有业务上报，库不访问 Portal 的上报接口；取消后不触发上报，上报失败不改变查询结果。未启用时仍只发一次请求。不自动定位、翻页或缓存。page 是 1–100 的整数，pageSize 是 1–25；周边半径 0–50000 米，逆地理半径 0–3000 米。坐标系只接受 GCJ02 或省略，不转换 WGS84；距离排序必须显式给有效中心。

`PlaceQueryResult<T>` 为 `success(data) / cancelled / failed(error)`。保留空字符串、合法零值、部分坐标、缺失列表和空记录位置；成功空对象不被推断为不存在。真实服务的零半径效果仍需单独验证。

查询输入及 `PlaceReadView / PlaceSearchPage / ReverseGeocodeData` 与所有嵌套地点、地址、照片、室内和商业资料类型均从根导出。

## 外部高德

```ts
await openAmap({ action: 'home' }, { sourceApplication: '应用名称', signal });
```

`AmapLaunchRequest` 支持 `home / current_location / marker / navigate / ride / route`；位置携带明确的 `coordinateSystem: 'GCJ02'`。调用方提供 `sourceApplication`，不传平台 scheme 或原始 URI。

验证后构造一次 URI、查询一次、可处理且尚未取消时打开一次。`true` 只表示系统接收打开交接；`false` 表示未打开或打开前取消。打开已发出后保留系统实际结果。非法参数、平台无法保持意图和系统异常保留中文带 code 错误，不跳商店、不改用其他路线，也不自动定位。

## 宿主与初始化类型

`configureAmapHost(host: AmapHost): void` 安装权限、键盘和外部 URL 依赖。`initializeGaode(keys: AmapKeys): void` 接收可选 `iosKey / androidKey`，只使用当前平台原值。`AmapPermissionAccess / AmapPermissionState / AmapKeyboardHost` 定义实际需要的宿主结构。详见[快速开始](./quick-start.md)。

单次定位及地点查询失败时，SDK 的原始 message 或字符串错误原样返回；库自身校验和没有原始文案的失败沿用既有说明。MapPicker 的首次获取、候选查询及拖图错误通过 Toast 提示，列表保持原有空态与默认选项，不展示失败页或重试按钮。
