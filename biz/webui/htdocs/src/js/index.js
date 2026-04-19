require('./base-css.js');
require('../css/index.css');
require('../css/theme.css');
var $ = require('jquery');
var React = require('react');
var ReactDOM = require('react-dom/client');
var Clipboard = require('clipboard');
var EditorDialog = require('./editor-dialog');
var List = require('./list');
var ListModal = require('./list-modal');
var Network = require('./network');
var About = require('./about');
var Online = require('./online');
var MenuItem = require('./menu-item');
var RecordBtn = require('./record-btn');
var EditorSettings = require('./editor-settings');
var NetworkSettings = require('./network-settings');
var Plugins = require('./plugins');
var dataCenter = require('./data-center');
var util = require('./util');
var protocols = require('./protocols');
var events = require('./events');
var storage = require('./storage');
var Dialog = require('./dialog');
var ListDialog = require('./list-dialog');
var FilterBtn = require('./filter-btn');
var message = require('./message');
var UpdateAllBtn = require('./update-all-btn');
var ContextMenu = require('./context-menu');
var RulesDialog = require('./rules-dialog');
var SyncDialog = require('./sync-dialog');
var LargeDialog = require('./large-dialog');
var JSONDialog = require('./json-dialog');
var MockDialog = require('./mock-dialog');
var IframeDialog = require('./iframe-dialog');
var win = require('./win');
var ServiceBtn = require('./service-btn');
var SaveToServiceBtn = require('./share-via-url-btn');
var ImportDialog = require('./import-dialog');
var ExportDialog = require('./export-dialog');
var HttpsSettings = require('./https-settings');
var ServiceDialog = require('./service-dialog');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var TEMP_LINK_RE = /^(?:[\w-]+:\/\/)?temp(?:\/([\da-z]{64}|blank))?(?:\.[\w-]+)?$/;
var FILE_PATH_RE = /^(?:[\w-]+:\/\/)?((?:[a-z]:[\\/]|\/).+)$/i;
var DEFAULT = 'Default';
var MAX_PLUGINS_TABS = 7;
var MAX_FILE_SIZE = 1024 * 1024 * 128;
var MAX_OBJECT_SIZE = 1024 * 1024 * 36;
var MAX_LOG_SIZE = 1024 * 1024 * 2;
var MAX_REPLAY_COUNT = 100;
var LINK_SELECTOR = '.cm-js-type, .cm-js-http-url, .cm-string, .cm-js-at, .cm-js-weinre, .cm-js-log';
var LINK_RE = /^"(https?:)?(\/\/[^/]\S+)"$/i;
var AT_LINK_RE = /^@(https?:)?(\/\/[^/]\S+)$/i;
var OPTIONS_WITH_SELECTED = [
  'removeSelected',
  'exportWhistleFile'
];
var HIDE_STYLE = { display: 'none' };
var VER_RE = /^(?:\d+)\.(?:\d+)\.(?:\d+)(?:-[\w-]+)?$/;
var search = window.location.search;
var query = util.getQuery();
var isClient = query.mode === 'client';
var clientVersion = isClient && util.isElectron && VER_RE.test(query.v) ? query.v : '';
var hideMenus = !!(query.hideMenus || query.hideMenu);
var hideLeftMenu;
var showTreeView;
var dataUrl;
var TABS = ['Network', 'Rules', 'Values', 'Plugins'];
var TEXT_SUFFIX_RE = /[\w-]\.(?:txt|csv|tsv|json|xml|yaml|yml|ini|conf|log|html|htm|css|js|py|java|c|cpp|h|sh|php|sql|md|markdown|rtf|tex|bib|vcf)$/i;


function getHideStyle(hide) {
  return hide ? HIDE_STYLE: null;
}

function getString(url) {
  return typeof url === 'string' ? url.trim() : '';
}

function isTextFile(url) {
  if (!TEXT_SUFFIX_RE.test(url)) {
    return false;
  }
  var PATH_RE = dataCenter.isWin ? /^(?:[\w-]+:\/\/)?[a-z]:[\\/]/i : /^(?:[\w-]+:\/\/)?\//i;
  return PATH_RE.test(url);
}

window.setWhistleDataUrl = function(url) {
  url = getString(url);
  if (url) {
    if (dataCenter.handleDataUrl) {
      dataCenter.handleDataUrl(url);
    } else {
      dataUrl = url;
    }
    return true;
  }
  return false;
};

window.showWhistleMessage = function(options) {
  message[options.level || options.type || 'info'](options.text || options.msg || options.message);
};

window.showWhistleWebUI = function(name) {
  if (TABS.indexOf(name) !== -1) {
    events.trigger('show' + name);
  }
};

