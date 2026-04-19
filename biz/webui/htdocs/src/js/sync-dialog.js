require('../css/sync-dialog.css');
var React = require('react');
var Dialog = require('./dialog');
var util = require('./util');
var dataCenter = require('./data-center');
var KVDialog = require('./kv-dialog');
var Icon = require('./icon');

var showLoading = function(time) {
  return time && (Date.now() - time > 800);
};

var addHistory = function(url, history) {
  return history ? url + (url.indexOf('?') === -1 ? '?' : '&') + 'history=' + encodeURIComponent(history) : url;
};

var SyncDialog = React.forwardRef(function SyncDialog(_, ref) {
  var dialogRef = React.useRef(null);
  var kvDialogRef = React.useRef(null);
  var pluginRef = React.useRef(null);
  var rulesModalRef = React.useRef(null);
  var valuesModalRef = React.useRef(null);
  var loadingRulesRef = React.useRef(false);
  var loadingValuesRef = React.useRef(false);

  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  var _syncRules = React.useCallback(function (history) {
    var rulesUrl = state.rulesUrl;
    if (loadingRulesRef.current || !util.isString(rulesUrl)) {
      return;
    }
    loadingRulesRef.current = Date.now() || 1;
    var url = addHistory(rulesUrl, history);
    var loadRules = dataCenter.createCgi(
      util.getPluginCgiUrl(state.moduleName, url)
    );
    loadRules(function (data, xhr) {
      loadingRulesRef.current = false;
      setState(function (prev) { return Object.assign({}, prev); });
      if (!data) {
        return util.showSystemError(xhr);
      }
      pluginRef.current.selectedRulesHistory = history;
      kvDialogRef.current.show(data, rulesModalRef.current, valuesModalRef.current, false, history);
    });
    setState(function (prev) { return Object.assign({}, prev); });
  }, [state.rulesUrl, state.moduleName]);

  var _syncValues = React.useCallback(function (history) {
    var valuesUrl = state.valuesUrl;
    if (loadingValuesRef.current || !util.isString(valuesUrl)) {
      return;
    }
    loadingValuesRef.current = Date.now() || 1;
    var url = addHistory(valuesUrl, history);
    var loadValues = dataCenter.createCgi(
      util.getPluginCgiUrl(state.moduleName, url)
    );
    loadValues(function (data, xhr) {
      loadingValuesRef.current = false;
      setState(function (prev) { return Object.assign({}, prev); });
      if (!data) {
        return util.showSystemError(xhr);
      }
      pluginRef.current.selectedValuesHistory = history;
      kvDialogRef.current.show(data, rulesModalRef.current, valuesModalRef.current, true, history);
    });
    setState(function (prev) { return Object.assign({}, prev); });
  }, [state.valuesUrl, state.moduleName]);

  var syncRules = React.useCallback(function () {
    _syncRules(pluginRef.current && pluginRef.current.selectedRulesHistory);
  }, [_syncRules]);

  var syncValues = React.useCallback(function () {
    _syncValues(pluginRef.current && pluginRef.current.selectedValuesHistory);
  }, [_syncValues]);

  var onHistoryChange = React.useCallback(function (history, isValues) {
    if (isValues) {
      _syncValues(history);
    } else {
      _syncRules(history);
    }
  }, [_syncRules, _syncValues]);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (plugin, rulesModal, valuesModal, cb) {
        rulesModalRef.current = rulesModal;
        valuesModalRef.current = valuesModal;
        pluginRef.current = plugin;
        if (!util.isString(plugin.rulesUrl)) {
          plugin.rulesUrl = null;
        }
        if (!util.isString(plugin.valuesUrl)) {
          plugin.valuesUrl = null;
        }
        if (plugin.rulesUrl || plugin.valuesUrl) {
          var newState = {
            rulesUrl: plugin.rulesUrl,
            valuesUrl: plugin.valuesUrl,
            moduleName: plugin.moduleName
          };
          if (typeof cb === 'function') {
            setState(newState);
            cb();
          } else {
            setState(newState);
            setTimeout(function () { dialogRef.current.show(); }, 0);
          }
        }
      },
      syncRules: syncRules,
      syncValues: syncValues,
      showKVDialog: function (data, rulesModal, valuesModal, isValues) {
        kvDialogRef.current.show(data, rulesModal, valuesModal, isValues);
      }
    };
  }, [syncRules, syncValues]);

  var loadingRules = loadingRulesRef.current;
  var loadingValues = loadingValuesRef.current;
  return (
    <Dialog ref={dialogRef} wstyle="w-sync-dialog">
      <div className="modal-body">
        <button
          onClick={syncRules}
          disabled={loadingRules || !util.isString(state.rulesUrl)}
          type="button"
          className="btn btn-primary"
        >
          <Icon name="list" />{' '}
          {showLoading(loadingRules) ? 'Loading' : 'Sync'} Rules
        </button>
        <button
          onClick={syncValues}
          disabled={loadingValues || !util.isString(state.valuesUrl)}
          type="button"
          className="btn btn-secondary"
        >
          <Icon name="folder-close" />{' '}
          {showLoading(loadingValues) ? 'Loading' : 'Sync'} Values
        </button>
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
      <KVDialog onHistoryChange={onHistoryChange} ref={kvDialogRef} />
    </Dialog>
  );
});

var SyncDialogWrap = React.memo(React.forwardRef(function SyncDialogWrap(_, ref) {
  var syncDialogRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (plugin, rulesModal, valuesModal, cb) {
        syncDialogRef.current.show(plugin, rulesModal, valuesModal, cb);
      },
      syncRules: function () {
        syncDialogRef.current.syncRules();
      },
      syncValues: function () {
        syncDialogRef.current.syncValues();
      },
      showKVDialog: function (data, rulesModal, valuesModal, isValues) {
        syncDialogRef.current.showKVDialog(data, rulesModal, valuesModal, isValues);
      }
    };
  }, []);

  return <SyncDialog ref={syncDialogRef} />;
}));

module.exports = SyncDialogWrap;
