require('../css/plugins.css');
var $ = require('jquery');
var React = require('react');
var events = require('./events');
var Dialog = require('./dialog');
var dataCenter = require('./data-center');
var util = require('./util');
var win = require('./win');
var LazyInit = require('./lazy-init');
var storage = require('./storage');
var PluginsMgr = require('./plugins-mgr');
var ContextMenu = require('./context-menu');
var iframes = require('./iframes');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');


var CMD_RE = /^([\w]{1,12})(\s+-g)?$/;
var WHISTLE_PLUGIN_RE = /(?:^|[\s,;|])(?:@[\w.~-]+\/)?whistle\.[a-z\d_-]+(?:\@[\w.^~*-]*)?(?:$|[\s,;|])/;
var PLUGIN_NAME_RE = /^((?:@[\w.~-]+\/)?whistle\.[a-z\d_-]+)(?:\@([\w.^~*-]*))?$/;
var SPACE_RE = /\s+$/;
var REGISTRY_RE = /^--registry=https?:\/\/[^/?]/;
var SEP_RE = /\s*[|,;\s]+\s*/;
var SELECT_STYLE = {width: 270};
var pendingEnable;
var registryCache;

var CTX_MENU_LIST = [
  { name: 'Copy' },
  { name: 'Disable' },
  { name: 'Option' },
  { name: 'Rules' },
  { name: 'Update' },
  { name: 'Uninstall' },
  { name: 'Install' },
  {
    name: 'Others',
    action: 'Plugins',
    list: []
  },
  { name: 'Help', sep: true }
];

function getPluginList(plugins, installUrls, disabledPlugins, disabledAllPlugins) {
  if (!plugins) {
    return [];
  }
  return Object.keys(plugins).sort(util.getPluginComparator(plugins))
    .map(function (name) {
      var plugin = plugins[name];
      if (!disabledAllPlugins && !dataCenter.disableInstaller && plugin && installUrls && disabledPlugins
            && plugin.installUrl && !disabledPlugins[name.slice(0, -1)]) {
        installUrls.push(plugin);
      }
      return plugin;
    });
}

function parseRegistry(cmd) {
  if (!cmd) {
    return '';
  }
  cmd = cmd.split(SEP_RE);
  for (var i = 0, len = cmd.length; i < len; i++) {
    var name = cmd[i];
    if (REGISTRY_RE.test(name)) {
      return name.substring(11, 1035);
    }
  }
  return '';
}

function enableAllPlugins(e) {
  if (pendingEnable) {
    return;
  }
  pendingEnable = setTimeout(function () {
    pendingEnable = null;
  }, 2000);
  events.trigger('disableAllPlugins', e);
}

function getArgvs(account, dir) {
  var params = account ? ' --account=' + account : '';
  return params + (dir ? ' --dir=' + dir : '');
}

function getCmd(addArgv) {
  var cmdName = dataCenter.getServerInfo().cmdName;
  var g = '';
  if (cmdName && CMD_RE.test(cmdName)) {
    cmdName = RegExp.$1 + ' ';
    g = ' ' + RegExp.$2.trim();
  } else {
    cmdName = 'w2 ';
  }
  return cmdName + 'install' + g + ' ' + (addArgv ? getArgvs(dataCenter.account, dataCenter.whistleName) : '');
}

window.getWhistleProxyServerInfo = function () {
  var serverInfo = dataCenter.getServerInfo();
  return serverInfo && $.extend(true, {}, serverInfo);
};

function getParams(plugin) {
  return getArgvs(plugin.account, plugin.dir);
}

function getUpdateUrl(plugin) {
  return plugin.updateUrl || plugin.moduleName;
}

function hasRules(plugin) {
  return plugin.rules || plugin._rules || plugin.resRules;
}

function isOpenExternal(plugin) {
  return (plugin.pluginHomepage || plugin.openExternal) && !plugin.openInPlugins && !plugin.openInModal;
}

function getHomePage(plugin) {
  return plugin.pluginHomepage || 'plugin.' + util.getSimplePluginName(plugin) + '/';
}

function getRegistry(url) {
  return /^https?:\/\/[^/?]/.test(url) && url.length <= 1024 ? url : '';
}

