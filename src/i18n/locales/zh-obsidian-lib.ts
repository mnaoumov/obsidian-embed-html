/**
 * @file
 *
 * The Simplified Chinese strings of `@mnaoumov/obsidian-lib`, which shows them in this plugin's settings tab, notices
 * and dialogs. The library ships English only, so a plugin brings the translation. Most of these strings come from
 * `Custom Attachment Location`, where a contributor translated them.
 */

import type { ObsidianLibLocale } from '../locale.ts';

/**
 * The Simplified Chinese translations of the library's strings.
 */
export const zhObsidianLib: ObsidianLibLocale = {
  asyncWithNotice: {
    operation: '操作',
    runningTime: '已运行 {{duration}} 毫秒…',
    terminateOperation: '你可以点击下方按钮终止操作，但请注意这可能会让仓库处于不一致的状态。',
    timedOut: '操作在 {{duration, number}} 毫秒后超时。'
  },
  bugReport: {
    clipboardCopied: '错误报告太长，无法放进链接，因此已复制到你的剪贴板。请把它粘贴到即将打开的窗体的「Environment」（环境）字段中。',
    continue: '继续',
    copyManuallyMessage: '错误报告太长，无法放进链接，也无法复制到剪贴板。请复制下面的文本，然后粘贴到即将打开的窗体的「Environment」（环境）字段中。',
    copyManuallyTitle: '复制错误报告',
    openIssueForm: '打开问题表单',
    potentiallyPrivate: '可能包含私人数据，例如文件名、笔记或密钥。除非你打开开关，否则不会包含。',
    previewHeading: '下面这段文字会被原样填入问题表单。在你于 GitHub 上提交表单之前，什么都不会发送。',
    reviewMessage: '选择要包含在错误报告中的诊断信息。日志和设置可能包含私人数据，例如文件名、笔记内容、令牌或密码：继续之前请先检查预览。',
    reviewTitle: '检查错误报告'
  },
  bulkOperation: {
    noOperations: '在仓库的 git 仓库中没有找到本插件的批量操作。',
    notActive: '批量操作提交已关闭，或者仓库不在 git 仓库中。',
    recoveredInterrupted: '有批量操作被中断。它的改动已作为 {{operationId}}（中断）提交。',
    resumedAfterRecovery: '{{recoveredOperationId}} 运行期间锁失效了，因此它此前的改动已作为 {{recoveredOperationId}}（中断）提交，其余改动作为 {{operationId}} 提交。要撤销整个操作，需要同时回滚这两次提交。',
    revertConflict: '回滚 {{operationId}} 时遇到冲突而停止，仓库的 git 仓库停在回滚中途：解决冲突后运行 git revert --continue，或运行 git revert --abort 放弃。',
    reverted: '已回滚 {{operationId}}。',
    revertFailed: '回滚 {{operationId}} 失败：{{error}}',
    selectOperation: '选择要撤销的批量操作'
  },
  buttons: {
    cancel: '取消',
    ok: '确定',
    undo: '撤销'
  },
  callout: {
    loadContent: '为标注加载内容'
  },
  changelogNotice: {
    close: '关闭',
    everyUpdate: '每次更新',
    heading: '更新',
    majorAndMinorUpdates: '主要和次要更新',
    majorUpdates: '主要更新',
    never: '从不',
    neverShowAgain: '不再显示',
    showChangelogOnDescription: '插件更新后，哪些更新会显示一条链接到改动内容的通知。主要更新改变版本号的第一位（2.0.0），次要更新改变第二位（1.3.0），其余更新都是修复（1.2.1）。如果某个版本有需要阅读的说明，例如移动了某个设置，那么除「从不」以外的选项都会显示通知。该通知不会在你的工作区上方打开窗口，点击其中的「不再显示」按钮会把此项设为「从不」。',
    showChangelogOnName: '何时显示更新日志',
    updated: '{{pluginName}} 已更新到 {{version}}。',
    whatsNew: '更新内容'
  },
  codeBlockBuilder: {
    copied: '代码块已复制到剪贴板。',
    copy: '复制代码块',
    copyFailed: '无法把代码块复制到剪贴板。',
    insert: '插入到笔记中',
    insertUnavailable: '请在编辑器中打开一篇笔记以插入代码块。',
    invalidValue: '该值与预期的模式不匹配。',
    output: '输出',
    reset: '重置为 {{value}}',
    rootFolder: '（仓库根目录）',
    title: '代码块构建器'
  },
  commandSwitches: {
    allCommandsDescription: '「在菜单中全部隐藏」会把下面每个命令都从右键菜单中移除。「在命令面板中全部隐藏」会把下面每个命令都从命令面板中移除，并停用它们的快捷键。「重置」会重新显示所有命令，并把子菜单设置恢复为默认值。',
    allCommandsName: '所有命令',
    commandDescription: '右键菜单是否提供该命令。此开关不影响命令面板和快捷键。',
    communityPaletteHeading: '命令面板中的社区命令',
    heading: '命令与菜单',
    hideAll: '在菜单中全部隐藏',
    hideAllInPalette: '在命令面板中全部隐藏',
    paletteCommandDescription: '在命令面板中显示。隐藏时，该命令的快捷键不起作用；重新显示后即可恢复使用。',
    paletteHeading: '命令面板中的命令',
    reset: '重置',
    submenuDescription: '本插件添加到右键菜单（编辑器菜单、页边距菜单，以及文件和文件夹菜单）的命令，是否归到同一个条目下、作为子菜单打开。关闭后，每个命令都直接列在菜单中。',
    submenuName: '将命令归入子菜单'
  },
  copyableValue: {
    copy: '复制'
  },
  coreCommandReplacement: {
    conflict: '{{ownerPluginName}} 已经替换了内置命令 {{coreCommandId}}，因此 {{pluginName}} 不会再替换它。',
    disable: '禁用内置的 {{featureName}}',
    keepBoth: '两者都保留',
    notice: '{{pluginName}} 可以替换内置的 {{featureName}}：之后它的快捷键和命令会改为打开 {{pluginName}}，内置命令会从命令面板中移除。',
    replace: '替换内置的 {{featureName}}（推荐）',
    settingDescription: '内置命令 {{commandNames}} 的快捷键会改为打开本插件的命令，内置命令会从命令面板中移除。它们仍会列在快捷键设置中。',
    settingName: '替换内置的 {{featureName}}'
  },
  dataview: {
    itemsPerPage: '每页项数:',
    jumpToPage: '跳转至页数:',
    pageHeader: '第 {{pageNumber, number}} / {{totalPages, number}} 页，共 {{totalItems, number}} 项'
  },
  hotkey: {
    clear: '清除快捷键',
    notSet: '未设置',
    pressHotkey: '请按下快捷键…'
  },
  list: {
    add: '添加',
    empty: '无项目',
    moveDown: '下移',
    moveUp: '上移',
    remove: '移除'
  },
  menu: {
    copy: '复制'
  },
  metadataCache: {
    getBacklinksForFilePath: '获取 {{filePath}} 的反向链接'
  },
  notices: {
    attachmentIsStillUsed: '附件 {{attachmentPath}} 仍然被其他笔记使用。它不会被删除。',
    attachmentRescued: '附件 {{attachmentPath}} 仍被其他笔记使用，已移动到 {{newAttachmentPath}}。',
    closeAriaLabel: '关闭',
    dataFileUnparseable: '设置文件 {{path}} 不是有效的 JSON，因此无法加载其中的设置。该文件未被改动。',
    dataFileUnparseableCopyKept: '设置文件 {{path}} 不是有效的 JSON，因此无法加载其中的设置。该文件未被改动，并在本设备上保留了一份副本。',
    dataFileUnreadable: '无法读取设置文件 {{path}}，因此无法加载其中的设置。该文件未被改动。请关闭再重新启用本插件以重试。',
    failedToOpenUrl: '无法打开 {{url}}',
    pluginLoadPaused: '等待本插件上一次卸载完成，加载已暂停。请稍候…',
    pluginLoadPauseTimedOut: '本插件上一次卸载没有及时完成，因此仍然开始加载了。',
    undoFailed: '撤销失败：{{message}}',
    undone: '已撤销。',
    unhandledError: '未处理的错误发生。请检查控制台以获取更多信息。',
    waitingForObsidianIndexing: '正在等待 Obsidian 完成索引…'
  },
  orphanPrompt: {
    disable: '禁用',
    keep: '保留',
    notice: '已没有启用的插件需要 {{pluginName}}。它原本是为 {{dependentPluginNames}} 安装的。要禁用、卸载还是保留它？',
    uninstall: '卸载'
  },
  pathSettings: {
    invalidGlob: '无效的通配符模式：{{glob}}（{{reason}}）',
    invalidRegularExpression: '无效的正则表达式：{{regExp}}（{{reason}}）',
    trailingEscape: '它以一个未转义的反斜杠结尾',
    unclosedCharacterClass: '字符类 [ 没有用 ] 闭合'
  },
  pluginConflict: {
    blockedNotice: '{{conflictingPluginName}} 启用期间，{{pluginName}} 不会工作。请更新或禁用前者以继续。',
    conflictAppearedNotice: '{{conflictingPluginName}} 现已启用，因此 {{pluginName}} 停止了工作。更新或禁用前者以恢复。',
    disable: '禁用 {{conflictingPluginName}}',
    settingsHeading: '冲突的插件',
    warningNotice: '{{pluginName}} 与 {{conflictingPluginName}} 功能重叠，且都在运行。'
  },
  pluginDependency: {
    alreadyUpToDate: '{{dependencyPluginName}} 已是最新版本，而 {{pluginName}} 需要的是一个尚未发布的版本。',
    belowMinPluginVersionNotice: '{{pluginName}} 需要 {{dependencyPluginName}} {{minPluginVersion}} 或更高版本，而已安装的版本是 {{installedVersion}}。请更新它以恢复。',
    blockedNotice: '在 {{dependencyPluginName}} 安装并启用之前，{{pluginName}} 不会工作。',
    dependencyLostNotice: '{{dependencyPluginName}} 已不可用，因此 {{pluginName}} 停止了工作。恢复它即可继续。',
    noReadableApiNotice: '{{dependencyPluginName}} 已启用，但没有发布 {{pluginName}} 能读取的 API，因此 {{pluginName}} 不会工作。请更新 {{dependencyPluginName}} 以恢复。',
    openDependencySettings: '打开 {{dependencyPluginName}} 设置',
    settingsHeading: '缺少必需的插件',
    unknownVersion: '未知',
    update: '更新 {{dependencyPluginName}}',
    updated: '{{dependencyPluginName}} 已更新。',
    updateFailed: '更新 {{dependencyPluginName}} 失败，详情请查看控制台。',
    versionMismatchNotice: '{{pluginName}} 需要 API 版本符合 {{apiVersionRange}} 的 {{dependencyPluginName}}，而已安装的版本是 {{installedVersion}}。请更新它以恢复。'
  },
  pluginRequirement: {
    enable: '启用 {{requiredPluginName}}',
    enableFailed: '启用 {{requiredPluginName}} 失败，详情请查看控制台。',
    invalidVersionNotice: '{{pluginName}} 需要 {{requiredPluginName}} {{minPluginVersion}} 或更高版本，但无法读取已安装的版本。请更新 {{requiredPluginName}}。',
    notEnabledNotice: '{{pluginName}} 需要 {{requiredPluginName}}，它已安装但未启用。',
    notInstalledNotice: '{{pluginName}} 需要 {{requiredPluginName}}，它尚未安装。',
    notLoadedNotice: '{{pluginName}} 需要 {{requiredPluginName}}，它已启用但未能加载。请重新启用它，或查看控制台中的错误信息。',
    openCommunityPlugins: '打开社区插件',
    outdatedNotice: '{{pluginName}} 需要 {{requiredPluginName}} {{minPluginVersion}} 或更高版本。请更新 {{requiredPluginName}}。',
    shapeMismatchNotice: '{{requiredPluginName}} 正在运行，但形式不是 {{pluginName}} 能用的。请更新 {{requiredPluginName}}。'
  },
  pluginSuggestion: {
    enable: '启用',
    install: '安装并启用',
    installed: '{{pluginName}} 已安装并启用。',
    installFailed: '安装 {{pluginName}} 失败，详情请查看控制台。',
    notNow: '暂不'
  },
  prompt: {
    hideValue: '隐藏该值',
    showValue: '显示该值'
  },
  queue: {
    flushQueue: '清空队列'
  },
  releaseAsset: {
    consentMessage: '{{fileName}}（{{size}}）将从 {{host}} 下载并保存在本设备上，因此只会下载一次。',
    consentMessageUnknownSize: '{{fileName}} 将从 {{host}} 下载并保存在本设备上，因此只会下载一次。',
    consentTitle: '下载 {{fileName}}？',
    download: '下载'
  },
  releaseNotes: {
    fullChangelog: '完整更新日志',
    title: '{{pluginName}} 更新日志'
  },
  renameDeleteHandler: {
    handleDelete: '处理删除：{{filePath}}',
    handleOrphanedRenames: '处理孤立的改名记录',
    handleRename: '处理重命名：{{oldPath}} -> {{newPath}}',
    updatedLinks: '已更新 {{filesCount, number}} 个文件中的 {{linksCount, number}} 个链接。'
  },
  resourceLock: {
    lockedByTooltip: '锁定者',
    lockedNoteTooltip: '操作进行期间，该笔记处于锁定状态。',
    unlockConfirmMessage: '这会取消当前持有该笔记锁定的操作，可能让仓库处于不一致的状态。该笔记的锁定者是：',
    unlockConfirmTitle: '解锁笔记？',
    unlockMenuItem: '解锁'
  },
  settingsManagement: {
    copyManuallyMessage: '无法把设置复制到剪贴板。请复制下面的文本。',
    copyManuallyTitle: '复制设置',
    description: '把所有设置重置为默认值，或以 JSON 形式把设置复制到剪贴板并在本设备或其他设备上导入。重置或导入之前，正在使用的设置会作为恢复副本保留在本设备上。',
    export: '导出到剪贴板',
    exported: '设置已复制到剪贴板。',
    import: '从剪贴板导入',
    importConfirmMessage: '用剪贴板中的设置替换全部设置？剪贴板中没有的设置会被重置为默认值。',
    importConfirmTitle: '导入设置？',
    imported: '设置已导入。',
    importedInvalid: '导入的这些设置无效，在你修正之前将使用它们的默认值：{{propertyNames}}',
    importedUnknown: '导入的这些键不对应任何设置，已被忽略：{{propertyNames}}',
    importFailed: '设置未导入：{{message}}',
    importPasteTitle: '粘贴设置 JSON',
    name: '管理设置',
    recoveryCopies: '恢复副本（{{count}}）',
    recoveryCopiesMessage: '这些设置文件副本是在可能丢失其内容之前保留在本设备上的。可以恢复其中一份，或复制损坏副本的文本手动修复。',
    recoveryCopiesTitle: '本设备上的恢复副本',
    recoveryCopyCopyManuallyMessage: '无法把文本复制到剪贴板。请在下方复制、修复，然后用「从剪贴板导入」按钮导入。',
    recoveryCopyCopyManuallyTitle: '复制恢复副本',
    recoveryCopyCopyText: '复制文本',
    recoveryCopyHeading: '{{date}}：{{reason}}',
    recoveryCopyReasonInvalidJson: '文件已损坏，无法读取',
    recoveryCopyReasonLossyRewrite: '在设置被替换或重写之前保留',
    recoveryCopyRestore: '恢复',
    recoveryCopyRestoreConfirmMessage: '用 {{date}} 保留的副本替换正在使用的设置？正在使用的设置会先作为恢复副本保留。',
    recoveryCopyRestoreConfirmTitle: '恢复这份副本？',
    recoveryCopyRestored: '恢复副本已还原。',
    recoveryCopyRestoreFailed: '恢复副本未能还原：{{message}}',
    recoveryCopyTextCopied: '恢复副本的文本已复制到剪贴板。修复后用「从剪贴板导入」按钮导入。',
    reset: '重置为默认值',
    resetConfirmMessage: '把所有设置重置为默认值？',
    resetConfirmTitle: '重置设置？',
    resetDone: '设置已重置为默认值。'
  },
  settingsPresets: {
    applied: '设置已应用。使用「快速设置」中的「撤销」可恢复之前的设置。',
    appliedChanges: '以下设置已更改：',
    apply: '应用',
    change: '{{name}}：{{oldValue}} → {{newValue}}',
    confirmMessage: '以下设置将会更改，其他设置保持不变。',
    empty: '（空）',
    firstRun: '已安装，但尚未执行任何操作。请使用推荐设置，或自行选择。',
    firstRunNoPresets: '已安装，但尚未执行任何操作。请在设置中开启你需要的功能。',
    goToSettings: '前往设置',
    nothingToChange: '这些设置已在使用中。',
    nothingToUndo: '这些设置之后又被更改过，因此没有可撤销的内容。',
    off: '关',
    on: '开',
    quickSetup: '快速设置',
    refused: '未作任何更改，因为插件拒绝了这些值：{{message}}',
    selectTitle: '你想使用哪些设置？',
    undone: '已恢复之前的设置。',
    useRecommended: '使用推荐设置'
  },
  validation: {
    controlCharacter: '{{name}} 包含控制字符。',
    emptyName: '名称为空。',
    trailingCharacters: '{{name}} 以点或空格结尾，Windows 会把它去掉。',
    unsafeCharacters: '{{name}} 包含不允许的字符：{{characters}}',
    windowsReservedName: '{{name}} 是 Windows 保留的设备名，因此该文件在 Windows 上无法存在。'
  },
  vault: {
    processFile: '处理文件 {{filePath}}'
  }
};