if (/[&#?]showTreeView=(0|false|1|true)(?:&|$|#)/.test(search)) {
  showTreeView = RegExp.$1 === '1' || RegExp.$1 === 'true';
}

if (/[&#?]hideLeft(?:Bar|Menu)=(0|false|1|true)(?:&|$|#)/.test(search)) {
  hideLeftMenu = RegExp.$1 === '1' || RegExp.$1 === 'true';
} else if (/[&#?]showLeft(?:Bar|Menu)=(0|false|1|true)(?:&|$|#)/.test(search)) {
  hideLeftMenu = RegExp.$1 === '0' || RegExp.$1 === 'false';
}

var TOP_BAR_MENUS = [
  {
    name: 'Scroll To Top',
    action: 'top'
  },
  {
    name: 'Scroll To Selected',
    action: 'selected'
  },
  {
    name: 'Scroll To Bottom',
    action: 'bottom'
  }
];

var LEFT_BAR_MENUS = [
  {
    name: 'Clear',
    icon: 'remove'
  },
  {
    name: 'Save',
    icon: 'save-file'
  },
  {
    name: 'Tree View',
    multiple: true
  },
  {
    name: 'Rules',
    multiple: true
  },
  {
    name: 'Plugins',
    multiple: true
  }
];

var RULES_ACTIONS = [
  {
    name: 'Import',
    icon: 'import',
    id: 'importRules',
    title: 'Ctrl[Command] + I'
  },
  {
    name: 'Export',
    icon: 'export',
    id: 'exportRules'
  }
];
var VALUES_ACTIONS = [
  {
    name: 'Import',
    icon: 'import',
    id: 'importValues',
    title: 'Ctrl[Command] + I'
  },
  {
    name: 'Export',
    icon: 'export',
    id: 'exportValues'
  }
];

var ABORT_OPTIONS = [
  {
    name: 'Abort',
    icon: 'ban-circle',
    id: 'abort'
  }
];

function getJsonForm(data, name) {
  var form = new FormData();
  var file = new File([JSON.stringify(data)], 'data.json', { type: 'application/json' });
  form.append(name || 'rules', file);
  return form;
}

function readFileJson(file, cb) {
  if (util.isString(file)) {
    if (file.length > MAX_OBJECT_SIZE) {
      win.alert('File exceeds maximum size limit');
      return cb();
    }
    return cb(parseJSON(file));
  }
  if (!file || !/\.(txt|json|har)$/i.test(file.name)) {
    win.alert('Supported file formats: .txt, .json, .har');
    return cb();
  }

  if (file.size > MAX_OBJECT_SIZE) {
    win.alert('File exceeds maximum size limit');
    return cb();
  }
  util.readFileAsText(file, function(text) {
    cb(parseJSON(text));
  });
}

function handleImportData(file, cb, type) {
  readFileJson(file, function(data) {
    if (!data || util.handleImportData(data, type)) {
      return cb();
    }
    cb(data);
  });
}

function getPageName(options) {
  var hash = location.hash.substring(1);
  if (hash) {
    hash = hash.replace(/[?#].*$/, '');
  } else {
    hash = location.href.replace(/[?#].*$/, '').replace(/.*\//, '');
  }
  if (options.networkMode) {
    return 'network';
  }
  if (options.rulesMode && options.pluginsMode) {
    return 'plugins';
  }
  if (options.rulesOnlyMode) {
    return hash === 'values' ? 'values' : 'rules';
  }
  if (options.rulesMode) {
    return hash === 'network' ? 'rules' : hash;
  }

  if (options.pluginsMode) {
    return hash !== 'plugins' ? 'network' : hash;
  }
  if (isClient && !hash) {
    hash = storage.get('pageName');
    return TABS.indexOf(hash) !== -1 ? hash : 'network';
  }
  return hash;
}

function parseJSON(text) {
  try {
    var obj = JSON.parse(text);
    return obj && typeof obj === 'object' ? obj : null;
  } catch (e) {
    message.error(e.message);
  }
}

function compareSelectedNames(src, target) {
  var srcLen = src.length;
  var i;
  for (i = 0; i < srcLen; i++) {
    if ($.inArray(src[i], target) === -1) {
      return false;
    }
  }
  var targetLen = target.length;
  if (srcLen !== targetLen) {
    for (i = 0; i < targetLen; i++) {
      if ($.inArray(target[i], src) === -1) {
        return false;
      }
    }
  }
  return true;
}

function getKey(url) {
  if (url.indexOf('{') == 0) {
    var index = url.lastIndexOf('}');
    return index > 1 && url.substring(1, index);
  }

  return false;
}

function getValue(url) {
  if (url.indexOf('(') == 0) {
    var index = url.lastIndexOf(')');
    return (index != -1 && url.substring(1, index)) || '';
  }

  return false;
}

function appendList(list, _list) {
  if (!_list.length) {
    return;
  }
  for (var i = 0, len = list.length; i < len; i++) {
    if (util.isGroup(list[i])) {
      _list.unshift(i, 0);
      list.splice.apply(list, _list);
      return;
    }
  }
  list.push.apply(list, _list);
}

function updateData(list, data, modal) {
  var changedList = modal.getChangedList();
  if (!changedList.length) {
    return;
  }
  var hasChanged;
  var _list = [];
  var activeItem;
  changedList.forEach(function(item) {
    var name = item.name;
    var curItem = data[name];
    if (!curItem) {
      data[name] = item;
      _list.push(name);
      if (item.active) {
        activeItem = item;
      }
    } else if (curItem.value != item.value) {
      hasChanged = true;
      data[name] = item;
    }
  });
  appendList(list, _list);
  if (activeItem) {
    list.forEach(function(name) {
      data[name].active = false;
    });
    activeItem.active = true;
  }
  return hasChanged;
}

function getCAType(type) {
  if (type === 'crt' || type === 'pem') {
    return type;
  }
  return 'cer';
}

var Index = function Index(props) {

  // DOM / component refs
  var editorWinRef = React.useRef(null);
  var setReplayCountRef = React.useRef(null);
  var replayCountRef = React.useRef(null);
  var showUpdateTipsDialogRef = React.useRef(null);
  var confirmReloadRef = React.useRef(null);
  var deleteRulesDialogRef = React.useRef(null);
  var deleteValuesDialogRef = React.useRef(null);
  var selectRulesDialogRef = React.useRef(null);
  var selectValuesDialogRef = React.useRef(null);
  var exportSessionsFormRef = React.useRef(null);
  var exportFilenameRef = React.useRef(null);
  var exportFileTypeRef = React.useRef(null);
  var sessionsRef = React.useRef(null);
  var syncDialogRef = React.useRef(null);
  var jsonDialogRef = React.useRef(null);
  var mockDialogRef = React.useRef(null);
  var rulesDialogRef = React.useRef(null);
  var downloadFormRef = React.useRef(null);
  var dataTypeRef = React.useRef(null);
  var filenameRef = React.useRef(null);
  var contentRef = React.useRef(null);
  var iframeDialogRef = React.useRef(null);
  var importDialogRef = React.useRef(null);
  var exportDialogRef = React.useRef(null);
  var networkSettingsRef = React.useRef(null);
  var httpsSettingsRef = React.useRef(null);
  var chooseFileTypeRef = React.useRef(null);
  var sessionsNameRef = React.useRef(null);
  var fileTypeRef = React.useRef(null);
  var recordBtnRef = React.useRef(null);
  var pluginsMenuRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var topContextMenuRef = React.useRef(null);
  var networkMenuItemRef = React.useRef(null);
  var rulesMenuItemRef = React.useRef(null);
  var valuesMenuItemRef = React.useRef(null);
  var pluginsMenuItemRef = React.useRef(null);
  var weinreMenuItemRef = React.useRef(null);
  var helpMenuItemRef = React.useRef(null);
  var aboutDialogRef = React.useRef(null);
  var createRulesInputRef = React.useRef(null);
  var createValuesInputRef = React.useRef(null);
  var editRulesInputRef = React.useRef(null);
  var editValuesInputRef = React.useRef(null);
  var rulesRef = React.useRef(null);
  var rulesSettingsDialogRef = React.useRef(null);
  var valuesSettingsDialogRef = React.useRef(null);
  var networkRef = React.useRef(null);
  var pluginsRef = React.useRef(null);

  // Instance variable refs
  var containerRef = React.useRef(null);
  var autoRefreshRef = React.useRef(null);
  var scrollerAtBottomRef = React.useRef(null);
  var _updateNetworkRef = React.useRef(null);
  var _isAtBottomRef = React.useRef(null);
  var replayListRef = React.useRef(null);
  var currentFoucsItemRef = React.useRef(null);
  var currentFocusRulesRef = React.useRef(null);
  var currentFocusValuesRef = React.useRef(null);
  var _curFocusRulesGroupRef = React.useRef(null);
  var _curFocusRulesItemRef = React.useRef(null);
  var _curFocusValuesGroupRef = React.useRef(null);
  var _curFocusValuesItemRef = React.useRef(null);
  var serverInfoRef = React.useRef(null);
  var showTimerRef = React.useRef(null);
  var hideTimerRef = React.useRef(null);
  var hideNetworkRef = React.useRef(null);
  var hideRulesRef = React.useRef(null);
  var hideValuesRef = React.useRef(null);
  var hidePluginsRef = React.useRef(null);

  // Mutable closure variables (were class-local vars)
  var rulesChanged = false;
  var valuesChanged = false;
  var reloadTimer;

  // After-render callback queue
  var afterRenderRef = React.useRef([]);

  var stateResult = React.useState(function () {
      var modal = props.modal;
      var rules = modal.rules;
      var values = modal.values;
      var server = modal.server;
      var caUrlList = [];
      var caHash = util.getCAHash(server, caUrlList);
      var state = {
        filename: '',
        replayCount: 1,
        tabs: [],
        caType: getCAType(storage.get('caType')),
        caHash: caHash,
        caUrlList: caUrlList,
        allowMultipleChoice: modal.rules && modal.rules.allowMultipleChoice,
        backRulesFirst: modal.rules && modal.rules.backRulesFirst,
        networkMode: !!server.networkMode,
        rulesMode: !!server.rulesMode,
        pluginsMode: !!server.pluginsMode,
        rulesOnlyMode: !!server.rulesOnlyMode,
        ndr: server.ndr,
        ndp: server.ndp,
        drb: server.drb,
        drm: server.drm,
        port: server.port,
        whistleId: server.whistleId,
        version: modal.version
      };
      if (hideLeftMenu !== false) {
        hideLeftMenu = hideLeftMenu || server.hideLeftMenu;
      }
      var pageName = getPageName(state);
      if (!pageName || pageName.indexOf('rules') != -1) {
        state.hasRules = true;
        state.name = 'rules';
      } else if (pageName.indexOf('values') != -1) {
        state.hasValues = true;
        state.name = 'values';
      } else if (pageName.indexOf('plugins') != -1) {
        state.hasPlugins = true;
        state.name = 'plugins';
      } else {
        state.hasNetwork = true;
        state.name = 'network';
      }

      var rulesList = [];
      var rulesOptions = [];
      var rulesData = {};
      var valuesList = [];
      var valuesOptions = [];
      var valuesData = {};

      var rulesTheme = storage.get('rulesTheme');
      var valuesTheme = storage.get('valuesTheme');
      var rulesFontSize = storage.get('rulesFontSize');
      var valuesFontSize = storage.get('valuesFontSize');
      var showRulesLineNumbers = storage.get('showRulesLineNumbers');
      var showValuesLineNumbers = storage.get('showValuesLineNumbers');
      var autoRulesLineWrapping = storage.get('autoRulesLineWrapping');
      var autoValuesLineWrapping = storage.get('autoValuesLineWrapping');
      var selectedName;

      if (rules) {
        selectedName = storage.get('activeRules') || rules.current;
        var selected = !rules.defaultRulesIsDisabled;
        if (!rulesTheme) {
          rulesTheme = rules.theme;
        }
        if (!rulesFontSize) {
          rulesFontSize = rules.fontSize;
        }
        if (!showRulesLineNumbers) {
          showRulesLineNumbers = rules.showLineNumbers ? 'true' : 'false';
        }
        rulesList.push(DEFAULT);
        rulesData.Default = {
          name: DEFAULT,
          fixed: true,
          value: rules.defaultRules,
          selected: selected,
          isDefault: true,
          active: selectedName === DEFAULT
        };

        rulesOptions.push(rulesData.Default);

        rules.list.forEach(function (item) {
          rulesList.push(item.name);
          item = rulesData[item.name] = {
            name: item.name,
            value: item.data,
            selected: item.selected,
            active: selectedName === item.name
          };
          rulesOptions.push(item);
        });
      }

      if (values) {
        selectedName = storage.get('activeValues') || values.current;
        if (!valuesTheme) {
          valuesTheme = values.theme;
        }
        if (!valuesFontSize) {
          valuesFontSize = values.fontSize;
        }
        if (!showValuesLineNumbers) {
          showValuesLineNumbers = values.showLineNumbers ? 'true' : 'false';
        }
        values.list.forEach(function (item) {
          valuesList.push(item.name);
          valuesData[item.name] = {
            name: item.name,
            value: item.data,
            active: selectedName === item.name
          };
          valuesOptions.push({
            name: item.name,
            icon: 'edit'
          });
        });
      }
      var rulesModal = new ListModal(rulesList, rulesData);
      var valuesModal = new ListModal(valuesList, valuesData);
      var networkModal = dataCenter.networkModal;
      dataCenter.setValuesModal(valuesModal);
      dataCenter.rulesModal = rulesModal;
      dataCenter.exportSessions = function(sessions, opts, name) {
        var type;
        if (typeof opts === 'string') {
          type = opts;
        } else if (opts) {
          type = opts.type;
          name = opts.name || name;
        }
        if (type === 'saz' || type === 'fiddler') {
          type = 'Fiddler';
        }
        if (typeof name !== 'string') {
          name = '';
        }
        exportSessions(type, name, sessions);
      };
      state.rulesTheme = rulesTheme;
      state.valuesTheme = valuesTheme;
      state.rulesFontSize = rulesFontSize;
      state.valuesFontSize = valuesFontSize;
      state.showRulesLineNumbers = showRulesLineNumbers === 'true';
      state.showValuesLineNumbers = showValuesLineNumbers === 'true';
      state.autoRulesLineWrapping = !!autoRulesLineWrapping;
      state.foldGutter = storage.get('foldGutter') !== '';
      state.autoValuesLineWrapping = !!autoValuesLineWrapping;
      state.plugins = modal.plugins;
      state.disabledPlugins = modal.disabledPlugins;
      state.disabledAllRules = modal.disabledAllRules;
      state.disabledAllPlugins = modal.disabledAllPlugins;
      state.interceptHttpsConnects = modal.interceptHttpsConnects;
      state.enableHttp2 = modal.enableHttp2;
      state.rules = rulesModal;
      state.network = networkModal;
      state.rulesOptions = rulesOptions;
      state.pluginsOptions = createPluginsOptions(modal.plugins);
      dataCenter.valuesModal = state.values = valuesModal;
      state.valuesOptions = valuesOptions;
      dataCenter.syncData = syncData;
      dataCenter.syncRules = syncRules;
      dataCenter.syncValues = syncValues;

      initPluginTabs(state, modal.plugins);
      if (rulesModal.exists(dataCenter.activeRulesName)) {
        setRulesActive(dataCenter.activeRulesName, rulesModal);
      }
      if (valuesModal.exists(dataCenter.activeValuesName)) {
        setValuesActive(dataCenter.activeValuesName, valuesModal);
      }

      state.networkOptions = [
        {
          name: 'Remove All',
          icon: 'remove',
          id: 'removeAll',
          disabled: true,
          title: 'Ctrl[Command] + X'
        },
        {
          name: 'Remove Selected',
          id: 'removeSelected',
          disabled: true,
          title: 'Ctrl[Command] + D'
        },
        {
          name: 'Remove Unselected',
          id: 'removeUnselected',
          disabled: true,
          title: 'Ctrl[Command] + Shift + D'
        },
        {
          name: 'Import',
          icon: 'import',
          id: 'importSessions',
          title: 'Ctrl[Command] + I'
        },
        {
          name: 'Export',
          icon: 'export',
          id: 'exportWhistleFile',
          disabled: true,
          title: 'Ctrl[Command] + S'
        },
        {
          name: 'Show Tree View',
          icon: 'tree-conifer',
          id: 'toggleView'
        }
      ];
      state.helpOptions = [
        {
          name: 'Website',
          href: util.getDocUrl(),
          icon: 'link'
        },
        {
          name: 'GitHub',
          href: 'https://github.com/avwo/whistle',
          icon: 'github'
        },
        {
          name: 'Update',
          href: util.UPDATE_URL,
          icon: 'refresh'
        },
        {
          name: 'Issue',
          href: 'https://github.com/avwo/whistle/issues/new',
          icon: 'record'
        }
      ];
      protocols.setPlugins(state);
      state.exportFileType = storage.get('exportFileType');
      var showLeftMenu = storage.get('showLeftMenu');
      state.showLeftMenu = showLeftMenu == null ? true : showLeftMenu;
      util.triggerPageChange(state.name);
      if (showTreeView || showTreeView === false) {
        networkModal.setTreeView(showTreeView, true);
      }
      events.on('importSessionsFromUrl', function (_, url) {
        importSessionsFromUrl(url);
      });
      return updateMenuView(state);
    }
  );
  var state = stateResult[0];
  var setState = stateResult[1];

  // stateRef pattern for async callbacks
  var stateRef = React.useRef(state);
  stateRef.current = state;

  // prevName tracking
  var prevNameRef = React.useRef(state.name);
  if (prevNameRef.current === 'network' && state.name !== prevNameRef.current) {
    _isAtBottomRef.current = scrollerAtBottomRef.current && scrollerAtBottomRef.current();
  }
  prevNameRef.current = state.name;

  function setStateWithCb(updates, callback) {
    if (callback) { afterRenderRef.current.push(callback); }
    setState(function (s) { return Object.assign({}, s, updates); });
  }

  function initPluginTabs(state, plugins) {
    plugins = plugins || {};
    var tabs = state.tabs;
    var activeTabs;
    var activeName;
    try {
      activeTabs = JSON.parse(storage.get('activePluginTabList'));
      activeName = storage.get('activePluginTabName');
    } catch (e) {}
    if (!Array.isArray(activeTabs)) {
      return;
    }
    var map = {};
    Object.keys(plugins)
      .forEach(function (name) {
        var plugin = plugins[name];
        name = name.slice(0, -1);
        if (activeTabs.indexOf(name) === -1) {
          return;
        }
        if (activeName === name) {
          state.active = name;
        }
        map[name] = {
          name: name,
          url: plugin.pluginHomepage || 'plugin.' + name + '/'
        };
      });
    activeTabs.forEach(function(name) {
      name = name && map[name];
      name && tabs.push(name);
    });
  };
  function getListByName(name, type) {
    var list = stateRef.current[name].list;
    var data = stateRef.current[name].data;
    return {
      type: type,
      url: location.href,
      list: list.map(function (name) {
        var item = data[name];
        return {
          name: name,
          value: (item && item.value) || ''
        };
      })
    };
  };
  function triggerRulesChange(type) {
    util.triggerListChange('rules', getListByName('rules', type));
  };
  function triggerValuesChange(type) {
    util.triggerListChange('values', getListByName('values', type));
  };
  function syncData(plugin, cb) {
    var state = stateRef.current;
    syncDialogRef.current.show(plugin, state.rules, state.values, cb);
  };
  function syncRules(plugin) {
    syncData(plugin, function() {
      syncDialogRef.current.syncRules(plugin);
    });
  };
  function syncValues(plugin) {
    syncData(plugin, function() {
      syncDialogRef.current.syncValues(plugin);
    });
  };
  function showKVDialog(data, isValues) {
    if (data) {
      syncDialogRef.current.showKVDialog(data, stateRef.current.rules, stateRef.current.values, isValues);
    }
  };
  function createPluginsOptions(plugins) {
    plugins = plugins || {};
    var pluginsOptions = [
      {
        name: 'Home'
      }
    ];
    Object.keys(plugins)
      .sort(function (a, b) {
        var p1 = plugins[a];
        var p2 = plugins[b];
        return (
          util.compare(p1.priority, p2.priority) ||
          util.compare(p2.mtime, p1.mtime) ||
          (a > b ? 1 : -1)
        );
      })
      .forEach(function (name) {
        var plugin = plugins[name];
        pluginsOptions.push({
          name: name.slice(0, -1),
          icon: 'checkbox',
          mtime: plugin.mtime,
          homepage: plugin.homepage,
          latest: plugin.latest,
          hideLongProtocol: plugin.hideLongProtocol,
          hideShortProtocol: plugin.hideShortProtocol,
          path: plugin.path,
          pluginVars: plugin.pluginVars
        });
      });
    return pluginsOptions;
  };
  function reloadRules(data, quite) {
    var selectedName = storage.get('activeRules', true) || data.current;
    var rulesList = [];
    var rulesData = {};
    rulesList.push(DEFAULT);
    rulesData.Default = {
      name: DEFAULT,
      fixed: true,
      value: data.defaultRules,
      selected: !data.defaultRulesIsDisabled,
      isDefault: true,
      active: selectedName === DEFAULT
    };
    data.list.forEach(function (item) {
      rulesList.push(item.name);
      item = rulesData[item.name] = {
        name: item.name,
        value: item.data,
        selected: item.selected,
        active: selectedName === item.name
      };
    });
    var changed = quite && updateData(rulesList, rulesData, stateRef.current.rules);
    stateRef.current.rules.reset(rulesList, rulesData);
    setStateWithCb({});
    return changed;
  };
  function reloadValues(data, quite) {
    var selectedName = storage.get('activeValues', true) || data.current;
    var valuesList = [];
    var valuesData = {};
    data.list.forEach(function (item) {
      valuesList.push(item.name);
      valuesData[item.name] = {
        name: item.name,
        value: item.data,
        active: selectedName === item.name
      };
    });
    var changed = quite && updateData(valuesList, valuesData, stateRef.current.values);
    stateRef.current.values.reset(valuesList, valuesData);
    setStateWithCb({});
    return changed;
  };
  function reloadDataQuite() {
    reloadData(true);
  };
  function reloadData(quite) {
    var dialog = $('.w-reload-data-tips').closest('.w-confirm-reload-dialog');
    var name = dialog.find('.w-reload-data-tips').attr('data-name');
    var isRules = name === 'rules';
    quite = quite === true;
    var handleResponse = function (data, xhr) {
      if (!data) {
        !quite && util.showSystemError(xhr, true);
        return setTimeout(function() {
          events.trigger(isRules ? 'rulesChanged' : 'valuesChanged', true);
        }, 2000);
      }
      if (isRules) {
        if (reloadRules(data, quite)) {
          events.trigger('rulesChanged', true);
        }
        triggerRulesChange('reload');
      } else {
        if (reloadValues(data, quite)) {
          events.trigger('valuesChanged', true);
        }
        triggerValuesChange('reload');
      }
    };
    if (isRules) {
      dataCenter.rules.list(handleResponse);
      events.trigger('reloadRulesRecycleBin');
    } else {
      dataCenter.values.list(handleResponse);
      events.trigger('reloadValuesRecycleBin');
    }
  };
  function showReloadRules(force) {
    if (rulesChanged && stateRef.current.name === 'rules') {
      rulesChanged = false;
      var hasChanged = stateRef.current.rules.hasChanged();
      showReloadDialog(
        'Rules changed. Reload now?',
        hasChanged,
        force
      );
    }
  };
  function showReloadValues(force) {
    if (valuesChanged && stateRef.current.name === 'values') {
      valuesChanged = false;
      var hasChanged = stateRef.current.values.hasChanged();
      showReloadDialog(
        'Values changed. Reload now?',
        hasChanged,
        force
      );
    }
  };
  function showReloadDialog(msg, existsUnsaved, force) {
    var dialog = confirmReloadRef.current;
    clearTimeout(reloadTimer);
    var tips = $('.w-reload-data-tips');
    tips.attr('data-name', stateRef.current.name);
    if (!force && !dialog.isVisible()) {
      reloadTimer = setTimeout(reloadDataQuite, 1000);
      return;
    }
    dialog.show();
    if (existsUnsaved) {
      msg +=
        '<p class="w-confim-reload-note">Warning: Unsaved changes will be lost</p>';
    }
    tips.html(msg);
  };
  function showTab() {
    var pageName = getPageName(stateRef.current);
    if (!pageName || pageName.indexOf('rules') != -1) {
      showRules();
    } else if (pageName.indexOf('values') != -1) {
      showValues();
    } else if (pageName.indexOf('plugins') != -1) {
      showPlugins();
    } else {
      showNetwork();
    }
    storage.set('pageName', pageName || '');
  };
  function switchTab(isBack) {
    var name = stateRef.current.name;
    var tabs = [];
    if (!hideNetworkRef.current) {
      tabs.push('network');
    }
    if (!hideRulesRef.current) {
      tabs.push('rules');
    }
    if (!hideValuesRef.current) {
      tabs.push('values');
    }
    if (!hidePluginsRef.current) {
      tabs.push('plugins');
    }
    var index = tabs.indexOf(name);
    var len = tabs.length;
    if (isBack) {
      index = index - 1;
      if (index < 0) {
        index = len - 1;
      }
    } else {
      index = index + 1;
      if (index >= len) {
        index = 0;
      }
    }
    switch (tabs[index]) {
    case 'network':
      showNetwork();
      break;
    case 'rules':
      showRules();
      break;
    case 'values':
      showValues();
      break;
    case 'plugins':
      showPlugins();
      break;
    }
  };
  function handleDataUrl(url) {
    url = getString(url);
    if (!url) {
      return;
    }
    dataCenter.getRemoteData(url, function(err, data) {
      if (!err) {
        importAnySessions(data);
      }
    });
  };
  function importAnySessions(data) {
    if (data && !util.handleImportData(data)) {
      var isArr = Array.isArray(data);
      if (!isArr && !Array.isArray(data.log && data.log.entries)) {
        isArr = true;
        data = [data];
      }
      if (Array.isArray(data)) {
        dataCenter.addNetworkList(data);
      } else {
        importHarSessions(data);
      }
    }
  };
  function donotShowAgain() {
    dataCenter.donotShowAgain();
  };
  function hideUpdateTipsDialog() {
    $(showUpdateTipsDialogRef.current).modal('hide');
  };
  function getAllRulesText() {
    var text = ' ' + getAllRulesValue();
    return text.replace(/#[^\r\n]*[\r\n]/g, '\n');
  };
  function getLogIdListFromRules() {
    var text = getAllRulesText();
    if (
      (text = text.match(
        /\slog:\/\/(?:\{[^\s]{1,36}\}|[^/\\{}()<>\s]{1,36})\s/g
      ))
    ) {
      var flags = {};
      text = text
        .map(function (logId) {
          logId = util.removeProtocol(logId.trim());
          if (logId[0] === '{') {
            logId = logId.slice(1, -1);
          }
          return logId;
        })
        .filter(function (logId) {
          if (!logId) {
            return false;
          }
          if (!flags[logId]) {
            flags[logId] = 1;
            return true;
          }
          return false;
        });
    }
    return text;
  };
  function getWeinreFromRules() {
    var values = stateRef.current.values;
    var text = getAllRulesText();
    if ((text = text.match(/(?:^|\s)weinre:\/\/[^\s#]+(?:$|\s)/gm))) {
      var flags = {};
      text = text
        .map(function (weinre) {
          weinre = util.removeProtocol(weinre.trim());
          var value = getValue(weinre);
          if (value !== false) {
            return value;
          }
          var key = getKey(weinre);
          if (key !== false) {
            key = values.get(key);
            return key && key.value;
          }
          return weinre;
        })
        .filter(function (weinre) {
          if (!weinre) {
            return false;
          }
          if (!flags[weinre]) {
            flags[weinre] = 1;
            return true;
          }
          return false;
        });
    }
    return text;
  };
  function getValuesFromRules() {
    var text = ' ' + getAllRulesValue();
    if ((text = text.match(/\s(?:[\w-]+:\/\/)?\{[^\s#]+\}/g))) {
      text = text
        .map(function (key) {
          return getKey(util.removeProtocol(key.trim()));
        })
        .filter(function (key) {
          return !!key;
        });
    }
    return text;
  };
  function getAllRulesValue() {
    var result = [];
    var activeList = [];
    var selectedList = [];
    var modal = stateRef.current.rules;
    modal.list.forEach(function (name) {
      var item = modal.get(name);
      var value = item.value || '';
      if (item.active) {
        activeList.push(value);
      } else if (item.selected) {
        selectedList.push(value);
      } else {
        result.push(value);
      }
    });
    modal = stateRef.current.values;
    modal.list.forEach(function (name) {
      if (/\.rules$/.test(name)) {
        result.push(modal.get(name).value);
      }
    });
    return activeList.concat(selectedList).concat(result).join('\r\n');
  };
  function preventBlur(e) {
    e.target.nodeName != 'INPUT' && e.preventDefault();
  };
  function startLoadData(init) {
    if (_updateNetworkRef.current) {
      if (init) {
        _updateNetworkRef.current();
      } else {
        setTimeout(_updateNetworkRef.current, 30);
      }
      return;
    }
    var scrollTimeout;
    var baseDom = $('.w-req-data-list .ReactVirtualized__Grid:first').scroll(
      function () {
        var modal = stateRef.current.network;
        scrollTimeout && clearTimeout(scrollTimeout);
        scrollTimeout = null;
        if (atBottom()) {
          scrollTimeout = setTimeout(function () {
            update(modal, true);
          }, 1000);
        }
      }
    );
    var timeout;
    var con = baseDom[0];
    containerRef.current = baseDom;
    dataCenter.on('data', update);
    function update(modal, _atBottom) {
      modal = modal || stateRef.current.network;
      clearTimeout(timeout);
      timeout = null;
      if (stateRef.current.name != 'network') {
        return;
      }
      _atBottom = _atBottom || atBottom();
      if (modal.update(_atBottom) && _atBottom) {
        timeout = setTimeout(update, 3000);
      }
      if (document.hidden) {
        return;
      }
      setStateWithCb({}, function () {
        _atBottom && scrollToBottom();
      });
    }
    function scrollToBottom(force) {
      if (force || !stateRef.current.network.isTreeView) {
        con.scrollTop = 10000000;
      }
    }
    $(document).on('dblclick', '.w-network-menu-list', function (e) {
      if ($(e.target).hasClass('w-network-menu-list')) {
        if (con.scrollTop < 1) {
          scrollToBottom(true);
        } else {
          con.scrollTop = 0;
        }
      }
    });
    _updateNetworkRef.current = update;
    autoRefreshRef.current = scrollToBottom;
    scrollerAtBottomRef.current = atBottom;
    function atBottom(force) {
      var body = baseDom.find('.ReactVirtualized__Grid__innerScrollContainer')[0];
      if (!body) {
        force && events.trigger('toggleBackToBottomBtn', false);
        return true;
      }
      var height = con.offsetHeight + 5;
      var ctnHeight = body.offsetHeight;
      var isBottom = con.scrollTop + height > ctnHeight;
      events.trigger('toggleBackToBottomBtn', !isBottom && ctnHeight >= height);
      return isBottom;
    }
    events.on('checkAtBottom', atBottom);
  };
  function showPlugins(e) {
    if (stateRef.current.name != 'plugins') {
      setMenuOptionsState();
      hidePluginsOptions();
    } else if (e && !stateRef.current.showLeftMenu) {
      showPluginsOptions();
    }
    setStateWithCb({
      hasPlugins: true,
      name: 'plugins'
    });
    util.changePageName('plugins');
  };
  function handleAction(type) {
    if (type === 'top') {
      containerRef.current[0].scrollTop = 0;
      return;
    }
    if (type === 'bottom') {
      return autoRefreshRef.current(true);
    }
    if (type === 'pause') {
      events.trigger('changeRecordState', type);
      return dataCenter.pauseNetworkRecord();
    }
    var refresh = type === 'refresh';
    if (refresh) {
      events.trigger('changeRecordState');
    } else {
      events.trigger('changeRecordState', 'stop');
    }
    dataCenter.stopNetworkRecord(!refresh);
    if (refresh) {
      return autoRefreshRef.current();
    }
  };
  function showNetwork(e, cb) {
    if (stateRef.current.name == 'network') {
      e && !stateRef.current.showLeftMenu && showNetworkOptions();
      return;
    }
    setMenuOptionsState();
    setStateWithCb(
      {
        hasNetwork: true,
        name: 'network'
      },
      function () {
        startLoadData();
        if (_isAtBottomRef.current) {
          _isAtBottomRef.current = false;
          autoRefreshRef.current && autoRefreshRef.current();
        }
        if (typeof cb === 'function') {
          cb();
        }
      }
    );
    util.changePageName('network');
  };
  function handleNetwork(item, e) {
    var modal = stateRef.current.network;
    if (item.id == 'removeAll') {
      clear();
    } else if (item.id == 'removeSelected') {
      modal.removeSelectedItems();
    } else if (item.id == 'removeUnselected') {
      modal.removeUnselectedItems();
    } else if (item.id == 'exportWhistleFile') {
      exportData();
    } else if (item.id === 'toggleView') {
      toggleTreeView();
    } else if (item.id === 'importSessions') {
      importData();
    }
    hideNetworkOptions();
  };
  function importData() {
    importDialogRef.current.show(stateRef.current.name);
  };
  function getRulesSettings() {
    var state = stateRef.current;
    return {
      type: 'setRulesSettings',
      theme: state.rulesTheme || 'cobalt',
      fontSize: state.rulesFontSize || '14px',
      lineNumbers: !!state.showRulesLineNumbers,
      autoLineWrapping: !!state.autoRulesLineWrapping,
      allowMultipleChoice: !!state.allowMultipleChoice,
      backRulesFirst: !!state.backRulesFirst
    };
  };
  function getValuesSettings() {
    var state = stateRef.current;
    return {
      type: 'setValuesSettings',
      theme: state.valuesTheme || 'cobalt',
      fontSize: state.rulesFontSize || '14px',
      lineNumbers: !!state.showValuesLineNumbers,
      autoLineWrapping: !!state.autoValuesLineWrapping,
      foldGutter: !!state.foldGutter
    };
  };
  function importRulesSettings() {
    importDialogRef.current.show('rulesSettings');
  };
  function exportRulesSettings() {
    exportDialogRef.current.show('rulesSettings', getRulesSettings());
  };
  function importValuesSettings() {
    importDialogRef.current.show('valuesSettings');
  };
  function exportValuesSettings() {
    exportDialogRef.current.show('valuesSettings', getValuesSettings());
  };
  function getInputValue() {
    return util.formatFilename(sessionsNameRef.current.value.trim());
  };
  function filterFilename(e) {
    setStateWithCb({ filename: util.formatFilename(e.target.value) });
  };
  function exportData(e, curItem, filename) {
    switch (stateRef.current.name) {
    case 'network':
      var modal = stateRef.current.network;
      var hasSelected = Array.isArray(curItem) || modal.hasSelected();
      currentFoucsItemRef.current = curItem;
      if (hasSelected) {
        $(chooseFileTypeRef.current).modal('show');
        var input = sessionsNameRef.current;
        if (filename && typeof filename === 'string') {
          input.value = filename;
        }
        setTimeout(function () {
          input.focus();
          input.select();
        }, 500);
      } else {
        message.info('Please select one or more sessions first');
      }
      break;
    case 'rules':
      showAndActiveRules({ id: 'exportRules' });
      break;
    case 'values':
      showAndActiveValues({ id: 'exportValues' });
      break;
    }
  };
  function showService() {
    util.showService(stateRef.current.name);
  };
  function importSessionsFromUrl(url) {
    url && dataCenter.getRemoteData(url, function (err, data) {
      if (!err) {
        importAnySessions(data);
      }
    });
  };
  function handleImportRules(data) {
    if (data && !util.handleImportData(data)) {
      showKVDialog(data);
    }
  };
  function handleImportValues(data) {
    if (data && !util.handleImportData(data)) {
      showKVDialog(data, true);
    }
  };
  function showAndActiveRules(item, e) {
    if (stateRef.current.name === 'rules') {
      switch (item.id) {
      case 'exportRules':
        selectRulesDialogRef.current.show();
        break;
      case 'importRules':
        importData();
        break;
      }
    } else {
      setRulesActive(item.name);
      showRules();
    }
    hideRulesOptions();
  };
  function showRules(e) {
    if (stateRef.current.name != 'rules') {
      setMenuOptionsState();
      hideRulesOptions();
    } else if (e && !stateRef.current.showLeftMenu) {
      showRulesOptions(e);
    }
    setStateWithCb({
      hasRules: true,
      name: 'rules'
    });
    util.changePageName('rules');
  };
  function showAndActiveValues(item, e) {
    if (stateRef.current.name === 'values' && item.id) {
      switch (item.id) {
      case 'exportValues':
        selectValuesDialogRef.current.show();
        break;
      case 'importValues':
        importData();
        break;
      }
    } else {
      var modal = stateRef.current.values;
      var name = item.name;
      if (!modal.exists(name)) {
        dataCenter.values.add({ name: name }, function (data, xhr) {
          if (data && data.ec === 0) {
            var item = modal.add(name);
            setValuesActive(name);
            setStateWithCb({
              activeValues: item
            });
            events.trigger('focusValuesList');
          } else {
            util.showSystemError(xhr);
          }
        });
      } else {
        setValuesActive(name);
      }
      showValues();
    }
    hideValuesOptions();
  };
  function addValue() {
  }
  function showValues(e) {
    if (stateRef.current.name != 'values') {
      setMenuOptionsState();
      hideValuesOptions();
    } else if (e && !stateRef.current.showLeftMenu) {
      showValuesOptions(e);
    }
    setStateWithCb({
      hasValues: true,
      name: 'values'
    });
    util.changePageName('values');
  };
  function showNetworkOptions() {
    if (stateRef.current.name == 'network') {
      setStateWithCb({
        showNetworkOptions: true
      });
    }
  };
  function hideNetworkOptions() {
    setStateWithCb({
      showAbortOptions: false,
      showNetworkOptions: false
    });
  };
  function showAbortOptions() {
    var modal = stateRef.current.network;
    var list = modal.getSelectedList();
    ABORT_OPTIONS[0].disabled = !list || !list.filter(util.canAbort).length;
    setStateWithCb({
      showAbortOptions: true
    });
  };
  function showCreateOptions() {
    setStateWithCb({
      showCreateOptions: true
    });
  };
  function hideCreateOptions() {
    setStateWithCb({
      showCreateOptions: false
    });
  };
  function hideAbortOptions() {
    setStateWithCb({
      showAbortOptions: false
    });
  };
  function showHelpOptions() {
    setStateWithCb({
      showHelpOptions: true
    });
  };
  function hideHelpOptions() {
    setStateWithCb({
      showHelpOptions: false
    });
  };
  function showHasNewVersion(hasNewVersion) {
    setStateWithCb({
      hasNewVersion: hasNewVersion
    });
  };
  function showRulesOptions(e) {
    var rules = stateRef.current.rules;
    var data = rules.data;
    var rulesOptions;
    var rulesList = rules.list;
    if (stateRef.current.name === 'rules') {
      var len = rulesList.length;
      RULES_ACTIONS[0].disabled = len < 2;
      RULES_ACTIONS[1].disabled = len < 1;
      rulesOptions = RULES_ACTIONS;
    } else {
      rulesOptions = [];
      rulesList.forEach(function (name) {
        rulesOptions.push(data[name]);
      });
    }
    setStateWithCb({
      rulesOptions: rulesOptions,
      showRulesOptions: true
    });
  };
  function hideRulesOptions() {
    setStateWithCb({
      showRulesOptions: false
    });
  };
  function showValuesOptions(e) {
    var valuesOptions;
    var valuesList = stateRef.current.values.list;
    if (stateRef.current.name === 'values') {
      var len = valuesList.length;
      VALUES_ACTIONS[0].disabled = len < 2;
      VALUES_ACTIONS[1].disabled = len < 1;
      valuesOptions = VALUES_ACTIONS;
    } else {
      valuesOptions = [];
      var list = getValuesFromRules() || [];
      list = util.unique(valuesList.concat(list));
      var newValues = [];
      list.forEach(function (name) {
        var exists = valuesList.indexOf(name) != -1;
        var item = {
          name: name,
          icon: exists ? 'edit' : 'plus'
        };
        exists ? valuesOptions.push(item) : newValues.push(item);
      });
      valuesOptions = newValues.concat(valuesOptions);
    }
    setStateWithCb({
      valuesOptions: valuesOptions,
      showValuesOptions: true
    });
  };
  function hideValuesOptions() {
    setStateWithCb({
      showValuesOptions: false
    });
  };
  function showAndActivePlugins(option) {
    hidePluginsOptions();
    showPlugins();
    showPluginTab(option.name);
  };
  function showPluginTab(name) {
    var active = 'Home';
    var tabs = stateRef.current.tabs || [];
    if (name && name != active) {
      for (var i = 0, len = tabs.length; i < len; i++) {
        if (tabs[i].name == name) {
          active = name;
          name = null;
          break;
        }
      }
    }
    var plugin = name && stateRef.current.plugins[name + ':'];
    if (plugin) {
      if (tabs.length >= MAX_PLUGINS_TABS) {
        win.alert('Maximum ' + MAX_PLUGINS_TABS + ' tabs allowed');
        return showPlugins();
      }
      active = name;
      if (plugin.pluginHomepage && !plugin.openInPlugins) {
        return window.open(plugin.pluginHomepage);
      }
      tabs.push({
        name: name,
        url: plugin.pluginHomepage || 'plugin.' + name + '/'
      });
    }
    setStateWithCb({
      active: active,
      tabs: tabs
    });
    updatePluginTabInfo(tabs, active);
  };
  function updatePluginTabInfo(tabs, active) {
    tabs = tabs.map(function(tab) {
      return tab.name;
    });
    storage.set('activePluginTabList', JSON.stringify(tabs));
    active && storage.set('activePluginTabName', active);
  };
  function activePluginTab(e) {
    showPluginTab($(e.target).attr('data-name'));
  };
  function closePluginTab(e) {
    var name = $(e.target).attr('data-name');
    var tabs = stateRef.current.tabs || [];
    for (var i = 0, len = tabs.length; i < len; i++) {
      if (tabs[i].name == name) {
        tabs.splice(i, 1);
        var active = stateRef.current.active;
        if (active == name) {
          var plugin = tabs[i] || tabs[i - 1];
          stateRef.current.active = plugin ? plugin.name : null;
        }
        setStateWithCb({
          tabs: tabs
        });
        updatePluginTabInfo(tabs);
        return;
      }
    }
  };
  function showPluginsOptions(e) {
    setStateWithCb({
      showPluginsOptions: true
    });
  };
  function hidePluginsOptions() {
    setStateWithCb({
      showPluginsOptions: false
    });
  };
  function showWeinreOptionsQuick(e) {
    var list = getWeinreFromRules();
    if (!list || !list.length) {
      showAnonymousWeinre();
      return;
    }
    $(e.target).closest('div').addClass('w-menu-wrapper-show');
    util.shakeElem($(weinreMenuItemRef.current));
  };
  function showWeinreOptions(e) {
    var list = (stateRef.current.weinreOptions = getWeinreFromRules() || []);
    stateRef.current.weinreOptions = util.unique(list).map(function (name) {
      return {
        name: name,
        icon: 'console'
      };
    });
    setStateWithCb({
      showWeinreOptions: true
    });
  };
  function hideWeinreOptions() {
    setStateWithCb({
      showWeinreOptions: false
    });
  };
  function setMenuOptionsState(name, callback) {
    var state = {
      showCreateRules: false,
      showCreateValues: false,
      showEditRules: false,
      showEditValues: false,
      showCreateOptions: false
    };
    if (name) {
      state[name] = true;
    }
    setStateWithCb(state, callback);
  };
  function hideRulesInput() {
    setStateWithCb({ showCreateRules: false });
  };
  function hideValuesInput() {
    setStateWithCb({ showCreateValues: false });
  };
  function hideRenameRuleInput() {
    setStateWithCb({ showEditRules: false });
  };
  function hideRenameValueInput() {
    setStateWithCb({ showEditValues: false });
  };
  function showCreateRules(_, group, focusItem) {
    var createRulesInput = createRulesInputRef.current;
    _curFocusRulesGroupRef.current = group;
    _curFocusRulesItemRef.current = focusItem;
    setStateWithCb(
      {
        showCreateRules: true
      },
      function () {
        createRulesInput.focus();
      }
    );
  };
  function showCreateValues(_, group, focusItem) {
    var createValuesInput = createValuesInputRef.current;
    _curFocusValuesGroupRef.current = group;
    _curFocusValuesItemRef.current = focusItem;
    setStateWithCb(
      {
        showCreateValues: true
      },
      function () {
        createValuesInput.focus();
      }
    );
  };
  function showHttpsSettingsDialog() {
    httpsSettingsRef.current.show();
  };
  function interceptHttpsConnects(e) {
    var checked = e.target.checked;
    dataCenter.interceptHttpsConnects(
      { interceptHttpsConnects: checked ? 1 : 0 },
      function (data, xhr) {
        if (data && data.ec === 0) {
          stateRef.current.interceptHttpsConnects = checked;
          dataCenter.isCapture = checked ? 1 : 0;
          events.trigger('reqTabsChange');
          events.trigger('resTabsChange');
        } else {
          util.showSystemError(xhr);
        }
        setStateWithCb({});
      }
    );
  };
  function enableHttp2(e) {
    if (!dataCenter.supportH2) {
      win.confirm(
        'HTTP/2 requires Node.js LTS version v16+. Please upgrade',
        function (sure) {
          sure && window.open('https://nodejs.org/');
          setStateWithCb({});
        }
      );
      return;
    }
    var checked = e.target.checked;
    dataCenter.enableHttp2(
      { enableHttp2: checked ? 1 : 0 },
      function (data, xhr) {
        if (data && data.ec === 0) {
          stateRef.current.enableHttp2 = checked;
        } else {
          util.showSystemError(xhr);
        }
        setStateWithCb({});
      }
    );
  };
  function createRules(e) {
    if (e.keyCode != 13 && e.type != 'click') {
      return;
    }
    var target = createRulesInputRef.current;
    var name = target.value.trim();
    if (!name) {
      message.error('The name is required');
      return;
    }
    var modal = stateRef.current.rules;
    var type = e && e.target.getAttribute('data-type');
    var isGroup;
    if (type === 'group') {
      isGroup = true;
      name = '\r' + name;
    }
    if (modal.exists(name)) {
      message.error('The name \'' + name + '\' is already in use');
      return;
    }
    var addToTop = type === 'top' ? 1 : '';
    var groupItem = _curFocusRulesGroupRef.current;
    var focusItem = _curFocusRulesItemRef.current;
    var params = { name: name, addToTop: addToTop };
    if (isGroup) {
      var focusName = focusItem && focusItem.name;
      if (focusName) {
        if (focusName === 'Default') {
          focusName = stateRef.current.rules.list[1];
        }
        params.focusName = focusName;
      }
    } else if (groupItem) {
      params.groupName = groupItem.name;
    }
    dataCenter.rules.add(params, function (data, xhr) {
      if (data && data.ec === 0) {
        var item = modal[addToTop ? 'unshift' : 'add'](name);
        target.value = '';
        target.blur();
        var toName = params.focusName;
        if (toName) {
          modal.moveTo(name, toName);
        } else {
          modal.moveToGroup(name, params.groupName, addToTop);
        }
        if (isGroup) {
          if (item) {
            item._isNewGroup = true;
          }
        } else {
          setRulesActive(name);
        }
        params.groupName && events.trigger('expandRulesGroup', params.groupName);
        setStateWithCb(isGroup ? {} : {
          activeRules: item
        });
        triggerRulesChange('create');
      } else {
        util.showSystemError(xhr);
      }
    }
    );
  };
  function createValues(e) {
    if (e.keyCode != 13 && e.type != 'click') {
      return;
    }
    var target = createValuesInputRef.current;
    var name = target.value.trim();
    if (!name) {
      message.error('The name is required');
      return;
    }
    if (/\s/.test(name)) {
      message.error('Spaces are not allowed in the name');
      return;
    }
    if (/#/.test(name)) {
      message.error('Special character \'#\' is not allowed in the name');
      return;
    }
    var modal = stateRef.current.values;
    var type = e && e.target.getAttribute('data-type');
    var isGroup;
    if (type === 'group') {
      isGroup = true;
      name = '\r' + name;
    }
    if (modal.exists(name)) {
      message.error('The name \'' + name + '\' is already in use');
      return;
    }
    var groupItem = _curFocusValuesGroupRef.current;
    var focusItem = _curFocusValuesItemRef.current;
    var params = { name: name };
    if (isGroup) {
      if (focusItem) {
        params.focusName = focusItem.name;
      }
    } else if (groupItem) {
      params.groupName = groupItem.name;
    }
    dataCenter.values.add(params, function (data, xhr) {
      if (data && data.ec === 0) {
        var item = modal.add(name);
        target.value = '';
        target.blur();
        var toName = params.focusName;
        if (toName) {
          modal.moveTo(name, toName);
        } else {
          modal.moveToGroup(name, params.groupName);
        }
        if (isGroup) {
          if (item) {
            item._isNewGroup = true;
          }
        } else {
          setValuesActive(name);
        }
        params.groupName && events.trigger('expandValuesGroup', params.groupName);
        setStateWithCb(isGroup ? {} : {
          activeValues: item
        });
        triggerValuesChange('create');
      } else {
        util.showSystemError(xhr);
      }
    });
  };
  function showEditRules(item) {
    currentFocusRulesRef.current = item;
    var modal = stateRef.current.rules;
    var activeItem = item || modal.getActive();
    if (!activeItem || activeItem.isDefault) {
      return;
    }
    var editRulesInput = editRulesInputRef.current;
    editRulesInput.value = activeItem.name;
    setStateWithCb(
      {
        showEditRules: true,
        selectedRule: activeItem
      },
      function () {
        editRulesInput.select();
        editRulesInput.focus();
      }
    );
  };
  function showEditValuesByDBClick(item) {
    !item.changed && showEditValues();
  };
  function showEditValues(item) {
    currentFocusValuesRef.current = item;
    var modal = stateRef.current.values;
    var activeItem = item || modal.getActive();
    if (!activeItem || activeItem.isDefault) {
      return;
    }
    var editValuesInput = editValuesInputRef.current;
    editValuesInput.value = activeItem.name;
    setStateWithCb(
      {
        showEditValues: true,
        selectedValue: activeItem
      },
      function () {
        editValuesInput.select();
        editValuesInput.focus();
      }
    );
  };
  function editRules(e) {
    if (e.keyCode != 13 && e.type != 'click') {
      return;
    }
    var modal = stateRef.current.rules;
    var activeItem = currentFocusRulesRef.current || modal.getActive();
    if (!activeItem) {
      return;
    }
    var target = editRulesInputRef.current;
    var isGroup = util.isGroup(activeItem.name);
    var name = (isGroup ? '\r' : '') + target.value.trim();
    if (!name) {
      message.error('The name is required');
      return;
    }
    if (modal.exists(name)) {
      message.error('The name \'' + name + '\' is already in use');
      return;
    }
    var curName = activeItem.name;
    dataCenter.rules.rename(
      { name: curName, newName: name },
      function (data, xhr) {
        if (data && data.ec === 0) {
          modal.rename(curName, name);
          target.value = '';
          target.blur();
          !isGroup && setRulesActive(name);
          events.trigger('rulesNameChanged', [curName, name]);
          setStateWithCb({ activeRules: modal.getActive() });
          triggerRulesChange('rename');
        } else {
          util.showSystemError(xhr);
        }
      }
    );
  };
  function editValues(e) {
    if (e.keyCode != 13 && e.type != 'click') {
      return;
    }
    var modal = stateRef.current.values;
    var activeItem = currentFocusValuesRef.current || modal.getActive();
    if (!activeItem) {
      return;
    }
    var target = editValuesInputRef.current;
    var isGroup = util.isGroup(activeItem.name);
    var name = (isGroup ? '\r' : '') + target.value.trim();
    if (!name) {
      message.error('The name is required');
      return;
    }
    if (modal.exists(name)) {
      message.error('The name \'' + name + '\' is already in use');
      return;
    }
    var curName = activeItem.name;
    dataCenter.values.rename(
      { name: curName, newName: name },
      function (data, xhr) {
        if (data && data.ec === 0) {
          modal.rename(curName, name);
          target.value = '';
          target.blur();
          !isGroup && setValuesActive(name);
          events.trigger('valuesNameChanged', [curName, name]);
          setStateWithCb({ activeValues: modal.getActive() });
          triggerValuesChange('rename');
        } else {
          util.showSystemError(xhr);
        }
      }
    );
  };
  function getActiveRuleName() {
    var modal = stateRef.current.rules;
    var activeItem = modal.getActive();
    return activeItem ? activeItem.name : '';
  };
  function showAnonymousWeinre() {
    openWeinre();
  };
  function showWeinre(options) {
    openWeinre(options.name);
  };
  function openWeinre(name) {
    window.open('weinre/client/#' + (name || 'anonymous'));
    setStateWithCb({
      showWeinreOptions: false
    });
  };
  function openLog(id) {
    if (!hideNetworkRef.current) {
      showNetwork(null, function() {
        events.trigger('showLog', id);
      });
    }
  };
  function onClickRulesOption(item) {
    item.selected ? unselectRules(item) : selectRules(item);
  };
  function selectRules(item) {
    if (util.isGroup(item.name)) {
      return;
    }
    dataCenter.rules[item.isDefault ? 'enableDefault' : 'select'](
      item,
      function (data, xhr) {
        if (data && data.ec === 0) {
          reselectRules(data);
          stateRef.current.rules.setChanged(item.name, false);
          setStateWithCb({});
          triggerRulesChange('save');
          if (data.changed) {
            events.trigger('rulesChanged');
          }
          if (stateRef.current.disabledAllRules) {
            win.confirm(
              'Rules are currently disabled. Enable them now?',
              function (sure) {
                if (sure) {
                  dataCenter.rules.disableAllRules(
                    { disabledAllRules: 0 },
                    function (data, xhr) {
                      if (data && data.ec === 0) {
                        stateRef.current.disabledAllRules = false;
                        setStateWithCb({});
                      } else {
                        util.showSystemError(xhr);
                      }
                    }
                  );
                }
              }
            );
          }
        } else {
          util.showSystemError(xhr);
        }
      }
    );
    return false;
  };
  function selectRulesByOptions(e) {
    var item = stateRef.current.rules.data[$(e.target).attr('data-name')];
    this[e.target.checked ? 'selectRules' : 'unselectRules'](item);
  };
  function unselectRules(item) {
    dataCenter.rules[item.isDefault ? 'disableDefault' : 'unselect'](
      item,
      function (data, xhr) {
        if (data && data.ec === 0) {
          reselectRules(data);
          triggerRulesChange('unselect');
          setStateWithCb({});
        } else {
          util.showSystemError(xhr);
        }
      }
    );
    return false;
  };
  function reselectRules(data, autoUpdate) {
    stateRef.current.rules.clearAllSelected();
    setSelected(
      stateRef.current.rules,
      'Default',
      !data.defaultRulesIsDisabled,
      autoUpdate
    );
    data.list.forEach(function (name) {
      setSelected(stateRef.current.rules, name, true, autoUpdate);
    });
  };
  function saveValues(item) {
    if (!item.changed || util.isGroup(item.name)) {
      return;
    }
    dataCenter.values.add(item, function (data, xhr) {
      if (data && data.ec === 0) {
        setSelected(stateRef.current.values, item.name);
        triggerValuesChange('save');
      } else {
        util.showSystemError(xhr);
      }
    });
    return false;
  };
  function setSelected(modal, name, selected, autoUpdate) {
    if (modal.setSelected(name, selected)) {
      if (!autoUpdate) {
        modal.setChanged(name, false);
      }
      setStateWithCb({
        curSelectedName: name
      });
    }
  };
  function replayCountChange(e) {
    var count = e.target.value.replace(/^\s*0*|[^\d]+/, '');
    var replayCount = count.slice(0, 3);
    if (replayCount > MAX_REPLAY_COUNT) {
      replayCount = MAX_REPLAY_COUNT;
    }
    setStateWithCb({ replayCount: replayCount });
  };
  function clickReplay(e) {
    if (e.shiftKey) {
      events.trigger('replaySessions', [null, e.shiftKey]);
    } else {
      replay(e);
    }
  };
  function replay(e, list, count) {
    var modal = stateRef.current.network;
    list = Array.isArray(list) ? list : modal.getSelectedList();
    if (!list || !list.length) {
      return;
    }
    enableRecord();
    var replayReq = function (item, repeatCount) {
      var req = item.req;
      dataCenter.compose({
        repeatCount: repeatCount,
        useH2: item.useH2 ? 1 : '',
        url: item.url,
        headers: util.getOriginalReqHeaders(item),
        method: req.method,
        base64: req.base64
      });
    };
    var map;
    if (count > 1) {
      replayReq(list[0], Math.min(count, MAX_REPLAY_COUNT));
    } else {
      map = {};
      list.slice(0, MAX_REPLAY_COUNT).forEach(function (item) {
        map[item.id] = 1;
        replayReq(item);
      });
    }
    if (modal.isTreeView) {
      var dataId = dataCenter.lastSelectedDataId;
      if (!dataId) {
        return;
      }
      if (!map) {
        return events.trigger('replayTreeView', [dataId, count]);
      }
      var node = dataId && modal.getTreeNode(dataId);
      node = node && node.parent;
      if (!node) {
        return;
      }
      count = 0;
      node.children.forEach(function (item) {
        item = item.data;
        if (item && map[item.id]) {
          ++count;
        }
      });
      events.trigger('replayTreeView', [dataId, count]);
    } else if (autoRefreshRef.current) {
      autoRefreshRef.current();
    }
  };
  function enableRecord() {
    recordBtnRef.current.enable();
    events.trigger('changeRecordState');
  };
  function composer() {
    events.trigger('composer');
  };
  function clear() {
    var modal = stateRef.current.network;
    setStateWithCb({
      network: modal.clear()
    });
  };
  function removeRulesBatch(list) {
    dataCenter.rules.remove({ list: list }, function (data, xhr) {
      if (data && data.ec === 0) {
        var nextItem;
        var modal = stateRef.current.rules;
        list.forEach(function(name) {
          var item = modal.data[name] || '';
          if (item.active) {
            nextItem = modal.getSibling(name);
            nextItem && setRulesActive(nextItem.name);
          }
          modal.remove(name);
        });
        nextItem && events.trigger('expandRulesGroup', nextItem.name);
        setStateWithCb(nextItem ? { activeRules: nextItem } : {});
        triggerRulesChange('remove');
        events.trigger('focusRulesList');
      } else {
        util.showSystemError(xhr);
      }
    });
    deleteRulesDialogRef.current.hide();
  };
  function removeValuesBatch(list) {
    dataCenter.values.remove({ list: list }, function (data, xhr) {
      if (data && data.ec === 0) {
        var nextItem;
        var modal = stateRef.current.values;
        list.forEach(function(name) {
          var item = modal.data[name] || '';
          if (item.active) {
            nextItem = modal.getSibling(name);
            nextItem && setValuesActive(nextItem.name);
          }
          modal.remove(name);
        });
        nextItem && events.trigger('expandValuesGroup', nextItem.name);
        setStateWithCb(nextItem ? { activeValues: nextItem } : {});
        triggerValuesChange('remove');
        events.trigger('focusValuesList');
      } else {
        util.showSystemError(xhr);
      }
    });
    deleteValuesDialogRef.current.hide();
  };
  function removeRules(item) {
    var modal = stateRef.current.rules;
    var activeItem = item || modal.getActive();
    if (activeItem && !activeItem.isDefault) {
      deleteRulesDialogRef.current.show(activeItem.name);
    }
  };
  function removeValues(item) {
    var modal = stateRef.current.values;
    var activeItem = item || modal.getActive();
    if (activeItem && !activeItem.isDefault) {
      deleteValuesDialogRef.current.show(activeItem.name);
    }
  };
  function setRulesActive(name, modal) {
    modal = modal || stateRef.current.rules;
    storage.set('activeRules', name);
    modal.setActive(name);
  };
  function setValuesActive(name, modal) {
    modal = modal || stateRef.current.values;
    storage.set('activeValues', name);
    modal.setActive(name);
  };
  function showRulesSettings() {
    $(rulesSettingsDialogRef.current).modal('show');
  };
  function showValuesSettings() {
    $(valuesSettingsDialogRef.current).modal('show');
  };
  function toggleLeftMenu() {
    var showLeftMenu = !stateRef.current.showLeftMenu;
    setStateWithCb({
      showLeftMenu: showLeftMenu
    });
    storage.set('showLeftMenu', showLeftMenu ? 1 : '');
    events.trigger('editorResize');
  };
  function handleCreate() {
    stateRef.current.name == 'rules'
      ? showCreateRules()
      : showCreateValues();
  };
  function saveRulesOrValues() {
    var state = stateRef.current;
    var list;
    var isRules = state.name == 'rules';
    if (isRules) {
      list = state.rules.getChangedList();
      var active = state.rules.getActive();
      if (active && !active.selected && list.indexOf(active) === -1) {
        list.push(active);
      }
      if (list.length) {
        list.forEach(function (item) {
          selectRules(item);
        });
        setStateWithCb({});
      }
    } else {
      list = state.values.getChangedList();
      if (list.length) {
        list.forEach(function (item) {
          saveValues(item);
        });
        setStateWithCb({});
      }
    }
  };
  function onClickMenu(e) {
    var target = $(e.target).closest('a');
    var state = stateRef.current;
    var isRules = state.name == 'rules';
    if (target.hasClass('w-edit-menu')) {
      isRules ? showEditRules() : showEditValues();
    } else if (target.hasClass('w-delete-menu')) {
      isRules ? removeRules() : removeValues();
    } else if (target.hasClass('w-save-menu')) {
      saveRulesOrValues();
    }
  };
  function showSettings() {
    var pageName = stateRef.current.name;
    if (pageName === 'rules') {
      showRulesSettings();
      return;
    }
    if (pageName === 'values') {
      showValuesSettings();
      return;
    }
    if (pageName === 'network') {
      networkSettingsRef.current.showDialog();
    }
  };
  function activeRules(item) {
    storage.set('activeRules', item.name);
    setStateWithCb({ activeRules: item });
  };
  function activeValues(item) {
    storage.set('activeValues', item.name);
    setStateWithCb({ activeValues: item });
  };
  function onRulesThemeChange(e) {
    var theme = e.target.value;
    storage.set('rulesTheme', theme);
    setStateWithCb({
      rulesTheme: theme
    });
  };
  function onValuesThemeChange(e) {
    var theme = e.target.value;
    storage.set('valuesTheme', theme);
    setStateWithCb({
      valuesTheme: theme
    });
  };
  function onRulesFontSizeChange(e) {
    var fontSize = e.target.value;
    storage.set('rulesFontSize', fontSize);
    setStateWithCb({
      rulesFontSize: fontSize
    });
  };
  function onValuesFontSizeChange(e) {
    var fontSize = e.target.value;
    storage.set('valuesFontSize', fontSize);
    setStateWithCb({
      valuesFontSize: fontSize
    });
  };
  function onRulesLineNumberChange(e) {
    var checked = e.target.checked;
    storage.set('showRulesLineNumbers', checked);
    setStateWithCb({
      showRulesLineNumbers: checked
    });
  };
  function onValuesLineNumberChange(e) {
    var checked = e.target.checked;
    storage.set('showValuesLineNumbers', checked);
    setStateWithCb({
      showValuesLineNumbers: checked
    });
  };
  function showFoldGutter(e) {
    var checked = e.target.checked;
    storage.set('foldGutter', checked ? '1' : '');
    setStateWithCb({ foldGutter: checked });
  };
  function onRulesLineWrappingChange(e) {
    var checked = e.target.checked;
    storage.set('autoRulesLineWrapping', checked ? 1 : '');
    setStateWithCb({
      autoRulesLineWrapping: checked
    });
  };
  function onValuesLineWrappingChange(e) {
    var checked = e.target.checked;
    storage.set('autoValuesLineWrapping', checked ? 1 : '');
    setStateWithCb({
      autoValuesLineWrapping: checked
    });
  };
  function confirmDisableAllRules(e) {
    var state = stateRef.current;
    var dialog;
    if (state.disabledAllRules || (!e && (dialog = $('.w-win-dialog[data-confirm-flag=rules]')).is(':visible'))) {
      disableAllRules();
      dialog && dialog.modal('hide');
    } else {
      win.confirm('Do you confirm disabling all rules?', function (sure) {
        sure && disableAllRules();
      }, false, 'rules');
    }
    e && e.preventDefault();
  };
  function confirmDisableAllPlugins(e) {
    var state = stateRef.current;
    var dialog;
    if (state.disabledAllPlugins || (!e && (dialog = $('.w-win-dialog[data-confirm-flag=plugins]')).is(':visible'))) {
      disableAllPlugins();
      dialog && dialog.modal('hide');
    } else {
      win.confirm('Do you confirm disabling all plugins?', function (sure) {
        sure && disableAllPlugins();
      }, false, 'plugins');
    }
    e && e.preventDefault();
  };
  function disableAllRules(e, callback) {
    var state = stateRef.current;
    var checked = !state.disabledAllRules;
    dataCenter.rules.disableAllRules(
      { disabledAllRules: checked ? 1 : 0 },
      function (data, xhr) {
        if (data && data.ec === 0) {
          state.disabledAllRules = checked;
          setStateWithCb({});
          if (typeof callback === 'function') {
            callback(checked);
          }
        } else {
          util.showSystemError(xhr);
        }
      }
    );
    e && e.preventDefault();
  };
  function disableAllPlugins(e, callback) {
    var state = stateRef.current;
    var checked = !state.disabledAllPlugins;
    dataCenter.plugins.disableAllPlugins(
      { disabledAllPlugins: checked ? 1 : 0 },
      function (data, xhr) {
        if (data && data.ec === 0) {
          state.disabledAllPlugins = checked;
          protocols.setPlugins(state);
          setStateWithCb({});
          if (typeof callback === 'function') {
            callback(checked);
          }
        } else {
          util.showSystemError(xhr);
        }
      }
    );
    e && e.preventDefault();
  };
  function setPluginState(name, disabled) {
    if (stateRef.current.ndp) {
      return message.info('Plugin disabling is restricted');
    }
    dataCenter.plugins.disablePlugin(
      {
        name: name,
        disabled: disabled ? 1 : 0
      },
      function (data, xhr) {
        if (data && data.ec === 0) {
          stateRef.current.disabledPlugins = data.data;
          dataCenter.setDisabledPlugins(data.data);
          protocols.setPlugins(stateRef.current);
          setStateWithCb({});
        } else {
          util.showSystemError(xhr);
        }
      }
    );
  };
  function disablePlugin(e) {
    var target = e.target;
    setPluginState($(target).attr('data-name'), !target.checked);
  };
  function abort(list) {
    if (!Array.isArray(list)) {
      var modal = stateRef.current.network;
      list = modal.getSelectedList();
    }
    if (list) {
      list = list.map(function (item) {
        if (util.canAbort(item)) {
          return item.id;
        }
      });
      if (list.length) {
        dataCenter.abort({ list: list.join() });
      }
    }
    hideAbortOptions();
  };
  function allowMultipleChoice(e) {
    setMultipleCohice(e.target.checked);
  };
  function setMultipleCohice(checked) {
    dataCenter.rules.allowMultipleChoice(
      { allowMultipleChoice: checked ? 1 : 0 },
      function (data, xhr) {
        if (data && data.ec === 0) {
          setStateWithCb({
            allowMultipleChoice: checked
          });
        } else {
          util.showSystemError(xhr);
        }
      }
    );
  };
  function enableBackRulesFirst(e) {
    setBackRulesFirst(e.target.checked);
  };
  function setBackRulesFirst(checked) {
    dataCenter.rules.enableBackRulesFirst(
      { backRulesFirst: checked ? 1 : 0 },
      function (data, xhr) {
        if (data && data.ec === 0) {
          setStateWithCb({
            backRulesFirst: checked
          });
          dataCenter.backRulesFirst = checked;
        } else {
          util.showSystemError(xhr);
        }
      }
    );
  };
  function installPlugins() {
    events.trigger('installPlugins');
  };
  function chooseFileType(e) {
    var value = e.target.value;
    storage.set('exportFileType', value);
    setStateWithCb({
      exportFileType: value
    });
  };
  function importHarSessions(result) {
    if (!result || typeof result !== 'object') {
      return;
    }
    var entries = result.log.entries;
    var sessions = [];
    entries.forEach(function (entry) {
      entry = util.harToSession(entry);
      entry && sessions.push(entry);
    });
    dataCenter.addNetworkList(sessions);
  };
  function uploadSessionsForm(data) {
    if (!(data instanceof FormData)) {
      var form = new FormData();
      form.append('importSessions', data);
      data = form;
    }
    var file = data.get('importSessions');
    if (!file || !/\.(txt|json|saz|har)$/i.test(file.name)) {
      return win.alert('Supported file formats: .txt, .json, .saz, .har');
    }
    if (file.size > MAX_FILE_SIZE) {
      return win.alert('Maximum file size: 64MB');
    }
    var isText = /\.(?:txt|json)$/i.test(file.name);
    if (isText || /\.har$/i.test(file.name)) {
      util.readFileAsText(file, function (result) {
        try {
          result = JSON.parse(result);
          if (isText) {
            dataCenter.importAnySessions(result);
          } else {
            importHarSessions(result);
          }
        } catch (e) {
          win.alert('Invalid JSON format');
        }
      });
      return;
    }
    dataCenter.upload.importSessions(data, dataCenter.addNetworkList);
  };
  function getExportSessions() {
    var modal = stateRef.current.network;
    var sessions = currentFoucsItemRef.current;
    currentFoucsItemRef.current = null;
    if (!sessions || !$(chooseFileTypeRef.current).is(':visible')) {
      sessions = modal.getSelectedList();
    }
    return sessions;
  };
  function exportSessions(type, name, sessions) {
    sessions = sessions || getExportSessions();
    if (!sessions || !sessions.length) {
      return;
    }
    var form = exportSessionsFormRef.current;
    exportFilenameRef.current.value = name || '';
    exportFileTypeRef.current.value = type;
    if (type === 'har') {
      sessions = {
        log: {
          version: '1.2',
          creator: {
            name: 'Whistle',
            version: stateRef.current.version,
            comment: ''
          },
          browser: {
            name: 'Whistle',
            version: stateRef.current.version
          },
          pages: [],
          entries: sessions.map(util.toHar),
          comment: ''
        }
      };
    }
    sessionsRef.current.value = JSON.stringify(
      sessions,
      null,
      '  '
    );
    form.submit();
  };
  function hideChooseFileTypeDialog(failed) {
    if (!failed) {
      $(chooseFileTypeRef.current).modal('hide');
      sessionsNameRef.current.value = '';
    }
  };
  function exportBySave(e) {
    if (e && e.type !== 'click' && e.keyCode !== 13) {
      return;
    }
    var input = sessionsNameRef.current;
    var name = input.value.trim();
    input.value = '';
    exportSessions(stateRef.current.exportFileType, name);
    hideChooseFileTypeDialog();
  };
  function replayRepeat(e) {
    if (e && e.type !== 'click' && e.keyCode !== 13) {
      return;
    }
    setReplayCountRef.current.hide();
    replay('', replayListRef.current, stateRef.current.replayCount);
    events.trigger('focusNetworkList');
  };
  function showAboutDialog(e) {
    if (stateRef.current.hasNewVersion) {
      aboutDialogRef.current.showAboutInfo();
      e.preventDefault();
    }
  };
  function onTopContextMenu(e) {
    if (getTabName() !== 'network' || $(e.target).closest('.w-menu-item').length) {
      return;
    }
    e.preventDefault();
    var data = util.getMenuPosition(e, 110, 100);
    data.list = TOP_BAR_MENUS;
    topContextMenuRef.current.show(data);
  };
  function onContextMenu(e) {
    var count = 0;
    var list = LEFT_BAR_MENUS;
    if (list[2].hide) {
      ++count;
    }
    if (list[3].hide) {
      ++count;
    }
    if (list[4].hide) {
      ++count;
    }
    if (count < 3) {
      var data = util.getMenuPosition(e, 110, 100 - count * 30);
      var state = stateRef.current;
      data.list = list;
      list[2].checked = !!state.network.isTreeView;
      list[3].checked = !state.disabledAllRules;
      list[4].checked = !state.disabledAllPlugins;
      var target = $(e.target);
      list[0].hide = true;
      list[1].hide = true;
      if (target.closest('.w-network-menu').length) {
        list[0].hide = false;
      } else if (target.closest('.w-save-menu').length) {
        list[1].hide = false;
        if (target.closest('.w-rules-menu').length) {
          list[1].disabled = !state.rules.hasChanged();
        } else {
          list[1].disabled = !state.values.hasChanged();
        }
      }
      contextMenuRef.current.show(data);
    }
    e.preventDefault();
  };
  function onClickTopMenu(action) {
    switch(action) {
    case 'top':
      if (containerRef.current) {
        containerRef.current[0].scrollTop = 0;
      }
      break;
    case 'selected':
      events.trigger('ensureSelectedItemVisible');
      break;
    case 'bottom':
      if (containerRef.current) {
        containerRef.current[0].scrollTop = 10000000;
      }
      break;
    }
  };
  function onClickContextMenu(action) {
    var state = stateRef.current;
    var list = LEFT_BAR_MENUS;
    switch (action) {
    case 'Tree View':
      list[2].checked = !state.network.isTreeView;
      setTimeout(toggleTreeView, 0);
      break;
    case 'Rules':
      disableAllRules(null, function (disabled) {
        list[3].checked = !disabled;
        setStateWithCb({});
      });
      break;
    case 'Plugins':
      disableAllPlugins(null, function (disabled) {
        list[4].checked = !disabled;
        setStateWithCb({});
      });
      break;
    case 'Clear':
      clear();
      return;
    case 'Save':
      saveRulesOrValues();
      return;
    }
    contextMenuRef.current.show({});
  };
  function forceShowLeftMenu() {
    clearTimeout(hideTimerRef.current);
    clearTimeout(showTimerRef.current);
    showTimerRef.current = setTimeout(function () {
      setStateWithCb({ forceShowLeftMenu: true });
    }, 200);
  };
  function forceHideLeftMenu() {
    clearTimeout(hideTimerRef.current);
    clearTimeout(showTimerRef.current);
    hideTimerRef.current = setTimeout(function () {
      setStateWithCb({ forceShowLeftMenu: false });
    }, 500);
  };
  function updateMenuView(state) {
    var opt = state.networkOptions[state.networkOptions.length - 1];
    if (state.network.isTreeView) {
      opt.icon = 'globe';
      opt.name = 'Show List View';
    } else {
      opt.icon = 'tree-conifer';
      opt.name = 'Show Tree View';
    }
    return state;
  };
  function toggleTreeView() {
    var modal = stateRef.current.network;
    modal.setTreeView(!modal.isTreeView);
    updateMenuView(stateRef.current);
    setStateWithCb({}, function () {
      if (!modal.isTreeView) {
        autoRefreshRef.current && autoRefreshRef.current();
      }
    });
  };
  function toggleTreeViewByIcon() {
    if (getTabName() == 'network') {
      toggleTreeView();
    }
  };
  function download(data) {
    if (!data || !(util.isString(data.content) ||
      util.isString(data.value) || util.isString(data.base64))) {
      return;
    }
    var base64 = util.getString(data.base64);
    filenameRef.current.value = util.getString(data.name);
    dataTypeRef.current.value = base64 ? 'rawBase64' : '';
    contentRef.current.value = base64 || util.getString(data.value|| data.content);
    downloadFormRef.current.submit();
  };
  function getTabName() {
    var state = stateRef.current;
    var rulesMode = state.rulesMode;
    var pluginsMode = state.pluginsMode;
    var name = state.name;
    if (state.networkMode) {
      name = 'network';
    } else if (state.rulesOnlyMode) {
      name = name === 'values' ? 'values' : 'rules';
    } else if (rulesMode && pluginsMode) {
      name = 'plugins';
    } else if (rulesMode) {
      name = name === 'network' ? 'rules' : name;
    } else if (pluginsMode) {
      name = name !== 'plugins' ? 'network' : name;
    }
    return name || 'network';
  };
  function isHideRules() {
    return stateRef.current.networkMode || stateRef.current.pluginsMode;
  };
  function onClickHelpMenu(option, e) {
    if (option.name === 'Update' && dataCenter.showLatestClientVersion()) {
      e.preventDefault();
    }
  };

  React.useEffect(function () {
      var clipboard = new Clipboard('.w-copy-text');
      clipboard.on('error', function (e) {
        win.alert('Copy failed');
      });
      clipboard = new Clipboard('.w-copy-text-with-tips');
      clipboard.on('error', function (e) {
        message.error('Copy failed');
      });
      clipboard.on('success', function (e) {
        message.success('Copied clipboard');
      });
      var preventDefault = function (e) {
        e.preventDefault();
      };
      events.on('showRulesDialog', function(_, data) {
        if (data && !isHideRules()) {
          rulesDialogRef.current.show(data.rules, data.values);
        }
      });
      events.on('changeRecordState', function (_, type) {
        setStateWithCb({ record: type }, updateList);
      });
      events.on('showHttpsSettingsDialog', showHttpsSettingsDialog);
      if (isClient) {
        var findEditor = function(keyword, prev) {
          events.editorMatchedCount = 0;
          events.trigger(prev ? 'findEditorPrev' : 'findEditorNext', keyword);
          return events.editorMatchedCount;
        };
        window.__findWhistleCodeMirrorEditor_ = findEditor;
      }
      var composerDidMount;
      var composerData;
      events.one('networkDidMount', function() {
        composerData && events.trigger('showComposerTab');
      });
      events.one('composerDidMount', function() {
        composerDidMount = true;
        if (composerData) {
          events.trigger('_setComposerData', composerData);
          composerData = null;
        }
      });
      events.on('showPluginOptionTab', function(_, plugin) {
        plugin && showPluginTab(util.getSimplePluginName(plugin));
      });
      events.on('disablePlugin', function(_, plugin, disabled) {
        setPluginState(util.getSimplePluginName(plugin), disabled);
      });
      events.on('setComposerData', function(_, data) {
        if (!data || stateRef.current.rulesMode) {
          return;
        }
        win.confirm('Do you confirm the changes to the composer\'s data?', function(sure) {
          if (sure) {
            if (composerDidMount) {
              events.trigger('_setComposerData', data);
            } else {
              composerData = data;
            }
          }
        });
      });
      events.on('showPluginOption', function(_, plugin) {
        if (!plugin) {
          return;
        }
        var name = util.getSimplePluginName(plugin);
        var url =  plugin.pluginHomepage || 'plugin.' + name + '/';
        if ((plugin.pluginHomepage || plugin.openExternal) && !plugin.openInPlugins && !plugin.openInModal) {
          return window.open(url);
        }
        var modal = plugin.openInModal || '';
        if (modal && !plugin.pluginHomepage) {
          url += '?openInModal=5b6af7b9884e1165';
        }
        iframeDialogRef.current.show({
          favicon: util.getPluginIcon(plugin),
          name: name,
          url: url,
          homepage: plugin.homepage,
          disabled: util.pluginIsDisabled(stateRef.current, name),
          width: modal.width,
          height: modal.height
        });
      });
      events.on('hidePluginOption', function() {
        iframeDialogRef.current.hide();
      });
      events.on('download', function(_, data) {
        download(data);
      });
      events.on('showMockDialog', function(_, data) {
        if (data) {
          mockDialogRef.current.show(data.item, data.type);
        }
      });
      events.on('enableRecord', function () {
        enableRecord();
      });
      events.on('showJsonViewDialog', function(_, data, keyPath) {
        jsonDialogRef.current.show(data, keyPath);
      });
      events.on('rulesChanged', function (_, force) {
        rulesChanged = true;
        showReloadRules(force === true);
      });
      events.on('switchTreeView', function () {
        toggleTreeView();
      });
      events.on('updateGlobal', function () {
        setStateWithCb({});
      });
      events.on('valuesChanged', function (_, force) {
        valuesChanged = true;
        showReloadValues(force === true);
      });
      events.on('showNetwork', function () {
        showNetwork();
      });
      events.on('showRules', function (_, name) {
        showRules();
        if (name && stateRef.current.rules.exists(name)) {
          events.trigger('expandRulesGroup', name);
          setRulesActive(name);
        }
      });
      events.on('showValues', function () {
        showValues();
      });
      events.on('showPlugins', function (_, name) {
        if (name && typeof name === 'string') {
          setStateWithCb({ active: 'Home' });
          setTimeout(function() {
            events.trigger('highlightPlugin', name);
          }, 600);
        }
        showPlugins();
      });
      events.on('disableAllPlugins', disableAllPlugins);
      events.on('disableAllRules', disableAllRules);
      events.on('activeRules', function () {
        var rulesModal = dataCenter.rulesModal;
        if (rulesModal.exists(dataCenter.activeRulesName)) {
          setRulesActive(dataCenter.activeRulesName, rulesModal);
          setStateWithCb({});
        }
      });
      events.on('activeValues', function () {
        var valuesModal = dataCenter.valuesModal;
        if (valuesModal.exists(dataCenter.activeValuesName)) {
          setValuesActive(dataCenter.activeValuesName, valuesModal);
          setStateWithCb({});
        }
      });
      var editorWin;
      events.on('openEditor', function(_, text) {
        if (storage.get('viewAllInNewWindow') === '1') {
          return util.openInNewWin(text || '');
        }
        try {
          if (editorWin && typeof editorWin.setValue === 'function') {
            window.getTextFromWhistle_ = null;
            editorWinRef.current.show();
            return editorWin.setValue(text);
          }
          window._initWhistleTextEditor_ = function(win) {
            editorWin = win;
            editorWin.setValue(text);
          };
          editorWinRef.current.show('editor.html');
        } catch (e) {}
      });
      events.on('openInNewWin', function() {
        try {
          util.openInNewWin(editorWin.getEditorValue() || '');
          editorWinRef.current.hide();
        } catch (e) {}
      });
      var updateTimer;
      events.on('updateUIThrottle', function() {
        if (updateTimer) {
          return;
        }
        updateTimer = setTimeout(function() {
          updateTimer = null;
          setStateWithCb({});
        }, 200);
      });
      events.on('addNewRulesFile', function(_, data) {
        var filename = data.filename;
        var modal = stateRef.current.rules;
        var item = modal.add(filename, data.data);
        modal.setChanged(filename, false);
        setRulesActive(filename);
        setStateWithCb({ activeRules: item });
        if (!data.update) {
          triggerRulesChange('create');
        }
      });
      events.on('addNewValuesFile', function(_, data) {
        var filename = data.filename;
        var modal = stateRef.current.values;
        var item = modal.add(filename, data.data);
        modal.setChanged(filename, false);
        if (data.update) {
          setStateWithCb({});
        } else {
          setValuesActive(filename);
          setStateWithCb({ activeValues: item });
          triggerValuesChange('create');
        }
      });
      events.on('recoverRules', function (_, data) {
        var modal = stateRef.current.rules;
        var filename = data.filename;
        var handleRecover = function (sure) {
          if (!sure) {
            return;
          }
          dataCenter.rules.add(
            {
              name: filename,
              value: data.data,
              recycleFilename: data.name
            },
            function (result, xhr) {
              if (result && result.ec === 0) {
                var item = modal.add(filename, data.data);
                setRulesActive(filename);
                setStateWithCb({ activeRules: item });
                triggerRulesChange('create');
                events.trigger('rulesRecycleList', result);
                events.trigger('focusRulesList');
              } else {
                util.showSystemError(xhr);
              }
            }
          );
        };
        if (!modal.exists(filename)) {
          return handleRecover(true);
        }
        win.confirm(
          'The name \'' + filename + '\' is already in use. Overwrite?',
          handleRecover
        );
      });
      events.on('recoverValues', function (_, data) {
        var modal = stateRef.current.values;
        var filename = data.filename;
        var handleRecover = function (sure) {
          if (!sure) {
            return;
          }
          dataCenter.values.add(
            {
              name: filename,
              value: data.data,
              recycleFilename: data.name
            },
            function (result, xhr) {
              if (result && result.ec === 0) {
                var item = modal.add(filename, data.data);
                setValuesActive(filename);
                setStateWithCb({ activeValues: item });
                triggerValuesChange('create');
                events.trigger('valuesRecycleList', result);
              } else {
                util.showSystemError(xhr);
              }
            }
          );
        };
        if (!modal.exists(filename)) {
          return handleRecover(true);
        }
        win.confirm(
          'The name \'' + filename + '\' is already in use. Overwrite?',
          handleRecover
        );
      });
      events.on('networkImportFile', function (_, file) {
        uploadSessionsForm(file);
      });
      events.on('networkImportData', function (_, data) {
        importAnySessions(data);
      });
      events.on('rulesImportFile', function (_, file) {
        handleImportData(file, handleImportRules);
      });
      events.on('rulesImportData', function (_, data) {
        handleImportRules(data);
      });
      events.on('valuesImportFile', function (_, file) {
        handleImportData(file, handleImportValues);
      });
      events.on('valuesImportData', function (_, data) {
        handleImportValues(data);
      });
      events.on('networkSettingsImportFile composerImportFile rulesSettingsImportFile valuesSettingsImportFile', function (e, file) {
        handleImportData(file, util.noop, e.type);
      });
      events.on('networkSettingsImportData composerImportData rulesSettingsImportFile valuesSettingsImportFile', function (_, data) {
        util.handleImportData(data);
      });
      events.on('setRulesSettings', function (_, data) {
        if (!data) {
          return;
        }
        win.confirm('Do you confirm the changes to the rules settings?', function(sure) {
          if (sure) {
            setStateWithCb({
              rulesTheme: data.theme,
              rulesFontSize: data.fontSize,
              showRulesLineNumbers: data.lineNumbers,
              autoRulesLineWrapping: data.autoLineWrapping
            });
            storage.set('rulesTheme', getString(data.theme).substring(0, 30));
            storage.set('rulesFontSize', getString(data.fontSize).substring(0, 30));
            storage.set('showRulesLineNumbers', !!data.lineNumbers);
            storage.set('autoRulesLineWrapping', data.autoLineWrapping ? '1' : '');
            setMultipleCohice(data.allowMultipleChoice);
            setBackRulesFirst(data.backRulesFirst);
          }
        });
      });
      events.on('setValuesSettings', function (_, data) {
        if (!data) {
          return;
        }
        win.confirm('Do you confirm the changes to the values settings?', function(sure) {
          if (sure) {
            setStateWithCb({
              valuesTheme: data.theme,
              valuesFontSize: data.fontSize,
              showValuesLineNumbers: data.lineNumbers,
              autoValuesLineWrapping: data.autoLineWrapping,
              foldGutter: data.foldGutter
            });
            storage.set('valuesTheme', getString(data.theme).substring(0, 30));
            storage.set('valuesFontSize', getString(data.fontSize).substring(0, 10));
            storage.set('showValuesLineNumbers', !!data.lineNumbers);
            storage.set('autoValuesLineWrapping', data.autoLineWrapping ? '1' : '');
            storage.set('foldGutter', data.foldGutter ? '1' : '');
          }
        });
      });
      $(document)
        .on('dragleave', preventDefault)
        .on('dragenter', preventDefault)
        .on('dragover', preventDefault)
        .on('drop', function (e) {
          e.preventDefault();
          var files = e.originalEvent.dataTransfer.files;
          var file = files && files[0];
          if (!file) {
            return;
          }
          var target = e.target;
          if (target.nodeName === 'TEXTAREA') {
            e.preventDefault();
            target.readOnly = true;
            setTimeout(function() {
              target.readOnly = false;
            }, 0);
          }
          target = $(target);
          var iframe = target.closest('.w-fix-drag').find('iframe')[0];
          if (iframe) {
            try {
              var win = iframe.contentWindow;
              if (win && typeof win.onWhistleFileDrop === 'function') {
                return win.onWhistleFileDrop(file);
              }
            } catch (e) {
              console.error(e); // eslint-disable-line
            }
          }
          if ($('.w-show-upload-temp-file.in').length) {
            return events.trigger('uploadTempFile', file);
          }
          if ($('.w-import-dialog.in').length) {
            return events.trigger('importFile', file);
          }
          var name = stateRef.current.name;
          var filename = file.name;
          if (name === 'network') {
            if (target.closest('.w-frames-com').length) {
              return;
            }
            if (/\.log$/i.test(filename)) {
              if (file.size > MAX_LOG_SIZE) {
                return win.alert('Maximum file size: 2MB');
              }
              util.readFileAsText(file, function (logs) {
                logs = util.parseLogs(logs);
                logs && events.trigger('showLog', { logs: logs });
              });
              return;
            }
            return uploadSessionsForm(file);
          }
          handleImportData(file, function(json) {
            if (json) {
              if (name === 'rules') {
                handleImportRules(json);
              } else if (name === 'values') {
                handleImportValues(json);
              }
            }
          });
        })
        .on('keyup', function (e) {
          if ((e.metaKey || e.ctrlKey) && e.keyCode === 82) {
            !isClient && e.preventDefault();
          } else if (e.keyCode === 191) {
            var name = stateRef.current.name;
            var nodeName = document.activeElement && document.activeElement.nodeName;
            if (nodeName !== 'INPUT' && nodeName !== 'TEXTAREA' && !$('.modal.in').length) {
              if (name === 'network') {
                if (!util.hasShortcut('focusNetworkSearchBox')) {
                  return;
                }
                events.trigger('focusNetworkFilterInput');
              } else if (name === 'rules') {
                if (!util.hasShortcut('focusRulesSearchBox')) {
                  return;
                }
                events.trigger('focusRulesFilterInput');
              } else if (name === 'values') {
                if (!util.hasShortcut('focusValuesSearchBox')) {
                  return;
                }
                events.trigger('focusValuesFilterInput');
              }
            }
          }
        })
        .on('contextmenu', '.w-textarea-bar', function(e) {
          e.preventDefault();
        });
      var removeItem = function (e) {
        var target = e.target;
        if (
          target.nodeName == 'A' &&
          $(target).parent().hasClass('w-list-data')
        ) {
          stateRef.current.name == 'rules' ? removeRules() : removeValues();
        }
        e.preventDefault();
      };
      $(window)
        .on('hashchange', showTab)
        .on('keyup', function (e) {
          if (e.keyCode == 27) {
            setMenuOptionsState();
            var dialog = $('.modal');
            if (typeof dialog.modal == 'function') {
              dialog.modal('hide');
            }
          }
        })
        .on('keydown', function (e) {
          var name = stateRef.current.name;
          var code = e.keyCode;
          code == 46 && removeItem(e);
          if (!e.ctrlKey && !e.metaKey) {
            if (code === 112) {
              e.preventDefault();
              window.open(util.getDocUrl('gui/' + name + '.html'));
            } else if (code === 116) {
              e.preventDefault();
            }
            return;
          }
          var isBack = code === 37;
          if (isBack || code === 39) {
            if (!util.hasShortcut(isBack ? 'switchTabReverse' : 'switchTab')) {
              return;
            }
            switchTab(isBack);
            return e.preventDefault();
          }
          if (code === 79) {
            if (name === 'network') {
              if (!util.hasShortcut('toggleNetworkState')) {
                return;
              }
              events.trigger('toggleNetworkState');
            } else if (name === 'rules') {
              if (!util.hasShortcut('toggleRules')) {
                return;
              }
              confirmDisableAllRules();
            } else if (name === 'plugins') {
              if (!util.hasShortcut('togglePlugins')) {
                return;
              }
              confirmDisableAllPlugins();
            }
            e.preventDefault();
          } else if (code === 76) {
            if (name === 'network') {
              if (!util.hasShortcut('toggleNetworkPanelLayout')) {
                return;
              }
              events.trigger('toggleNetworkDock');
            } else if (name === 'rules') {
              if (!util.hasShortcut('toggleRulesNum')) {
                return;
              }
              events.trigger('toggleRulesLineNumbers');
            } else if (name === 'values') {
              if (!util.hasShortcut('toggleValuesNum')) {
                return;
              }
              events.trigger('toggleValuesLineNumbers');
            }
            e.preventDefault();
          } else if (code === 82) {
            !isClient && e.preventDefault();
          } else if (code === 77) {
            toggleLeftMenu();
            e.preventDefault();
          } else if (code === 66) {
            if (!util.hasShortcut('switchNetworkView')) {
              return;
            }
            toggleTreeView();
            e.preventDefault();
            events.trigger('toggleTreeViewByAccessKey');
            return;
          }
          var isNetwork = name === 'network';
          if (isNetwork && code == 88) {
            if (
              !util.isFocusEditor() &&
              !$(e.target).closest('.w-frames-list').length &&
              util.hasShortcut('clearNetworkSessions')
            ) {
              clear();
            }
            return;
          }
          if (code == 68) {
            if (!util.hasShortcut(isNetwork ? 'removeNetworkSessions' : name === 'rules' ? 'removeRules' : 'removeValues')) {
              return;
            }
            return removeItem(e);
          }
          var modal = stateRef.current.network;
          if (isNetwork && (code === 83 || code === 69)) {
            if (code === 83) {
              if (!util.hasShortcut('saveNetwork')) {
                return;
              }
              e.preventDefault();
              util.noModal() && events.trigger('saveSessions');
              return;
            }
            e.preventDefault();
            if (!util.noModal()) {
              if (
            $(chooseFileTypeRef.current).is(':visible')
          ) {
            exportBySave();
          }
          return;
        }
        var nodeName = e.target.nodeName;
        if (nodeName === 'INPUT' || nodeName === 'TEXTAREA') {
          return;
        }
        var hasSelected = modal.hasSelected();
        if (hasSelected) {
          $(chooseFileTypeRef.current).modal('show');
          setTimeout(function () {
            var input = sessionsNameRef.current;
                input.focus();
                input.select();
              }, 500);
            }
            return;
          }
          if (code === 69) {
            if (!util.hasShortcut(isNetwork ? 'exportNetwork' : name === 'rules' ? 'exportRules' : 'exportValues')) {
              return;
            }
            e.preventDefault();
            return util.noModal() && exportData();
          }
          if (code === 190) {
            if (!util.hasShortcut(isNetwork ? 'openNetworkSettings' : name === 'rules' ? 'openRulesSettings' : 'openValuesSettings')) {
              return;
            }
            showSettings();
            return e.preventDefault();
          }
          var isService = code === 74;
          if (isService || code === 73) {
            if (util.noModal()) {
              if (isService) {
                if (!dataCenter.whistleId || !util.hasShortcut('openService')) {
                  return;
                }
                showService();
              } else if (isNetwork || name === 'rules' || name === 'values') {
                if (!util.hasShortcut(isNetwork ? 'importNetwork' : name === 'rules' ? 'importRules' : 'importValues')) {
                  return;
                }
                importData();
              } else if (name === 'plugins') {
                if (!util.hasShortcut('openInstallPlugins')) {
                  return;
                }
                events.trigger('installPlugins');
              }
            }
            e.preventDefault();
          }
        });
      function getKey(url) {
        if (!(url = url && url.trim())) {
          return;
        }
        var index = url.indexOf('://') + 3;
        url = index != -1 ? url.substring(index) : url;
        if (url.indexOf('{') !== 0) {
          return;
        }
        index = url.lastIndexOf('}');
        return index > 1 ? url.substring(1, index) : null;
      }
      var isEditor = function () {
        var name = stateRef.current.name;
        return name === 'rules' || name === 'values';
      };
      $(document.body)
        .on('mouseenter', LINK_SELECTOR, function (e) {
          if (!isEditor() || !(e.ctrlKey || e.metaKey)) {
            return;
          }
          var elem = $(this);
          var text;
          if (
            elem.hasClass('cm-js-http-url') ||
            elem.hasClass('cm-string') ||
            elem.hasClass('cm-js-at') ||
            elem.hasClass('cm-js-weinre') ||
            (!hideNetworkRef.current && elem.hasClass('cm-js-log')) ||
            TEMP_LINK_RE.test(text = elem.text()) ||
            isTextFile(text) ||
            getKey(text)
          ) {
            elem.addClass('w-is-link');
          }
        })
        .on('mouseleave', LINK_SELECTOR, function (e) {
          $(this).removeClass('w-is-link');
        })
        .on('mousedown', LINK_SELECTOR, function (e) {
          if (!isEditor() || !(e.ctrlKey || e.metaKey)) {
            return;
          }
          var elem = $(this);
          var text = elem.text();
          if (elem.hasClass('cm-js-at')) {
            if (AT_LINK_RE.test(text)) {
              window.open((RegExp.$1 || 'http:') + RegExp.$2);
            }
            return;
          }
          if (elem.hasClass('cm-string')) {
            if (LINK_RE.test(text)) {
              window.open((RegExp.$1 || 'http:') + RegExp.$2);
            }
            return;
          }
          if (elem.hasClass('cm-js-weinre')) {
            return openWeinre(util.removeProtocol(text));
          }
          if (elem.hasClass('cm-js-log')) {
            return openLog(util.removeProtocol(text));
          }
          if (elem.hasClass('cm-js-http-url')) {
            if (!/^https?:\/\//i.test(text)) {
              text = 'http:' + (text[0] === '/' ? '' : '//') + text;
            }
            window.open(text);
            return;
          }
          if (TEMP_LINK_RE.test(text) || (isTextFile(text) && FILE_PATH_RE.test(text))) {
            var tempFile = RegExp.$1;
            return events.trigger('showEditorDialog', [{
              ruleName: getActiveRuleName(),
              tempFile: tempFile
            }, elem]);
          } else {
            var name = getKey(text);
            if (name) {
              var activeRule = stateRef.current.rules.getActive();
              var rulesText = activeRule && activeRule.value;
              var values = {};
              util.resolveInlineValues(rulesText, values);
              if (values[name] == null) {
                return events.trigger('showEditorDialog', { name: name });
              }
              return win.confirm('The value of \'' + name + '\' is stored in this rule file and cannot be synced if edited via the Values\'s editor. Continue?', function (sure) {
                if (sure) {
                  events.trigger('showEditorDialog', { name: name });
                }
              });
            }
          }
        });
      if (stateRef.current.name == 'network') {
        startLoadData(true);
      }
      dataCenter.on('settings', function (data) {
        var state = stateRef.current;
        var server = data.server;
        var hasChanged = state.whistleId !== server.whistleId;
        if (hasChanged) {
          state.whistleId = server.whistleId;
        }
        var caUrlList = [];
        var caHash = util.getCAHash(server, caUrlList);
        if (caHash !== state.caHash) {
          state.caHash = caHash;
          state.caUrlList = caUrlList;
          hasChanged = true;
        }
        if (
          state.interceptHttpsConnects !== data.interceptHttpsConnects ||
          state.enableHttp2 !== data.enableHttp2 ||
          state.disabledAllRules !== data.disabledAllRules ||
          state.allowMultipleChoice !== data.allowMultipleChoice ||
          state.disabledAllPlugins !== data.disabledAllPlugins ||
          state.backRulesFirst !== data.backRulesFirst ||
          state.ndp != server.ndp ||
          state.ndr != server.ndr ||
          state.drb != server.drb ||
          state.drm != server.drm ||
          state.port != server.port
        ) {
          state.interceptHttpsConnects = data.interceptHttpsConnects;
          state.enableHttp2 = data.enableHttp2;
          state.disabledAllRules = data.disabledAllRules;
          state.allowMultipleChoice = data.allowMultipleChoice;
          state.backRulesFirst = data.backRulesFirst;
          state.disabledAllPlugins = data.disabledAllPlugins;
          state.ndp = server.ndp;
          state.ndr = server.ndr;
          state.drb = server.drb;
          state.drm = server.drm;
          state.port = server.port;
          protocols.setPlugins(state);
          var list = LEFT_BAR_MENUS;
          list[3].checked = !state.disabledAllRules;
          list[4].checked = !state.disabledAllPlugins;
          contextMenuRef.current.update();
          return setStateWithCb({});
        }
        if (hasChanged) {
          setStateWithCb({});
        }
      });
      dataCenter.on('rules', function (data) {
        var modal = stateRef.current.rules;
        var newSelectedNames = data.list;
        if (
          !data.defaultRulesIsDisabled &&
          newSelectedNames.indexOf('Default') === -1
        ) {
          newSelectedNames.unshift('Default');
        }
        var selectedNames = modal.getSelectedNames();
        if (compareSelectedNames(selectedNames, newSelectedNames)) {
          return;
        }
        reselectRules(data, true);
        setStateWithCb({});
      });
      dataCenter.on('serverInfo', function (data) {
        serverInfoRef.current = data;
      });
      events.on('autoRefreshNetwork', function () {
        !stateRef.current.network.isTreeView && autoRefreshRef.current && autoRefreshRef.current();
      });
      var getFocusItemList = function (curItem) {
        if (Array.isArray(curItem)) {
          return curItem;
        }
        if (!curItem || curItem.selected) {
          return;
        }
        return [curItem];
      };
      events.on('updateUI', function () {
        setStateWithCb({});
      });
      events.on('replaySessions', function (e, curItem, shiftKey) {
        var modal = stateRef.current.network;
        var list = getFocusItemList(curItem) || modal.getSelectedList();
        var len = list && list.length;
        if (shiftKey && len === 1) {
          replayListRef.current = list;
          setReplayCountRef.current.show();
          setTimeout(function () {
            var input = replayCountRef.current;
            input.select();
            input.focus();
          }, 300);
          return;
        }
        replay(e, list);
      });
      events.on('filterSessions', showSettings);
      events.on('exportSessions', function (e, curItem, filename) {
        exportData(e, getFocusItemList(curItem), filename);
      });
      events.on('abortRequest', function (e, curItem) {
        abort(getFocusItemList(curItem));
      });
      events.on('removeIt', function (e, item) {
        var modal = stateRef.current.network;
        if (item && modal) {
          modal.remove(item);
          setStateWithCb({});
        }
      });
      events.on('removeOthers', function (e, item) {
        var modal = stateRef.current.network;
        if (item && modal) {
          if (item.selected) {
            modal.removeUnselectedItems();
          } else {
            modal.removeOthers(item);
          }
          setStateWithCb({});
        }
      });
      events.on('clearAll', clear);
      events.on('removeSelected', function () {
        var modal = stateRef.current.network;
        if (modal) {
          modal.removeSelectedItems();
          setStateWithCb({});
        }
      });
      events.on('removeUnselected', function () {
        var modal = stateRef.current.network;
        if (modal) {
          modal.removeUnselectedItems();
          setStateWithCb({});
        }
      });
      events.on('removeUnmarked', function () {
        var modal = stateRef.current.network;
        if (modal) {
          modal.removeUnmarkedItems();
          setStateWithCb({});
        }
      });
      events.on('saveRules', function (e, item) {
        if (item.changed || !item.selected) {
          var list = stateRef.current.rules.getChangedGroupList(item);
          list.forEach(selectRules);
        } else {
          unselectRules(item);
        }
      });
      events.on('saveValues', function (e, item) {
        var list = stateRef.current.values.getChangedGroupList(item);
        list.forEach(saveValues);
      });
      events.on('renameRules', function (e, item) {
        showEditRules(item);
      });
      events.on('renameValues', function (e, item) {
        showEditValues(item);
      });
      events.on('deleteRules', function (e, item) {
        setTimeout(function () {
          removeRules(item);
        }, 0);
      });
      events.on('deleteValues', function (e, item) {
        setTimeout(function () {
          removeValues(item);
        }, 0);
      });
      events.on('createRules', showCreateRules);
      events.on('createValues', showCreateValues);
      events.on('showImportDialog', function (_, name) {
        importDialogRef.current.show(name || stateRef.current.name);
      });
      events.on('showExportDialog', function (_, name, data) {
        exportDialogRef.current.show(name || stateRef.current.name, data);
      });
      events.on('exportData', exportData);
      events.on('handleImportRules', function(_, data) {
        handleImportRules(data);
      });
      events.on('handleImportValues', function(_, data) {
        handleImportValues(data);
      });
      events.on('uploadRules', function (_, data) {
        var form = getJsonForm(data);
        form.append('replaceAll', '1');
        dataCenter.upload.importRules(form, function (data, xhr) {
          if (!data) {
            util.showSystemError(xhr);
          } else if (data.ec === 0) {
            reloadRules(data);
            message.success('Rules imported successfully');
          } else {
            win.alert(data.em);
          }
        });
      });
      events.on('uploadValues', function (_, data) {
        var form = getJsonForm(data, 'values');
        form.append('replaceAll', '1');
        dataCenter.upload.importValues(form, function (data, xhr) {
          if (!data) {
            util.showSystemError(xhr);
          }
          if (data.ec === 0) {
            reloadValues(data);
            message.success('Values imported successfully');
          } else {
            win.alert(data.em);
          }
        });
      });
      var timeout;
      var hidden = document.hidden;
      var isAtBottom; // 记录 visibilitychange 之前的状态
      $(document).on('visibilitychange', function () {
        clearTimeout(timeout);
        var isNetwork = stateRef.current.name === 'network';
        if (document.hidden || !isNetwork) {
          if (isNetwork && hidden !== document.hidden) {
            hidden = true;
            isAtBottom = scrollerAtBottomRef.current && scrollerAtBottomRef.current();
          }
          return;
        }
        hidden = false;
        timeout = setTimeout(function () {
          var atBottom = isAtBottom || scrollerAtBottomRef.current && scrollerAtBottomRef.current();
          isAtBottom = false;
          setStateWithCb({}, function () {
            atBottom && autoRefreshRef.current();
          });
        }, 100);
      });
      setTimeout(function () {
        dataCenter.checkUpdate(function (data) {
          if (data && data.showUpdate) {
            setStateWithCb(
              {
                version: data.version,
                latestVersion: data.latestVersion
              },
              function () {
                $(showUpdateTipsDialogRef.current).modal(
                  'show'
                );
              }
            );
          }
        });
      }, 10000);
      dataCenter.getLogIdOptions = function(id) {
        var list = getLogIdListFromRules() || [];
        var map = {};
        list = list.map(function (id) {
          map[id] = true;
          return {
            value: id,
            text: id
          };
        });
        list.unshift({
          value: '',
          text: 'All Logs'
        });
        return {
          logIdList: list,
          logId: !id || !map[id] ? '' : id
        };
      };
      dataCenter.importAnySessions = importAnySessions;
      dataCenter.on('plugins', function (data) {
        var pluginsOptions = createPluginsOptions(data.plugins);
        var oldPluginsOptions = stateRef.current.pluginsOptions;
        var oldDisabledPlugins = stateRef.current.disabledPlugins;
        var disabledAllPlugins = stateRef.current.disabledAllPlugins;
        var disabledPlugins = data.disabledPlugins;
        if (
          disabledAllPlugins == data.disabledAllPlugins &&
          pluginsOptions.length == oldPluginsOptions.length
        ) {
          var hasUpdate;
          for (var i = 0, len = pluginsOptions.length; i < len; i++) {
            var plugin = pluginsOptions[i];
            var oldPlugin = oldPluginsOptions[i];
            if (
              plugin.name != oldPlugin.name ||
              plugin.latest !== oldPlugin.latest ||
              plugin.mtime != oldPlugin.mtime || // 判断时间即可
              oldDisabledPlugins[plugin.name] != disabledPlugins[plugin.name] ||
              plugin.hideLongProtocol != oldPlugin.hideLongProtocol ||
              plugin.hideShortProtocol != oldPlugin.hideShortProtocol ||
              plugin.path != oldPlugin.path
            ) {
              hasUpdate = true;
              break;
            }
          }
          if (!hasUpdate) {
            return;
          }
        }
        var oldPlugins = stateRef.current.plugins;
        if (oldPlugins && data.plugins) {
          Object.keys(data.plugins).forEach(function(name) {
            var oldP = oldPlugins[name];
            if (oldP) {
              var p = data.plugins[name];
              p.selectedRulesHistory = oldP.selectedRulesHistory;
              p.selectedValuesHistory = oldP.selectedValuesHistory;
            }
          });
        }
        var pluginsState = {
          plugins: data.plugins,
          disabledPlugins: data.disabledPlugins,
          pluginsOptions: pluginsOptions,
          disabledAllPlugins: data.disabledAllPlugins
        };
        protocols.setPlugins(pluginsState);
        setStateWithCb(pluginsState);
      });
      try {
        var onReady = window.parent.onWhistleReady;
        if (typeof onReady === 'function') {
          var selectItem = function(item) {
            var modal = item && stateRef.current.network;
            var index = modal && modal.getList().indexOf(item);
            if (index >= 0) {
              events.trigger('selectedIndex', index);
            }
          };
          var selectIndex = function (index) {
            events.trigger('selectedIndex', index);
          };
          onReady({
            url: location.href,
            pageId: dataCenter.getPageId(),
            compose: dataCenter.compose,
            createComposeInterrupt: dataCenter.createComposeInterrupt,
            importSessions: importAnySessions,
            importHarSessions: importHarSessions,
            clearSessions: clear,
            selectIndex: selectIndex,
            selectItem: selectItem,
            setActive: function(item) {
              if (item >= 0) {
                selectIndex(item);
              } else {
                selectItem(item);
              }
            }
          });
        }
      } catch (e) {}
      handleDataUrl(dataUrl || util.getDataUrl());
      dataCenter.handleDataUrl = handleDataUrl;
      dataUrl = null;
      var INTERVAL = 6000;
      var curNetworkSettings;
      var curRulesSettings;
      var curValuesSettings;
      var curWhistleId;
      var saveSettings = function () {
        if (!dataCenter.whistleId) {
          curNetworkSettings = curRulesSettings = curValuesSettings = null;
          return setTimeout(saveSettings, INTERVAL);
        }
        if (curWhistleId !== dataCenter.whistleId) {
          curNetworkSettings = curRulesSettings = curValuesSettings = null;
          curWhistleId = dataCenter.whistleId;
        }
        var networkSettings = JSON.stringify(networkSettingsRef.current.getSettings());
        var rulesSettings = JSON.stringify(getRulesSettings());
        var valuesSettings = JSON.stringify(getValuesSettings());
        var data;
        if (curNetworkSettings !== networkSettings) {
          data = { networkSettings: networkSettings };
        }
        if (curRulesSettings !== rulesSettings) {
          data = data || {};
          data.rulesSettings = rulesSettings;
        }
        if (curValuesSettings !== valuesSettings) {
          data = data || {};
          data.valuesSettings = valuesSettings;
        }
        if (!data) {
          return setTimeout(saveSettings, INTERVAL);
        }
        data.type = 'settings';
        dataCenter.saveToService(data, function (result) {
          setTimeout(saveSettings, INTERVAL);
          if (result && result.ec === 0) {
            curValuesSettings = valuesSettings;
            curRulesSettings = rulesSettings;
            curNetworkSettings = networkSettings;
          }
        });
      };
      setTimeout(saveSettings, INTERVAL);
  }, []);

  React.useEffect(function () {
      showReloadRules();
      showReloadValues();
  });

  // After-render callback queue (replaces setState callbacks)
  React.useEffect(function () {
    var cbs = afterRenderRef.current;
    if (cbs.length) {
      afterRenderRef.current = [];
      cbs.forEach(function (cb) { cb(); });
    }
  });

  // render
    var networkMode = state.networkMode;
    var rulesMode = state.rulesMode;
    var rulesOnlyMode = state.rulesOnlyMode;
    var pluginsMode = state.pluginsMode;
    var multiEnv = dataCenter.isMultiEnv();
    var name = getTabName();
    var isAccount = name == 'account';
    var isNetwork = name == 'network';
    var isRules = name == 'rules';
    var isValues = name == 'values';
    var isPlugins = name == 'plugins';
    var isEditor = isRules || isValues;
    var editMenuStyle = getHideStyle(!isEditor);
    var importMenuStyle = getHideStyle(isPlugins || isAccount);
    var disabledEditBtn = true;
    var disabledDeleteBtn = true;
    var rulesTheme = state.rulesTheme || 'cobalt';
    var valuesTheme = state.valuesTheme || 'cobalt';
    var rulesFontSize = state.rulesFontSize || '14px';
    var valuesFontSize = state.valuesFontSize || '14px';
    var showRulesLineNumbers = state.showRulesLineNumbers || false;
    var showValuesLineNumbers = state.showValuesLineNumbers || false;
    var autoRulesLineWrapping = state.autoRulesLineWrapping;
    var autoValuesLineWrapping = state.autoValuesLineWrapping;
    var rulesOptions = state.rulesOptions;
    var pluginsOptions = state.pluginsOptions;
    var uncheckedRules = {};
    var _showNetworkOptions = state.showNetworkOptions;
    var _showRulesOptions = state.showRulesOptions;
    var _showValuesOptions = state.showValuesOptions;
    var _showPluginsOptions = state.showPluginsOptions;
    var _showWeinreOptions = state.showWeinreOptions;
    var _showHelpOptions = state.showHelpOptions;
    var modal = state.network;
    var isTreeView = modal.isTreeView;
    var networkType = (isTreeView ? 'tree-conifer' : 'globe') + (state.record ? ' w-disabled' : '');
    if (rulesOptions[0].name === DEFAULT) {
      rulesOptions.forEach(function (item, i) {
        item.icon = !i || !multiEnv ? 'checkbox' : 'edit';
        if (!item.selected) {
          uncheckedRules[item.name] = 1;
        }
      });
    }

    var i, data;
    if (isRules) {
      data = state.rules.data;
      for (i in data) {
        if (data[i].active) {
          disabledEditBtn = disabledDeleteBtn = data[i].isDefault;
          break;
        }
      }
    } else if (isValues) {
      data = state.values.data;
      for (i in data) {
        if (data[i].active) {
          disabledEditBtn = disabledDeleteBtn = false;
          break;
        }
      }
    }
    modal.rulesModal = state.rules;
    state.rules.editorTheme = {
      theme: rulesTheme,
      fontSize: rulesFontSize,
      lineNumbers: showRulesLineNumbers
    };
    var networkOptions = state.networkOptions;
    var hasUnselected = modal.hasUnselected();
    if (modal.hasSelected()) {
      networkOptions.forEach(function (option) {
        option.disabled = false;
        if (option.id === 'removeUnselected') {
          option.disabled = !hasUnselected;
        }
      });
    } else {
      networkOptions.forEach(function (option) {
        if (OPTIONS_WITH_SELECTED.indexOf(option.id) !== -1) {
          option.disabled = true;
        } else if (option.id === 'removeUnselected') {
          option.disabled = !hasUnselected;
        }
      });
      networkOptions[0].disabled = !hasUnselected;
    }
    var mustHideLeftMenu = hideLeftMenu && !state.forceShowLeftMenu;
    var pluginsOnlyMode = pluginsMode && rulesMode;
    var showLeftMenu = (networkMode || state.showLeftMenu) && !pluginsOnlyMode;
    var disabledAllPlugins = state.disabledAllPlugins;
    var disabledAllRules = state.disabledAllRules;
    var _forceShowLeftMenu, _forceHideLeftMenu;
    var pluginsStyle = getHideStyle(rulesOnlyMode || pluginsOnlyMode || networkMode);
    if (showLeftMenu && hideLeftMenu) {
      _forceShowLeftMenu = forceShowLeftMenu;
      _forceHideLeftMenu = forceHideLeftMenu;
    }
    LEFT_BAR_MENUS[2].hide = rulesMode;
    LEFT_BAR_MENUS[3].hide = pluginsMode;
    LEFT_BAR_MENUS[4].hide = rulesOnlyMode;

    var caType = state.caType || 'crt';
    var caHash = state.caHash;
    var caUrl = 'cgi-bin/rootca';
    var caShortUrl = 'http://rootca.pro/';

    if (caType !== 'cer') {
      caUrl += '?type=' + caType;
      caShortUrl += caType;
    }
    var hideEditor = isHideRules();
    var hideEditorStyle = getHideStyle(hideEditor);
    var hideStyle = hideMenus ? ' hide' : '';
    dataCenter.hideMockMenu = hideEditor;
    hideNetworkRef.current = rulesMode;
    hideRulesRef.current = hideValuesRef.current = hideEditor;
    hidePluginsRef.current = pluginsStyle;

    return (
      <div
        className={
          'main v-box' + (showLeftMenu ? ' w-show-left-menu' : '')
          + (isEditor && !rulesOnlyMode ? ' w-show-editor' : '') + (isRules ? ' w-show-rules' : '')
          + (rulesOnlyMode || rulesMode ? ' w-show-rules-mode' : '')
        }
      >
        <div className={'w-menu w-' + name + '-menu-list' + hideStyle + (showLeftMenu ? '' : ' w-top')} onContextMenu={onTopContextMenu}>
          <a
            onClick={toggleLeftMenu}
            draggable="false"
            className="w-switch-layout"
            onMouseEnter={_forceShowLeftMenu}
            onMouseLeave={_forceHideLeftMenu}
            style={getHideStyle(networkMode || pluginsOnlyMode)}
            title="Ctrl[Command] + M"
          >
            <Icon
              name={
                'chevron-' +
                (showLeftMenu ? (mustHideLeftMenu ? 'down' : 'up') : 'left')
              }
            />
          </a>
          <div
            style={getHideStyle(rulesMode)}
            onMouseEnter={showNetworkOptions}
            onMouseLeave={hideNetworkOptions}
            className={
              'w-nav-menu w-menu-wrapper' +
              (_showNetworkOptions ? ' w-menu-wrapper-show' : '')
            }
          >
            <a
              onClick={showNetwork}
              onDoubleClick={toggleTreeView}
              className={
                'w-network-menu' + (isNetwork ? ' w-menu-selected' : '')
              }
              title={
                'Double-click to open' +
                (isTreeView ? ' List View' : ' Tree View')
              }
              draggable="false"
            >
              <Icon name={networkType} />
              Network
            </a>
            <MenuItem
              ref={networkMenuItemRef}
              options={state.networkOptions}
              className="w-network-menu-item"
              onClickOption={handleNetwork}
            />
          </div>
          <div
            style={hideEditorStyle}
            onMouseEnter={showRulesOptions}
            onMouseLeave={hideRulesOptions}
            className={
              'w-nav-menu w-menu-wrapper' +
              (_showRulesOptions ? ' w-menu-wrapper-show' : '') +
              (isRules ? ' w-menu-auto' : '')
            }
          >
            <a
              onClick={showRules}
              className={
                'w-rules-menu' + (isRules ? ' w-menu-selected' : '')
              }
              draggable="false"
            >
              <Icon name="list" className={disabledAllRules ? 'w-disabled' : ''} />
              Rules
            </a>
            <MenuItem
              ref={rulesMenuItemRef}
              name={isRules ? null : 'Open'}
              options={rulesOptions}
              checkedOptions={uncheckedRules}
              disabled={disabledAllRules}
              className="w-rules-menu-item"
              onClick={showRules}
              onClickOption={showAndActiveRules}
              onChange={selectRulesByOptions}
            />
          </div>
          <div
            style={hideEditorStyle}
            onMouseEnter={showValuesOptions}
            onMouseLeave={hideValuesOptions}
            className={
              'w-nav-menu w-menu-wrapper' +
              (_showValuesOptions ? ' w-menu-wrapper-show' : '') +
              (isValues ? ' w-menu-auto' : '')
            }
          >
            <a
              onClick={showValues}
              className={
                'w-values-menu' + (isValues ? ' w-menu-selected' : '')
              }
              draggable="false"
            >
              <Icon name="folder-close" />Values
            </a>
            <MenuItem
              ref={valuesMenuItemRef}
              name={isValues ? null : 'Open'}
              options={state.valuesOptions}
              className="w-values-menu-item"
              onClick={showValues}
              onClickOption={showAndActiveValues}
            />
          </div>
          <div
            style={pluginsStyle}
            ref={pluginsMenuRef}
            onMouseEnter={showPluginsOptions}
            onMouseLeave={hidePluginsOptions}
            className={
              'w-nav-menu w-menu-wrapper' +
              (_showPluginsOptions ? ' w-menu-wrapper-show' : '')
            }
          >
            <a
              onClick={showPlugins}
              className={
                'w-plugins-menu' + (isPlugins ? ' w-menu-selected' : '')
              }
              draggable="false"
            >
              <Icon name="th-large" className={disabledAllPlugins ? 'w-disabled' : ''} />
              Plugins
            </a>
            <MenuItem
              ref={pluginsMenuItemRef}
              name={isPlugins ? null : 'Open'}
              options={pluginsOptions}
              checkedOptions={state.disabledPlugins}
              disabled={disabledAllPlugins}
              className="w-plugins-menu-item"
              onClick={showPlugins}
              onChange={disablePlugin}
              onClickOption={showAndActivePlugins}
            />
          </div>
          {!state.ndr && (
            <a
              onClick={confirmDisableAllRules}
              className="w-enable-rules-menu w-switch-btn"
              title={
                disabledAllRules ? 'Enable all rules' : 'Disable all rules'
              }
              style={getHideStyle(!isRules)}
              draggable="false"
            >
              <Icon name="stop" className={disabledAllRules ? 'w-pause' : ''} />
              ON
            </a>
          )}
          {!state.ndp && (
            <a
              onClick={confirmDisableAllPlugins}
              className="w-enable-plugin-menu w-switch-btn"
              title={
                disabledAllPlugins
                  ? 'Enable all plugins'
                  : 'Disable all plugins'
              }
              style={getHideStyle(!isPlugins)}
              draggable="false"
            >
              <Icon name="stop" className={disabledAllPlugins ? 'w-pause' : ''} />
              ON
            </a>
          )}
          <UpdateAllBtn hide={!isPlugins} />
          <a
            onClick={installPlugins}
            className="w-plugins-menu"
            style={getHideStyle(!isPlugins)}
            draggable="false"
          >
            <Icon name="download-alt" />
            Install
          </a>
          <RecordBtn
            ref={recordBtnRef}
            hide={!isNetwork}
            onClick={handleAction}
          />
          <a
            onClick={importData}
            style={importMenuStyle}
            className="w-import-menu"
            draggable="false"
          >
            <Icon name="import" />Import
          </a>
          <a
            onClick={exportData}
            className="w-export-menu"
            style={importMenuStyle}
            draggable="false"
          >
            <Icon name="export" />Export
          </a>
          <a
            onClick={clear}
            style={getHideStyle(!isNetwork)}
            className="w-remove-menu w-remove-menu-list"
            title="Ctrl[Command] + X"
            draggable="false"
          >
            <Icon name="remove" />Clear
          </a>
          <a
            onClick={onClickMenu}
            className="w-save-menu"
            style={editMenuStyle}
            draggable="false"
            title="Ctrl[Command] + S"
          >
            <Icon name="save-file" />Save
          </a>
          <a
            className="w-create-menu"
            style={editMenuStyle}
            draggable="false"
            onClick={handleCreate}
          >
            <Icon name="plus" />Create
          </a>
          <a
            onClick={onClickMenu}
            className={'w-edit-menu' + (disabledEditBtn ? ' w-disabled' : '')}
            style={editMenuStyle}
            draggable="false"
          >
            <Icon name="transfer" />Rename
          </a>
          <div
            onMouseEnter={showAbortOptions}
            onMouseLeave={hideAbortOptions}
            style={getHideStyle(!isNetwork)}
            className={
              'w-menu-wrapper w-abort-menu-list w-menu-auto' +
              (state.showAbortOptions ? ' w-menu-wrapper-show' : '')
            }
          >
            <a
              onClick={clickReplay}
              className="w-replay-menu"
              draggable="false"
            >
              <Icon name="repeat" />Replay
            </a>
            <MenuItem
              options={ABORT_OPTIONS}
              className="w-remove-menu-item"
              onClickOption={abort}
            />
          </div>
          <a
            onClick={composer}
            className="w-com-menu"
            style={getHideStyle(!isNetwork)}
            draggable="false"
          >
            <Icon name="send" />Edit
          </a>
          <a
            onClick={onClickMenu}
            className={
              'w-delete-menu' + (disabledDeleteBtn ? ' w-disabled' : '')
            }
            style={editMenuStyle}
            draggable="false"
          >
            <Icon name="trash" />Delete
          </a>
          <FilterBtn
            onClick={showSettings}
            disabledRules={isRules && disabledAllRules}
            backRulesFirst={isRules && state.backRulesFirst}
            isNetwork={isNetwork}
            hide={isPlugins}
          />
          <ServiceBtn name={name} />
          <div
            onMouseEnter={showWeinreOptions}
            onMouseLeave={hideWeinreOptions}
            className={
              'w-menu-wrapper' +
              (_showWeinreOptions ? ' w-menu-wrapper-show' : '')
            }
          >
            <a
              onClick={showWeinreOptionsQuick}
              onDoubleClick={showAnonymousWeinre}
              className="w-weinre-menu"
              draggable="false"
            >
              <Icon name="console" />
              <span className="w-weinre-name">Weinre</span>
            </a>
            <MenuItem
              ref={weinreMenuItemRef}
              name="anonymous"
              icon="console"
              options={state.weinreOptions}
              className="w-weinre-menu-item"
              onClick={showAnonymousWeinre}
              onClickOption={showWeinre}
            />
          </div>
          <a
            onClick={showHttpsSettingsDialog}
            className="w-https-menu"
            draggable="false"
            style={{ color: dataCenter.hasInvalidCerts ? 'var(--c-error)' : undefined }}
          >
            <Icon name={state.interceptHttpsConnects ? 'ok-circle' : 'lock'} />
            <span className="w-https-name">HTTPS</span>
          </a>
          <div
            onMouseEnter={showHelpOptions}
            onMouseLeave={hideHelpOptions}
            className={
              'w-menu-wrapper' + (_showHelpOptions ? ' w-menu-wrapper-show' : '')
            }
          >
            <a
              onClick={showAboutDialog}
              title={
                state.hasNewVersion
                  ? 'A new version is available, click to see details'
                  : undefined
              }
              href="https://github.com/avwo/whistle#whistle"
              target="_blank" rel="noreferrer"
            >
              {state.hasNewVersion ? <i className="w-new-version-icon" /> : null}
              <Icon name="question-sign" />
              <span className="w-help-name">Help</span>
            </a>
            <MenuItem
              ref={helpMenuItemRef}
              options={state.helpOptions}
              onClickOption={onClickHelpMenu}
              name={
                <About
                  ref={aboutDialogRef}
                  clientVersion={clientVersion}
                  onClick={hideHelpOptions}
                  onCheckUpdate={showHasNewVersion}
                />
              }
              className="w-help-menu-item"
            />
          </div>
          <Online name={name} clientVersion={clientVersion} />
          <div
            onMouseDown={preventBlur}
            style={{ display: state.showCreateRules ? 'block' : 'none' }}
            className="w-shadow w-input-menu-item w-create-rules-input"
          >
            <input
              ref={createRulesInputRef}
              onKeyDown={createRules}
              onBlur={hideRulesInput}
              type="text"
              maxLength="64"
              placeholder="Enter name"
            />
            <button
              type="button"
              onClick={createRules}
              className="btn btn-primary"
            >
              +Rule
            </button>
            <button
              type="button"
              onClick={createRules}
              data-type="top"
              className="btn btn-secondary"
            >
              +Top
            </button>
            <button
              type="button"
              onClick={createRules}
              data-type="group"
              className="btn btn-secondary"
            >
              +Group
            </button>
          </div>
          <div
            onMouseDown={preventBlur}
            style={{ display: state.showCreateValues ? 'block' : 'none' }}
            className="w-shadow w-input-menu-item w-create-values-input"
          >
            <input
              ref={createValuesInputRef}
              onKeyDown={createValues}
              onBlur={hideValuesInput}
              type="text"
              maxLength="64"
              placeholder="Enter name"
            />
            <button
              type="button"
              onClick={createValues}
              className="btn btn-primary"
            >
              +Key
            </button>
            <button
              type="button"
              onClick={createValues}
              data-type="group"
              className="btn btn-secondary"
            >
              +Group
            </button>
          </div>
          <div
            onMouseDown={preventBlur}
            style={{ display: state.showEditRules ? 'block' : 'none' }}
            className="w-shadow w-input-menu-item w-edit-rules-input"
          >
            <input
              ref={editRulesInputRef}
              onKeyDown={editRules}
              onBlur={hideRenameRuleInput}
              type="text"
              maxLength="64"
            />
            <button
              type="button"
              onClick={editRules}
              className="btn btn-primary"
            >
              OK
            </button>
          </div>
          <div
            onMouseDown={preventBlur}
            style={{ display: state.showEditValues ? 'block' : 'none' }}
            className="w-shadow w-input-menu-item w-edit-values-input"
          >
            <input
              ref={editValuesInputRef}
              onKeyDown={editValues}
              onBlur={hideRenameValueInput}
              type="text"
              maxLength="64"
            />
            <button
              type="button"
              onClick={editValues}
              className="btn btn-primary"
            >
              OK
            </button>
          </div>
        </div>
        <div className="w-container box fill">
          <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
          <ContextMenu onClick={onClickTopMenu} ref={topContextMenuRef} />
          <div
            onContextMenu={onContextMenu}
            onDoubleClick={onContextMenu}
            className={
              'w-left-menu' + (_forceShowLeftMenu ? ' w-hover-left-menu' : '') + hideStyle
            }
            style={getHideStyle(networkMode || mustHideLeftMenu)}
            onMouseEnter={_forceShowLeftMenu}
            onMouseLeave={_forceHideLeftMenu}
          >
            <a
              onClick={showNetwork}
              className={
                'w-network-menu' + (isNetwork ? ' w-menu-selected' : '')
              }
              style={getHideStyle(rulesMode)}
              draggable="false"
            >
              <Icon name={networkType} />
              <i className="w-left-menu-name">Network</i>
            </a>
            <a
              onClick={showRules}
              className={
                'w-save-menu w-rules-menu' +
                (isRules ? ' w-menu-selected' : '')
              }
              style={hideEditorStyle}
              draggable="false"
            >
              <Icon name="list" className={disabledAllRules ? 'w-disabled' : ''} />
              <i className="w-left-menu-name">Rules</i>
              <i
                className="w-menu-changed"
                style={getHideStyle(!state.rules.hasChanged())}
              >
                *
              </i>
            </a>
            <a
              onClick={showValues}
              className={
                'w-save-menu w-values-menu' +
                (isValues ? ' w-menu-selected' : '')
              }
              style={hideEditorStyle}
              draggable="false"
            >
              <Icon name="folder-close" />
              <i className="w-left-menu-name">Values</i>
              <i
                className="w-menu-changed"
                style={getHideStyle(!state.values.hasChanged())}
              >
                *
              </i>
            </a>
            <a
              onClick={showPlugins}
              className={
                'w-plugins-menu' + (isPlugins ? ' w-menu-selected' : '')
              }
              style={pluginsStyle}
              draggable="false"
            >
              <Icon name="th-large" className={disabledAllPlugins ? 'w-disabled' : ''} />
              <i className="w-left-menu-name">Plugins</i>
            </a>
          </div>
          {state.hasRules ? (
            <List
              ref={rulesRef}
              disabled={disabledAllRules}
              theme={rulesTheme}
              lineWrapping={autoRulesLineWrapping}
              fontSize={rulesFontSize}
              lineNumbers={showRulesLineNumbers}
              onSelect={selectRules}
              onUnselect={unselectRules}
              onActive={activeRules}
              modal={state.rules}
              hide={!isRules}
              name="rules"
            />
          ) : undefined}
          {state.hasValues ? (
            <List
              theme={valuesTheme}
              onDoubleClick={showEditValuesByDBClick}
              fontSize={valuesFontSize}
              lineWrapping={autoValuesLineWrapping}
              lineNumbers={showValuesLineNumbers}
              onSelect={saveValues}
              onActive={activeValues}
              modal={state.values}
              hide={!isValues}
              className="w-values-list"
              foldGutter={state.foldGutter}
            />
          ) : undefined}
          {state.hasNetwork ? (
            <Network
              ref={networkRef}
              hide={!isNetwork}
              modal={modal}
              rulesModal={state.rules}
            />
          ) : undefined}
          {state.hasPlugins ? (
            <Plugins
              {...state}
              onOpen={activePluginTab}
              onClose={closePluginTab}
              onActive={activePluginTab}
              onChange={disablePlugin}
              ref={pluginsRef}
              hide={!isPlugins}
            />
          ) : undefined}
        </div>
        <div
          ref={rulesSettingsDialogRef}
          className="modal fade w-rules-settings-dialog"
        >
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-body">
                <CloseBtn />
                <EditorSettings
                  name="rules"
                  theme={rulesTheme}
                  fontSize={rulesFontSize}
                  lineNumbers={showRulesLineNumbers}
                  lineWrapping={autoRulesLineWrapping}
                  onLineWrappingChange={onRulesLineWrappingChange}
                  onThemeChange={onRulesThemeChange}
                  onFontSizeChange={onRulesFontSizeChange}
                  onLineNumberChange={onRulesLineNumberChange}
                />
                {!state.drm && (
                  <p className="w-editor-settings-box">
                    <label className="w-align-items" style={{ color: multiEnv ? 'var(--c-disabled)' : undefined }}>
                      <input
                        type="checkbox"
                        disabled={multiEnv}
                        checked={!multiEnv && state.allowMultipleChoice}
                        onChange={allowMultipleChoice}
                      />{' '}
                      Use multiple rules
                    </label>
                  </p>
                )}
                {!state.drb && (
                  <p className="w-editor-settings-box">
                    <label className="w-align-items">
                      <input
                        type="checkbox"
                        checked={state.backRulesFirst}
                        onChange={enableBackRulesFirst}
                      />{' '}
                     The later rules first
                    </label>
                  </p>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  data-bs-dismiss="modal"
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={importRulesSettings}
                >
                  Import
                </button>
                <button
                  type="button"
                  className="btn btn-info"
                  onClick={exportRulesSettings}
                >
                  Export
                </button>
              </div>
            </div>
          </div>
        </div>
        <div
          ref={valuesSettingsDialogRef}
          className="modal fade w-values-settings-dialog"
        >
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-body">
                <CloseBtn />
                <EditorSettings
                  theme={valuesTheme}
                  fontSize={valuesFontSize}
                  lineNumbers={showValuesLineNumbers}
                  lineWrapping={autoValuesLineWrapping}
                  onLineWrappingChange={onValuesLineWrappingChange}
                  onThemeChange={onValuesThemeChange}
                  onFontSizeChange={onValuesFontSizeChange}
                  onLineNumberChange={onValuesLineNumberChange}
                />
                <p className="w-editor-settings-box">
                  <label className="w-align-items">
                    <input
                      type="checkbox"
                      checked={state.foldGutter}
                      onChange={showFoldGutter}
                    />{' '}
                    Show fold gutter
                  </label>
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  data-bs-dismiss="modal"
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={importValuesSettings}
                >
                  Import
                </button>
                <button
                  type="button"
                  className="btn btn-info"
                  onClick={exportValuesSettings}
                >
                  Export
                </button>
              </div>
            </div>
          </div>
        </div>
        {rulesMode ? null : <NetworkSettings ref={networkSettingsRef} />}
        <HttpsSettings
          ref={httpsSettingsRef}
          caHash={caHash}
          port={state.port}
          caUrlList={state.caUrlList}
          multiEnv={multiEnv}
          interceptHttpsConnects={state.interceptHttpsConnects}
          enableHttp2={state.enableHttp2}
          onEnableHttps={interceptHttpsConnects}
          onEnableHttp2={enableHttp2}
        />
        <div ref={chooseFileTypeRef} className="modal fade w-choose-filte-type">
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-body">
                <label className="w-choose-filte-type-label">
                  Save as:
                  <input
                    ref={sessionsNameRef}
                    value={state.filename}
                    onChange={filterFilename}
                    onKeyDown={exportBySave}
                    placeholder="Enter filename (optional)"
                    className="form-control"
                    maxLength="64"
                  />
                  <select
                    ref={fileTypeRef}
                    className="form-control"
                    value={state.exportFileType}
                    onChange={chooseFileType}
                  >
                    <option value="whistle">*.txt</option>
                    <option value="Fiddler">*.saz</option>
                    <option value="har">*.har</option>
                  </select>
                </label>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  data-bs-dismiss="modal"
                >
                  Cancel
                </button>
                <SaveToServiceBtn type="network" onComplete={hideChooseFileTypeDialog} getFilename={getInputValue} data={getExportSessions} />
                <button
                  type="button"
                  onKeyDown={exportBySave}
                  tabIndex="0"
                  onMouseDown={preventBlur}
                  className="btn btn-primary"
                  onClick={exportBySave}
                >
                  Export
                </button>
              </div>
            </div>
          </div>
        </div>
        <LargeDialog ref={editorWinRef} className="w-editor-win" />
        <Dialog ref={setReplayCountRef} wstyle="w-replay-count-dialog">
          <div className="modal-body">
            <label>
              Times:
              <input
                ref={replayCountRef}
                placeholder={'<= ' + MAX_REPLAY_COUNT}
                onKeyDown={replayRepeat}
                onChange={replayCountChange}
                value={state.replayCount}
                className="form-control"
                maxLength="3"
              />
            </label>
            <button
              type="button"
              onKeyDown={replayRepeat}
              tabIndex="0"
              onMouseDown={preventBlur}
              className="btn btn-primary"
              disabled={!state.replayCount}
              onClick={replayRepeat}
            >
              Replay
            </button>
          </div>
        </Dialog>
        <div
          ref={showUpdateTipsDialogRef}
          className="modal fade w-show-update-tips-dialog"
        >
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-body">
                <CloseBtn />
                <p className="w-show-update-tips">
                Whistle has critical updates available.
                Update to the latest version immediately.
                </p>
                <p>Current version: {state.version}</p>
                <p>Latest version: {state.latestVersion}</p>
                <p>
                  View change:{' '}
                  <a onClick={util.openChangeLog}>
                    CHANGELOG.md
                  </a>
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={donotShowAgain}
                  data-bs-dismiss="modal"
                >
                  Don't Show Again
                </button>
                <a
                  type="button"
                  className="btn btn-primary"
                  onClick={hideUpdateTipsDialog}
                  href={util.UPDATE_URL}
                  target="_blank" rel="noreferrer"
                >
                  View Update Guide
                </a>
              </div>
            </div>
          </div>
        </div>
        <Dialog ref={confirmReloadRef} wstyle="w-confirm-reload-dialog">
          <div className="modal-body w-confirm-reload">
            <CloseBtn />
            <div className="w-reload-data-tips"></div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              data-bs-dismiss="modal"
            >
              No
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={reloadData}
              data-bs-dismiss="modal"
            >
              Yes
            </button>
          </div>
        </Dialog>
        <ListDialog
          ref={deleteRulesDialogRef}
          title="Delete Rules"
          tips="Do you confirm the deletion of all follow rules or group?"
          onConfirm={removeRulesBatch}
          name="rules"
          isRules="1"
          list={state.rules.list}
        />
        <ListDialog
          ref={deleteValuesDialogRef}
          title="Delete Values"
          tips="Do you confirm the deletion of all follow values or group?"
          onConfirm={removeValuesBatch}
          name="values"
          list={state.values.list}
        />
        <ListDialog
          ref={selectRulesDialogRef}
          name="rules"
          modal={state.rules}
          list={state.rules.list}
        />
        <ListDialog
          ref={selectValuesDialogRef}
          title="Export Values"
          name="values"
          list={state.values.list}
        />
        <iframe name="downloadTargetFrame" style={HIDE_STYLE} />
        <form
          ref={exportSessionsFormRef}
          action="cgi-bin/sessions/export"
          style={HIDE_STYLE}
          method="post"
          target="downloadTargetFrame"
        >
          <input ref={exportFilenameRef} name="exportFilename" type="hidden" />
          <input ref={exportFileTypeRef} name="exportFileType" type="hidden" />
          <input ref={sessionsRef} name="sessions" type="hidden" />
        </form>
        <SyncDialog ref={syncDialogRef} />
        <JSONDialog ref={jsonDialogRef} />
        <div id="copyTextBtn" style={HIDE_STYLE} />
        <MockDialog ref={mockDialogRef} />
        <RulesDialog ref={rulesDialogRef} />
        <form
          ref={downloadFormRef}
          action="cgi-bin/download"
          style={HIDE_STYLE}
          method="post"
          target="downloadTargetFrame"
        >
          <input ref={dataTypeRef} name="type" type="hidden" />
          <input ref={filenameRef} name="filename" type="hidden" />
          <input ref={contentRef} name="content" type="hidden" />
        </form>
        <IframeDialog ref={iframeDialogRef} />
        <ImportDialog ref={importDialogRef} />
        <ExportDialog ref={exportDialogRef} />
        {/* 初始化 EditorDialog 给 Rules 里面的快捷键使用 */}
        <EditorDialog textEditor standalone />
        <ServiceDialog />
      </div>
    );
};


dataCenter.getInitialData(function (data) {
  var root = ReactDOM.createRoot(document.getElementById('container'));
  root.render(<Index modal={data} />);
});
