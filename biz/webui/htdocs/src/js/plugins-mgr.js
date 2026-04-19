require('../css/plugins-mgr.css');
var React = require('react');
var Dialog = require('./dialog');
var dataCenter = require('./data-center');
var util = require('./util');
var storage = require('./storage');
var CloseBtn = require('./close-btn');

var REGISTRY_RE = /^--registry=https?:\/\/[^/?]/;
var SEP_RE = /\s*[|,;\s]+\s*/;

function getRegistry(cmd) {
  if (!cmd || typeof cmd !== 'string') {
    return;
  }
  cmd = cmd.trim().split(SEP_RE);
  for (var i = 0, len = cmd.length; i < len; i++) {
    var name = cmd[i].trim();
    if (REGISTRY_RE.test(name)) {
      return name.substring(11, 1035);
    }
  }
}

var PluginsMgr = React.memo(function PluginsMgr() {
  var _ = React.useState({ list: [], isUpdate: false, _hideDialog: false });
  var state = _[0];
  var setState = _[1];

  var dialogRef = React.useRef(null);
  var cmdRef = React.useRef(null);

  var handleCallback = function(data, xhr) {
    if (util.showHandlePluginInfo(data, xhr)) {
      var registry = getRegistry(cmdRef.current);
      if (registry) {
        dataCenter.plugins.addRegistry({ registry: registry }, function (data) {
          if (data && data.ec === 0) {
            storage.set('pluginsRegistry', registry);
          }
        });
      }
    }
  };

  var installPlugin = function() {
    dataCenter.plugins.installPlugins({ cmd: cmdRef.current }, handleCallback);
  };

  var installPluginExt = function(plugin) {
    var installPlugin = dataCenter.createCgi(util.getPluginCgiUrl(plugin.moduleName, plugin.installUrl), false, true);
    installPlugin({ cmd: cmdRef.current }, handleCallback);
  };

  var show = function(cmd, list, isUpdate) {
    list = list || [];
    var len = list.length;
    cmdRef.current = cmd;
    if (!len) {
      return installPlugin();
    }
    setState({ list: list, isUpdate: isUpdate, _hideDialog: false });
    dialogRef.current.show();
  };

  var hide = function() {
    dialogRef.current.hide();
    setState(function(prev) {
      prev._hideDialog = true;
      return prev;
    });
  };

  var list = state.list || [];
  var isUpdate = state.isUpdate;
  var actionText = isUpdate ? 'Update' : 'Install';

  return (
    <Dialog ref={dialogRef} wstyle="w-plugins-mgr-dialog">
      <div className="modal-header">
        <h4>Select {isUpdate ? 'Updater' : 'Installer'}</h4>
        <CloseBtn />
      </div>
      <div className="modal-body">
        <div className="btn btn-primary plugin-mgr-btn" data-bs-dismiss="modal" onClick={installPlugin}>
          {actionText} <span>(Use Default)</span>
        </div>
        {
          list.map(function (item) {
            return (
              <div className="btn btn-secondary plugin-mgr-btn" data-bs-dismiss="modal"
                key={item.moduleName} onClick={function() { installPluginExt(item); }}>
                {actionText} <span>(Use plugin {util.getSimplePluginName(item.moduleName)})</span>
              </div>
            );
          })
        }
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
  );
});

module.exports = PluginsMgr;