function parsePluginName(list, registry) {
  if (util.isString(list)) {
    list = list.split(/[\s,;|]+/);
  } else if (!Array.isArray(list)) {
    return;
  }
  var plugins = [];
  list.forEach(function (name) {
    if (util.isString(name)) {
      name = name.trim();
      if (PLUGIN_NAME_RE.test(name)) {
        plugins.push(name);
      }
    }
  });
  return plugins.length && {
    plugins: plugins.join(' '),
    registry: getRegistry(registry)
  };
}

function Home(props) {
  var _React$useState = React.useState(function () {
    return {
      plugin: null,
      cmdMsg: '',
      installMsg: '',
      install: false,
      registry: '',
      registryChanged: false,
      registryList: [],
      isSys: false,
      copied: false
    };
  }), state = _React$useState[0], setState = _React$useState[1];

  var pluginsRef = React.useRef(null);
  var pluginsMgrDialogRef = React.useRef(null);
  var pluginRulesDialogRef = React.useRef(null);
  var textareaRef = React.useRef(null);
  var operatePluginDialogRef = React.useRef(null);
  var hasNewPluginRef = React.useRef(false);
  var installUrlsRef = React.useRef(null);
  var updateCmdTimerRef = React.useRef(null);
  var stateRef = React.useRef(state);
  stateRef.current = state;

  var setUpdateAllBtnState = function () {
    events.trigger('setUpdateAllBtnState', hasNewPluginRef.current);
  };

  var getRegistryList = function (cb) {
    var list = [];
    if (installUrlsRef.current) {
      installUrlsRef.current.forEach(function(plugin) {
        var reg = plugin.installUrl && plugin.installRegistry;
        Array.isArray(reg) && reg.forEach(function(r) {
          if (r && list.indexOf(r) === -1) {
            list.push(r);
          }
        });
      });
    }
    dataCenter.plugins.getRegistryList(function(data, xhr) {
      var registry = storage.get('pluginsRegistry');
      if (!data) {
        util.showSystemError(xhr);
      } else if (data.ec !== 0) {
        win.alert(data.em);
      } else {
        registryCache = dataCenter.getPluginRegistry();
        data.list.forEach(function(url) {
          if (registryCache.indexOf(url) === -1) {
            registryCache.push(url);
          }
        });
      }
      if (list.length) {
        registryCache = registryCache || [];
        list.forEach(function(url) {
          if (registryCache.indexOf(url) === -1) {
            registryCache.push(url);
          }
        });
      }
      if (!registryCache) {
        return;
      }
      if (!REGISTRY_RE.test('--registry=' + registry)) {
        registry = '';
      }
      cb(registryCache, registry);
    });
  };

  var showMsgDialog = function () {
    operatePluginDialogRef.current.show();
    if (stateRef.current.install) {
      setTimeout(function() {
        textareaRef.current && textareaRef.current.focus();
      }, 600);
    }
  };

  var updateCmdMsg = function (msg, cb) {
    if (stateRef.current.install) {
      setState(function (s) { return Object.assign({}, s, { installMsg: msg }); });
    } else {
      setState(function (s) { return Object.assign({}, s, { cmdMsg: msg }); });
    }
    cb && setTimeout(cb, 0);
  };

  var setRegistry = function (registry, changed) {
    setState(function (s) { return Object.assign({}, s, { registry: registry, registryChanged: changed !== false }); });
    storage.set('pluginsRegistry', registry);
  };

  var showUpdate = function (plugin) {
    getRegistryList(function(result, r) {
      setState(function (s) {
        return Object.assign({}, s, {
          cmdMsg: getCmd() + getUpdateUrl(plugin) + getParams(plugin),
          isSys: plugin.isSys,
          install: false,
          registry: r || plugin.registry || '',
          registryChanged: true,
          registryList: result
        });
      });
      setTimeout(showMsgDialog, 0);
    });
  };

  var showInstall = function (list, registry, isUpdate) {
    getRegistryList(function(result, r) {
      var newState = {
        install: !isUpdate,
        registryList: result,
        registry: r || '',
        registryChanged: true
      };
      var options = parsePluginName(list, registry);
      if (options) {
        var cmdMsg = getCmd(true) + ' ' + options.plugins;
        newState.cmdMsg = cmdMsg;
        newState.installMsg = cmdMsg;
        if (options.registry) {
          newState.registry = options.registry;
        }
      }
      setState(function (s) { return Object.assign({}, s, newState); });
      setTimeout(showMsgDialog, 0);
    });
  };

  var showDialog = function () {
    pluginRulesDialogRef.current.show();
  };

  var onShowRules = function (name) {
    var plugin = props.data.plugins[name + ':'];
    plugin.name = name;
    setState(function (s) { return Object.assign({}, s, { plugin: plugin }); });
    setTimeout(showDialog, 0);
  };

  var execCmd = function () {
    var s = stateRef.current;
    var install = s.install;
    var cmd = install ? s.installMsg : s.cmdMsg;
    if (!cmd) {
      return;
    }
    pluginsMgrDialogRef.current.show(cmd, installUrlsRef.current, !install);
  };

  var onOpen = function (e) {
    var name = e.target.getAttribute('data-name');
    var data = props.data;
    var plugin = data && data.plugins && data.plugins[name + ':'] || {};
    if (plugin.openInModal) {
      events.trigger('showPluginOption', plugin);
    } else {
      props.onOpen && props.onOpen(e);
    }
    e.preventDefault();
  };

  var syncData = function (plugin) {
    dataCenter.syncData(plugin);
  };

  var showRules = function (e) {
    var name = $(e.target).attr('data-name');
    onShowRules(name);
  };

  var onCmdChange = function (e) {
    var cmd = e.target.value;
    updateCmdMsg(cmd);
    updateCmdTimerRef.current = updateCmdTimerRef.current || setTimeout(function() {
      updateCmdTimerRef.current = null;
      setRegistry(parseRegistry(cmd), false);
    }, 1000);
  };

  var onRegistry = function (e) {
    var registry = e.target.value;
    if (registry === '+Add') {
      var textarea = textareaRef.current;
      var pkgs = [];
      var regs = [];
      var regCmdName = '--registry=';
      textarea.value.trim().split(/\s+/).forEach(function(cmd) {
        if (cmd.indexOf(regCmdName)) {
          pkgs.push(cmd);
        } else {
          regs.push(cmd);
        }
      });
      if (!regs.length) {
        regs.push(regCmdName);
      }
      updateCmdMsg(pkgs.concat(regs).join(' '), function() {
        textarea.focus();
      });
      return;
    }
    setRegistry(registry);
  };

  var onShowUpdate = function (e) {
    var name = $(e.target).attr('data-name');
    var plugin = props.data.plugins[name + ':'];
    dataCenter.checkPluginUpdates(plugin, function(showService) {
      if (showService) {
        return util.showService('/plugins/store?plugin=' + encodeURIComponent(name));
      }
      showUpdate(plugin);
    });
  };

  var onShowUninstall = function (e) {
    var name = $(e.target).attr('data-name');
    var plugin = props.data.plugins[name + ':'];
    showUninstall(plugin);
  };

  var showUninstall = function (plugin) {
    var name = plugin.moduleName;
    win.confirm('Do you confirm uninstalling the plugin \'' + name + '\'?', function(ok) {
      if (ok) {
        dataCenter.plugins.uninstallPlugins({ name: util.getSimplePluginName(plugin) }, function(data, xhr) {
          if (!data) {
            return util.showSystemError(xhr);
          }
          if (data.ec) {
            return win.alert((data.em || 'Error') + ', ' + 'try again or manually delete the directory:\n' + plugin.path,
              plugin.path
              , 'Copy Directory Path');
          }
          util.showHandlePluginInfo(data);
        });
      }
    });
  };

  var enableAllPluginsFn = function (e) {
    var data = props.data || {};
    if (pendingEnable || !data.disabledAllPlugins) {
      return;
    }
    win.confirm('Do you want to turn on Plugins?', function (sure) {
      sure && enableAllPlugins(e);
    });
  };

  var showService = function () {
    util.showService('/plugins/store');
  };

  var handleLeave = function () {
    setState(function (s) { return Object.assign({}, s, { copied: false }); });
  };

  var handleCopy = function () {
    setState(function (s) { return Object.assign({}, s, { copied: true }); });
  };

  React.useEffect(function () {
    var pluginsElem = $(pluginsRef.current);
    setUpdateAllBtnState();
    events.on('openPluginOption', function(_, plugin) {
      if (!plugin) {
        return;
      }
      if (plugin.openInModal) {
        return events.trigger('showPluginOption', plugin);
      }
      var url = getHomePage(plugin);
      if (isOpenExternal(plugin)) {
        return window.open(url);
      }
      events.trigger('showPluginOptionTab', plugin);
    });
    events.on('showUninstallPlugin', function(_, plugin) {
      showUninstall(plugin);
    });
    events.on('showInstallPlugin', function(_, plugin) {
      showUpdate(plugin);
    });
    events.on('showPluginRules', function(_, plugin) {
      onShowRules(util.getSimplePluginName(plugin));
    });
    events.on('installPlugins', function() {
      showInstall();
    });
    events.on('showInstallPlugins', function(_, list, registry) {
      showInstall(list, registry);
    });
    events.on('showUpdatePlugins', function(_, list, registry) {
      showInstall(list, registry, true);
    });
    events.on('highlightPlugin', function(_, name) {
      if (!name) {
        return;
      }
      var elem = pluginsElem.find('.w-plugins-item[data-name="' + name + '"]');
      if (elem.length) {
        util.shakeElem(elem);
      }
    });
    events.on('updateAllPlugins', function () {
      var data = props.data || {};
      var plugins = data.plugins || {};
      var newPlugins = {};
      var registry;
      getPluginList(plugins).forEach(function (plugin) {
        if (!plugin || plugin.isProj || !util.compareVersion(plugin.latest, plugin.version)) {
          return;
        }
        registry = registry || plugin.registry;
        var account = getParams(plugin);
        var list = newPlugins[account] || [];
        list.push(getUpdateUrl(plugin));
        newPlugins[account] = list;
      });
      var cmdMsg = Object.keys(newPlugins)
        .map(function (registry) {
          var list = newPlugins[registry].join(' ');
          return getCmd() + list + registry;
        })
        .join('\n\n');
      cmdMsg && getRegistryList(function(result, r) {
        setState(function (s) {
          return Object.assign({}, s, {
            cmdMsg: cmdMsg,
            install: false,
            registry: r || registry || '',
            registryChanged: true,
            registryList: result
          });
        });
        setTimeout(showMsgDialog, 0);
      });
    });
  }, []);

  // set update all btn state
  React.useEffect(function () {
    setUpdateAllBtnState();
  });

  // render
  var data = props.data || {};
  var plugins = data.plugins || {};
  var installUrls = [];
  var disabledPlugins = data.disabledPlugins || {};
  var list = getPluginList(plugins, installUrls, disabledPlugins, data.disabledAllPlugins);
  var plugin = state.plugin || {};
  var install = state.install;
  var cmdMsg = (install ? state.installMsg : state.cmdMsg) || '';
  var registryList = state.registryList || [];
  var registry = state.registry || '';
  var disabled = data.disabledAllPlugins;
  var ndp = data.ndp;
  hasNewPluginRef.current = false;
  installUrlsRef.current = installUrls;

  if (state.registryChanged) {
    // Note: mutating state directly for registryChanged is fine here since it's
    // a one-shot flag that gets consumed in the same render pass.
    state.registryChanged = false;
    var regCmd = registry ? ' --registry=' + registry + '  ' : '';
    if (cmdMsg) {
      var r = SPACE_RE.exec(cmdMsg);
      var spaces = r && r[0];
      cmdMsg = cmdMsg.split('\n').map(function(line) {
        line = line.trim();
        line = line.split(/\s+/).filter(function(cmd) {
          return cmd.indexOf('--registry') !== 0;
        }).join(' ');
        if (line && regCmd) {
          line += regCmd;
        }
        return line;
      }).filter(util.noop).join('\n');
      if (spaces && !registry) {
        cmdMsg += spaces;
      } else if (cmdMsg === 'w2 install') {
        cmdMsg += ' ';
      }
    } else {
      cmdMsg = getCmd(true) + ' ' + (regCmd ? regCmd : '');
    }
    state.cmdMsg = cmdMsg;
    state.installMsg = cmdMsg;
  }

  var disabledBtn = !WHISTLE_PLUGIN_RE.test(cmdMsg);
  var selectStyle = dataCenter.whistleId ? SELECT_STYLE : undefined;

  return (
    <div
      ref={pluginsRef}
      className="fill v-box w-plugins"
      style={{ display: props.hide ? 'none' : '' }}
    >
      <div className="w-plugins-headers">
        <table className="table">
          <thead>
            <tr>
              <th className="w-plugins-order">#</th>
              <th className="w-plugins-active">Active</th>
              <th className="w-plugins-date">Date</th>
              <th className="w-plugins-name">Name</th>
              <th className="w-plugins-version">Version</th>
              <th className="w-plugins-operation">Operation</th>
              <th className="w-plugins-desc">Description</th>
            </tr>
          </thead>
        </table>
      </div>
      <div className="fill w-plugins-list">
        <table className="table table-hover">
          <tbody>
            {list.length ? (
              list.map(function (plugin, i) {
                var name = util.getSimplePluginName(plugin);
                var checked = !disabledPlugins[name];
                var openInModal = plugin.openInModal;
                var openExternal = isOpenExternal(plugin);
                var url = getHomePage(plugin);
                var homepage = plugin.homepage;
                var hasNew = util.compareVersion(
                  plugin.latest,
                  plugin.version
                );
                if (hasNew) {
                  hasNew = ' (NEW: ' + plugin.latest + ')';
                  hasNewPluginRef.current = true;
                }
                return (
                  <tr
                    key={name}
                    data-name={name}
                    className={
                      'w-plugins-item' +
                      (!disabled && checked ? '' : ' w-plugins-disable') +
                      (hasNew ? ' w-has-new-version' : '')
                    }
                  >
                    <th
                      className="w-plugins-order"
                      onDoubleClick={enableAllPluginsFn}
                    >
                      {i + 1}
                    </th>
                    <td
                      className="w-plugins-active"
                      onDoubleClick={enableAllPluginsFn}
                    >
                      <input
                        type="checkbox"
                        title={
                          ndp
                            ? 'Not allowed disable plugins'
                            : disabled
                              ? 'Disabled'
                              : (checked ? 'Disable ' : 'Enable ') + name
                        }
                        data-name={name}
                        checked={ndp || checked}
                        disabled={!ndp && disabled}
                        onChange={props.onChange}
                        className={ndp ? 'w-not-allowed' : undefined}
                      />
                    </td>
                    <td className="w-plugins-date">
                      {util.toLocaleString(new Date(plugin.mtime))}
                    </td>
                    <td className="w-plugins-name" title={plugin.moduleName}>
                      {plugin.noOpt ? <span>{name}</span> : <a
                        href={openInModal ? null : url}
                        target="_blank"
                        data-name={name}
                        title={'Show ' + plugin.moduleName + ' Option'}
                        onClick={openExternal ? null : onOpen} rel="noreferrer"
                      >
                        {name}
                      </a>}
                    </td>
                    <td className="w-plugins-version">
                      {homepage ? (
                        <a href={homepage} target="_blank" title={'Show ' + plugin.moduleName + ' Help'} rel="noreferrer">
                          {plugin.version}
                        </a>
                      ) : plugin.version}
                      {hasNew ? <a
                        className="w-new-version"
                        data-name={name}
                        onClick={onShowUpdate}
                        title={'Update ' + plugin.moduleName}
                      >{hasNew}</a> : null}
                    </td>
                    <td className="w-plugins-operation">
                      {plugin.noOpt ? <span className="disabled">Option</span> : <a
                        href={openInModal ? null : url}
                        target="_blank"
                        data-name={name}
                        className="w-plugin-btn"
                        onClick={openExternal ? null : onOpen} rel="noreferrer"
                      >
                        Option
                      </a>}
                      {hasRules(plugin) ? (
                        <a
                          draggable="false"
                          data-name={name}
                          onClick={showRules}
                        >
                          Rules
                        </a>
                      ) : (
                        <span className="disabled">Rules</span>
                      )}
                      {plugin.isProj ? (
                        <span className="disabled">Update</span>
                      ) : (
                        <a
                          draggable="false"
                          className="w-plugin-btn w-plugin-update-btn"
                          data-name={name}
                          onClick={onShowUpdate}
                        >
                          Update
                        </a>
                      )}
                      {(plugin.isProj || plugin.notUn) ? (
                        <span className="disabled">Uninstall</span>
                      ) : (
                        <a
                          draggable="false"
                          className="w-delete"
                          data-name={name}
                          onClick={onShowUninstall}
                        >
                          Uninstall
                        </a>
                      )}
                      {homepage ? (
                        <a
                          href={homepage}
                          className="w-plugin-btn"
                          target="_blank" rel="noreferrer"
                        >
                          Help
                        </a>
                      ) : (
                        <span className="disabled">Help</span>
                      )}
                      {util.isString(plugin.rulesUrl) ||
                      util.isString(plugin.valuesUrl) ? (
                          <a
                            className="w-plugin-btn"
                            onClick={function () {
                              syncData(plugin);
                            }}
                          >
                          Sync
                          </a>
                        ) : undefined}
                    </td>
                    <td className="w-plugins-desc" title={plugin.description}>
                      {plugin.description}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" className="w-empty">
                  <a
                    href="https://github.com/whistle-plugins"
                    target="_blank" rel="noreferrer"
                  >
                    Empty
                  </a>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Dialog ref={pluginRulesDialogRef} wstyle="w-plugin-rules-dialog">
        <div className="modal-header">
          <h4>{plugin.name}</h4>
          <CloseBtn />
        </div>
        <div className="modal-body">
          <div className="w-plugin-rules">
            {plugin.rules ? (
              <fieldset>
                <legend>rules.txt</legend>
                <pre>{plugin.rules}</pre>
              </fieldset>
            ) : null}
            {plugin._rules ? (
              <fieldset>
                <legend>reqRules.txt (_rules.txt)</legend>
                <pre>{plugin._rules}</pre>
              </fieldset>
            ) : null}
            {plugin.resRules ? (
              <fieldset>
                <legend>resRules.txt</legend>
                <pre>{plugin.resRules}</pre>
              </fieldset>
            ) : null}
          </div>
        </div>
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            data-bs-dismiss="modal"
          >
            Close
          </button>
        </div>
      </Dialog>
      <Dialog ref={operatePluginDialogRef} wstyle="w-plugin-update-dialog">
        <div className="modal-body">
          <h5>{
            install ? 'Enter plugin name(s) (space-separated) and click Install:' : 'Update the following plugin(s):'
          }</h5>
          <textarea
            ref={textareaRef}
            value={cmdMsg || ''}
            placeholder={install ? 'SUCH AS: whistle.inspect whistle.abc@1.0.0 @scope/whistle.xyz' : undefined}
            className={'w-plugin-update-cmd' + (install ? ' w-plugin-install' : '')}
            maxLength="600"
            onChange={onCmdChange}
            onKeyDown={util.handleTab}
          />
          <a
            onMouseLeave={handleLeave}
            onClick={handleCopy}
            className={'w-copy-text-with-tips w-plugin-copy-cmd' + (state.copied ? ' w-copied-text' : '')}
            data-clipboard-text={state.copied ? null : cmdMsg}
          >{state.copied ? 'Copied' : 'Copy'}</a>
        </div>
        <div className="modal-footer">
          {(registryList.length || registry) ? <label className="w-registry-list">
            <strong>--registry=</strong>
            <select className="form-control" value={registry} onChange={onRegistry} style={selectStyle}>
              <option value="">None</option>
              {
                registryList.map(function(url) {
                  return (
                    <option key={url} value={url}>{url}</option>
                  );
                })
              }
              {registry && registryList.indexOf(registry) === -1 ? <option key={registry} value={registry}>{registry}</option> : null}
              <option value="+Add">+Add</option>
            </select>
          </label> : <label className="w-registry-list">
            <strong>--registry=</strong>
            <select className="form-control" value={registry} onChange={onRegistry} style={selectStyle}>
              <option value="">None</option>
              <option value="+Add">+Add</option>
            </select>
          </label>}
          <button
            type="button"
            className="btn btn-secondary"
            data-bs-dismiss="modal"
          >
            Cancel
          </button>
          {dataCenter.whistleId ? <button
            type="button"
            className="btn btn-warning"
            data-bs-dismiss="modal"
            onClick={showService}
          >
            <Icon name="gift" />
            Plugins
          </button> : null}
          <button
            type="button"
            className="btn btn-primary"
            data-bs-dismiss="modal"
            onClick={execCmd}
            disabled={disabledBtn}
          >
            {install ? 'Install' : 'Update'}
          </button>
        </div>
      </Dialog>
      <PluginsMgr ref={pluginsMgrDialogRef} />
    </div>
  );
}

function getPluginInfo(plugin) {
  if (!plugin) {
    return '';
  }
  var copyText = [];
  copyText.push('Name: ' + plugin.moduleName);
  copyText.push('Version: ' + plugin.version);
  if (plugin.homepage) {
    copyText.push('Homepage: ' + plugin.homepage);
  }
  return copyText.join('\n');
}

function Tabs(props) {
  var tabPanelRef = React.useRef(null);
  var contextMenuRef = React.useRef(null);
  var resizeHandlerRef = React.useRef(null);
  var curPluginRef = React.useRef(null);
  var prevHideRef = React.useRef(props.hide);

  React.useEffect(function () {
    var tabPanel = tabPanelRef.current;
    var wrapper = tabPanel.parentNode;
    var timer;

    function resizeHandler() {
      clearTimeout(timer);
      timer = setTimeout(_resizeHandler, 60);
    }

    function _resizeHandler() {
      if (props.hide) {
        return;
      }
      var height = wrapper.offsetHeight;
      if (height) {
        tabPanel.style.width = wrapper.offsetWidth + 'px';
        tabPanel.style.height = height + 'px';
      }
    }
    resizeHandlerRef.current = resizeHandler;
    resizeHandler();
    $(window).on('resize', resizeHandler);
  }, []);

  // resize when becoming visible
  React.useEffect(function () {
    if (prevHideRef.current && !props.hide) {
      resizeHandlerRef.current && resizeHandlerRef.current();
    }
    prevHideRef.current = props.hide;
  });

  var onClose = function (e) {
    props.onClose && props.onClose(e);
    e.stopPropagation();
  };

  var onContextMenu = function (e) {
    e.preventDefault();
    var target = $(e.target);
    var row = target.closest('.w-plugins-item');
    var active;
    if (!row.length) {
      active = target.parent().hasClass('active');
      row = target.closest('.w-plugins-tab');
    }
    var name = row.attr('data-name') || '';
    var plugin = props.plugins[name + ':'];
    var disabledPlugins = props.disabledPlugins || {};
    var disabled = !plugin;
    curPluginRef.current = plugin;
    var copyText;
    if (plugin) {
      copyText = getPluginInfo(plugin);
    } else if (name === 'Plugins') {
      copyText = getPluginList(props.plugins).map(getPluginInfo).join('\n\n');
    }
    CTX_MENU_LIST[0].disabled = !copyText;
    CTX_MENU_LIST[0].copyText = copyText;
    CTX_MENU_LIST[1].name = name && disabledPlugins[name] ? 'Enable' : 'Disable';
    CTX_MENU_LIST[1].disabled = disabled || props.ndp || props.disabledAllPlugins;
    CTX_MENU_LIST[2].disabled = disabled || plugin.noOpt || active;
    CTX_MENU_LIST[3].disabled = disabled || !hasRules(plugin);
    CTX_MENU_LIST[4].disabled = disabled || plugin.isProj;
    CTX_MENU_LIST[5].disabled = disabled || plugin.isProj || plugin.notUn;
    CTX_MENU_LIST[8].disabled = plugin && !plugin.homepage;
    var pluginItem = CTX_MENU_LIST[7];
    util.addPluginMenus(
      pluginItem,
      dataCenter.getPluginsMenus(),
      6,
      disabled,
      null,
      plugin && util.getSimplePluginName(plugin)
    );
    var data = util.getMenuPosition(e, 110, 250 - (pluginItem.hide ? 0 : 30));
    data.list = CTX_MENU_LIST;
    contextMenuRef.current.show(data);
  };

  var onClickContextMenu = function (action, _, parentAction, name) {
    var plugin = curPluginRef.current;
    switch (parentAction || action) {
    case 'Option':
      return events.trigger('openPluginOption', plugin);
    case 'Rules':
      return events.trigger('showPluginRules', plugin);
    case 'Disable':
      return events.trigger('disablePlugin', [plugin, true]);
    case 'Enable':
      return events.trigger('disablePlugin', [plugin, false]);
    case 'Update':
      return events.trigger('showInstallPlugin', plugin);
    case 'Uninstall':
      return events.trigger('showUninstallPlugin', plugin);
    case 'Help':
      var homepage = plugin && plugin.homepage;
      return window.open(homepage || util.getDocUrl('extensions/usage.html'));
    case 'Install':
      return events.trigger('showInstallPlugins');
    case 'Plugins':
      iframes.fork(action, {
        port: dataCenter.getPort(),
        type: 'plugins',
        name: name,
        plugin: plugin,
        plugins: getPluginList(props.plugins),
        getRegistryList: function () {} // no-op, registry list is internal
      });
      return;
    }
  };

  // render
  var tabs = props.tabs || [];
  var activeName = 'Home';
  var disabled = props.disabledAllPlugins;
  var active = props.active;
  if (active && active != activeName) {
    for (var i = 0, len = tabs.length; i < len; i++) {
      var tab = tabs[i];
      if (tab.name == active) {
        activeName = tab.name;
        break;
      }
    }
  }

  return (
    <div
      className="w-nav-tabs fill v-box"
      style={{
        display: props.hide ? 'none' : '',
        paddingTop: disabled ? 0 : undefined
      }}
      onContextMenu={onContextMenu}
    >
      {disabled ? (
        <div className="w-record-status" style={{ marginBottom: 5 }}>
          All plugins are currently disabled
          <button className="btn btn-primary" onClick={enableAllPlugins}>
            Enable
          </button>
        </div>
      ) : null}
      <ul className="nav nav-tabs">
        <li
          className={
            'w-nav-normal-tab' + (activeName == 'Home' ? ' active' : '')
          }
          data-name="Home"
          onClick={props.onActive}
        >
          <a draggable="false" data-name="Plugins" className="w-plugins-tab">
            <Icon name="th-large" />
            Plugins
          </a>
        </li>
        {tabs.map(function (tab) {
          var disd;
          var favicon;
          if (util.pluginIsDisabled(props, tab.name)) {
            disd = true;
          } else {
            favicon = util.getPluginIcon(dataCenter.getPlugin(tab.name + ':'));
          }
          return (
            <li key={tab.name} className={activeName == tab.name ? ' active' : ''}>
              <a
                data-name={tab.name}
                title={tab.name}
                onClick={props.onActive}
                draggable="false"
                className={'w-plugins-tab' + (disd ? ' w-plugin-tab-disabled' : '')}
              >
                {disd ? (
                  <Icon data-name={tab.name} name="ban-circle" />
                ) : (favicon ? <img src={favicon} /> : undefined)}
                {tab.name}
                <span
                  data-name={tab.name}
                  className="w-close-icon"
                  onClick={onClose}
                >
                  &times;
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className="fill v-box w-nav-tab-panel w-fix-drag">
        <div ref={tabPanelRef} className="fill v-box">
          <Home
            data={props}
            hide={activeName != 'Home'}
            onChange={props.onChange}
            onOpen={props.onOpen}
          />
          {tabs.map(function (tab) {
            return (
              <LazyInit key={tab.name} inited={activeName == tab.name}>
                <iframe
                  style={{ display: activeName == tab.name ? '' : 'none' }}
                  src={tab.url}
                  onLoad={dataCenter.handleIframeLoad}
                />
              </LazyInit>
            );
          })}
        </div>
      </div>
      <ContextMenu onClick={onClickContextMenu} ref={contextMenuRef} />
    </div>
  );
}

module.exports = Tabs;
