require('../css/network-settings.css');
var $ = require('jquery');
var React = require('react');
var NetworkModal = require('./network-modal');
var Dialog = require('./dialog');
var columns = require('./columns');
var dataCenter = require('./data-center');
var events = require('./events');
var util = require('./util');
var win = require('./win');
var storage = require('./storage');
var Icon = require('./icon');
var HelpIcon = require('./help-icon');
var CloseBtn = require('./close-btn');

var NOT_EMPTY_STYLE = { backgroundColor: 'var(--b-filtered)' };
var NOT_EMPTY_RE = /[^\s]/;
var DATA_KEY_TIPS = 'e.g.: res.body or res.body:/"msgno":"(\w+)"/ ...';

function getNetworkSettings() {
  return $.extend(dataCenter.getFilterText(), {
    columns: columns.getAllColumns()
  });
}

var Settings = React.forwardRef(function Settings(_, ref) {
  var networkSettingsDialogRef = React.useRef(null);
  var editCustomColumnRef = React.useRef(null);
  var newColumnNameRef = React.useRef(null);

  var draggerRef = React.useRef(null);
  if (!draggerRef.current) {
    var dragger = columns.getDragger();
    dragger.onDrop = dragger.onDrop.bind({ onColumnsResort: function () {
      events.trigger('onColumnsChanged');
      setState(function (prev) { return $.extend({}, prev, { columns: columns.getAllColumns() }); });
    }});
    draggerRef.current = dragger;
  }

  var initState = React.useRef(null);
  if (!initState.current) {
    var urlType = storage.get('urlType');
    initState.current = $.extend(getNetworkSettings(), {
      dragger: draggerRef.current,
      urlType: urlType === '-' ? '-' : ''
    });
  }

  var _React$useState = React.useState(initState.current),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var setCustomColumn = React.useCallback(function (name, key, value) {
    dataCenter.setCustomColumn(
      {
        name: name,
        value: value,
        key: key
      },
      function (data, xhr) {
        if (!data) {
          util.showSystemError(xhr);
          return;
        }
        editCustomColumnRef.current.hide();
        var lname = name.toLowerCase();
        dataCenter[lname] = value || name;
        dataCenter[lname + 'Key'] = key;
        setState(function (prev) { return $.extend({}, prev); });
        events.trigger('onColumnTitleChange');
      }
    );
  }, []);

  var setSettings = React.useCallback(function (settings) {
    if (!settings) {
      return;
    }
    var s = stateRef.current;
    var filterTextChanged;
    var filterChanged;
    var columnsChanged;
    var viewOwn = settings.viewOwn;
    if (util.isBool(viewOwn) && dataCenter.isOnlyViewOwnData() !== viewOwn) {
      dataCenter.setOnlyViewOwnData(viewOwn);
      filterChanged = true;
    }
    var treeView = settings.treeView;
    if (util.isBool(treeView) && treeView !== (storage.get('isTreeView') === '1')) {
      events.trigger('switchTreeView');
    }

    var viewInWin = settings.viewAllInWindow;
    if (util.isBool(viewInWin) && viewInWin !== (storage.get('viewAllInNewWindow') === '1')) {
      storage.set('viewAllInNewWindow', viewInWin ? '1' : '');
    }

    var disabledHNR = settings.disabledHNR;
    if (util.isBool(disabledHNR) && disabledHNR !== (storage.get('disabledHNR') === '1')) {
      storage.set('disabledHNR', disabledHNR ? '1' : '');
    }

    var disabledFilterText = settings.disabledFilterText;
    if (util.isBool(disabledFilterText) && disabledFilterText !== !!s.disabledFilterText) {
      s.disabledFilterText = disabledFilterText;
      filterTextChanged = true;
    }

    var disabledExcludeText = settings.disabledExcludeText;
    if (util.isBool(disabledExcludeText) && disabledExcludeText !== !!s.disabledExcludeText) {
      s.disabledExcludeText = disabledExcludeText;
      filterTextChanged = true;
    }

    var excludeText = settings.excludeText;
    if (util.isString(excludeText) && excludeText !== s.excludeText) {
      s.excludeText = excludeText;
      filterTextChanged = true;
    }

    var filterText = settings.filterText;
    if (util.isString(filterText) && filterText !== s.filterText) {
      s.filterText = filterText;
      filterTextChanged = true;
    }


    var list = settings.columns;
    if (Array.isArray(list)) {
      s.columns.forEach(function(col) {
        var selected = list.indexOf(col.name) !== -1;
        if (col.selected !== selected) {
          columnsChanged = true;
          columns.setSelected(col.name, selected);
        }
      });
    }
    if (settings.maxRows > 0) {
      NetworkModal.setMaxRows(settings.maxRows);
    }

    if (filterTextChanged || filterChanged) {
      if (filterTextChanged) {
        dataCenter.setFilterText(s);
      }
      events.trigger('filterChanged');
    } else if (columnsChanged) {
      events.trigger('onColumnsChanged');
    }
    setState(function (prev) { return $.extend({}, prev); });

    ['Custom1', 'Custom2'].forEach(function(name) {
      var lname = name.toLowerCase();
      var keyName = lname + 'Key';
      var value = settings[lname];
      var key = settings[keyName] || '';
      if (util.isString(value) && util.isString(key)) {
        value = value.trim();
        key = key.trim();
        if (value && (dataCenter[lname] !== value || (dataCenter[keyName] || '') !== key)) {
          setCustomColumn(name, key, value);
        }
      }
    });
  }, []);

  React.useEffect(function () {
    var onToggleTreeView = function () {
      setState(function (prev) { return $.extend({}, prev); });
    };
    var onSetNetworkSettings = function (_, settings) {
      if (!settings) {
        return;
      }
      win.confirm('Do you confirm the changes to the network settings?', function(sure) {
        if (sure) {
          setSettings(settings);
        }
      });
    };
    events.on('toggleTreeView', onToggleTreeView);
    events.on('setNetworkSettings', onSetNetworkSettings);
    return function () {
      events.off('toggleTreeView', onToggleTreeView);
      events.off('setNetworkSettings', onSetNetworkSettings);
    };
  }, []);

  var resetColumns = React.useCallback(function () {
    win.confirm('Do you confirm resetting the network table\'s columns?', function(sure) {
      if (sure) {
        storage.set('urlType', '');
        columns.reset();
        events.trigger('onColumnsChanged');
        setState(function (prev) { return $.extend({}, prev, { urlType: '', columns: columns.getAllColumns() }); });
      }
    });
  }, []);

  var onNetworkSettingsChange = React.useCallback(function (e) {
    var target = e.target;
    var name = target.getAttribute('data-name');
    if (!name || name === 'path') {
      return;
    }
    if (name === 'viewOwn') {
      dataCenter.setOnlyViewOwnData(target.checked);
      setState(function (prev) { return $.extend({}, prev); });
      events.trigger('filterChanged');
      return;
    }
    if (name === 'treeView') {
      events.trigger('switchTreeView');
      return;
    }
    if (name === 'viewAllInNewWindow') {
      storage.set('viewAllInNewWindow', target.checked ? '1' : '');
      return setState(function (prev) { return $.extend({}, prev); });
    }
    if (name === 'disabledHNR') {
      storage.set('disabledHNR', target.checked ? '' : '1');
      return setState(function (prev) { return $.extend({}, prev); });
    }
    setState(function (prev) {
      var settings = $.extend({}, prev);
      var filterTextChanged;
      var columnsChanged;
      switch (name) {
      case 'filter':
        settings.disabledFilterText = !target.checked;
        filterTextChanged = true;
        break;
      case 'excludeFilter':
        settings.disabledExcludeText = !target.checked;
        filterTextChanged = true;
        break;
      case 'filterText':
        filterTextChanged = true;
        settings.filterText = target.value;
        break;
      case 'excludeText':
        filterTextChanged = true;
        settings.excludeText = target.value;
        break;
      case 'networkColumns':
        columnsChanged = true;
        break;
      default:
        columns.setSelected(name, target.checked);
        columnsChanged = true;
      }
      if (filterTextChanged) {
        dataCenter.setFilterText(settings);
        events.trigger('filterChanged');
      } else if (columnsChanged) {
        events.trigger('onColumnsChanged');
      }
      return settings;
    });
  }, []);

  var onFilterKeyDown = React.useCallback(function (e) {
    if ((e.ctrlKey || e.metaKey) && e.keyCode == 88) {
      e.stopPropagation();
    }
    util.handleTab(e);
  }, []);

  var onRowsChange = React.useCallback(function (e) {
    NetworkModal.setMaxRows(e.target.value);
  }, []);

  var showDialog = React.useCallback(function () {
    var settings = getNetworkSettings();
    setState(function (prev) { return $.extend({}, prev, settings); });
    networkSettingsDialogRef.current.show();
  }, []);

  var hideDialog = React.useCallback(function () {
    networkSettingsDialogRef.current.hide();
  }, []);

  var editCustomCol = React.useCallback(function (e) {
    e.preventDefault();
    editCustomColumnRef.current.show();
    var name = e.target.getAttribute('data-name');
    var lname = name.toLowerCase();
    setState(function (prev) {
      return $.extend({}, prev, {
        name: name,
        value: dataCenter[lname],
        key: dataCenter[lname + 'Key'] || '',
        nameChanged: false
      });
    });
    setTimeout(function () {
      var input = newColumnNameRef.current;
      if (input) {
        input.select();
        input.focus();
      }
    }, 360);
  }, []);

  var onNameChange = React.useCallback(function (e) {
    var value = e.target.value;
    setState(function (prev) {
      return $.extend({}, prev, { value: value.trim(), nameChanged: true });
    });
  }, []);

  var onKeyChange = React.useCallback(function (e) {
    var value = e.target.value;
    setState(function (prev) {
      return $.extend({}, prev, { key: value.replace(/\s+/, ''), nameChanged: true });
    });
  }, []);

  var changeName = React.useCallback(function () {
    var s = stateRef.current;
    setCustomColumn(s.name, s.key, s.value);
  }, []);

  var importSettings = React.useCallback(function () {
    events.trigger('showImportDialog', 'networkSettings');
  }, []);

  var getSettings = React.useCallback(function () {
    var s = stateRef.current;
    var cols = [];
    s.columns.forEach(function(col) {
      if (col.selected) {
        cols.push(col.name);
      }
    });
    return {
      type: 'setNetworkSettings',
      disabledExcludeText: s.disabledExcludeText,
      excludeText: s.excludeText,
      disabledFilterText: s.disabledFilterText,
      filterText: s.filterText,
      columns: cols,
      custom1: dataCenter.custom1 || 'Custom1',
      custom1Key: dataCenter.custom1Key,
      custom2: dataCenter.custom2 || 'Custom2',
      custom2Key: dataCenter.custom2Key,
      maxRows: NetworkModal.getMaxRows(),
      viewOwn: dataCenter.isOnlyViewOwnData(),
      viewAllInWindow: storage.get('viewAllInNewWindow') === '1',
      treeView: storage.get('isTreeView') === '1',
      disabledHNR: storage.get('disabledHNR') === '1'
    };
  }, []);

  var exportSettings = React.useCallback(function () {
    events.trigger('showExportDialog', ['networkSettings', getSettings()]);
  }, []);

  var onUrlType = React.useCallback(function (e) {
    var urlType = e.target.value;
    storage.set('urlType', urlType);
    setState(function (prev) { return $.extend({}, prev, { urlType: urlType }); });
  }, []);

  React.useImperativeHandle(ref, function () {
    return {
      showDialog: showDialog,
      hideDialog: hideDialog,
      getSettings: getSettings
    };
  }, []);

  var columnList = state.columns;
  var isTreeView = storage.get('isTreeView') === '1';
  var viewAllInNewWindow = storage.get('viewAllInNewWindow') === '1';

  return (
    <Dialog ref={networkSettingsDialogRef} wstyle="w-ns-dialog">
      <div onChange={onNetworkSettingsChange} className="modal-body">
        <CloseBtn />
        <fieldset className="w-ns-filter">
          <legend>
            <label>
              <input
                checked={!state.disabledExcludeText}
                data-name="excludeFilter"
                type="checkbox"
                className="w-va-mdl"
              />
              <span className="w-va-mdl">Exclude Filter</span>
            </label>
            <HelpIcon docsUrl="gui/network.html#settings" />
          </legend>
          <textarea
            disabled={state.disabledExcludeText}
            onKeyDown={onFilterKeyDown}
            value={state.excludeText}
            data-name="excludeText"
            placeholder="Type filter text"
            style={!state.disabledExcludeText && NOT_EMPTY_RE.test(state.excludeText) ? NOT_EMPTY_STYLE : undefined}
            maxLength={dataCenter.MAX_EXCLUDE_LEN}
          />
        </fieldset>
        <fieldset className="w-ns-filter">
          <legend>
            <label>
              <input
                checked={!state.disabledFilterText}
                data-name="filter"
                type="checkbox"
                className="w-va-mdl"
              />
              <span className="w-va-mdl">Include Filter</span>
            </label>
            <HelpIcon docsUrl="gui/network.html#settings" />
          </legend>
          <textarea
            disabled={state.disabledFilterText}
            onKeyDown={onFilterKeyDown}
            value={state.filterText}
            data-name="filterText"
            placeholder="Type filter text"
            style={!state.disabledFilterText && NOT_EMPTY_RE.test(state.filterText) ? NOT_EMPTY_STYLE : undefined}
            maxLength={dataCenter.MAX_INCLUDE_LEN}
          />
        </fieldset>
        <fieldset className="w-ns-columns">
          <legend>
            <label>Network Columns</label>
            <label onClick={resetColumns} className="btn btn-secondary">
              Reset
            </label>
          </legend>
          {columnList.map(function (col) {
            if (col.isPlugin) {
              return;
            }
            var name = col.name;
            var canEdit1 = name === 'custom1';
            var canEdit = canEdit1 || name === 'custom2';
            var title;
            if (canEdit) {
              title = canEdit1 ? dataCenter.custom1 : dataCenter.custom2;
            } else {
              title = col.title;
            }
            return (
              <label
                {...state.dragger}
                data-name={name}
                draggable={true}
                key={name}
              >
                <input
                  disabled={col.locked}
                  checked={!!col.selected || !!col.locked}
                  data-name={name}
                  type="checkbox"
                />
                {canEdit ? (
                  <span title={title} className="w-network-custom-col">
                    {title}
                  </span>
                ) : (
                  title
                )}
                {
                  name === 'path' ?
                    <select
                      className="w-query-select"
                      value={state.urlType || ''}
                      onChange={onUrlType}
                    >
                      <option value="">+Query</option>
                      <option value="-">-Query</option>
                    </select> : null
                }
                {canEdit ? (
                  <Icon
                    name="edit"
                    onClick={editCustomCol}
                    data-name={col.title}
                    title={'Edit ' + col.title}
                  />
                ) : undefined}
              </label>
            );
          })}
        </fieldset>

        <label className="w-ns-own">
          Maximum Rows:
          <select
            className="form-control"
            onChange={onRowsChange}
            value={NetworkModal.getMaxRows()}
          >
            <option value="500">500</option>
            <option value="1000">1000</option>
            <option value="1500">1500</option>
            <option value="2000">2000</option>
            <option value="2500">2500</option>
            <option value="3000">3000</option>
          </select>
        </label>
        <label className="w-ns-own">
          <input
            checked={dataCenter.isOnlyViewOwnData()}
            data-name="viewOwn"
            type="checkbox"
          />
          Viewing only your computer's network requests (IP: {dataCenter.clientIp})
        </label>
        <label className="w-ns-own">
          <input checked={viewAllInNewWindow} data-name="viewAllInNewWindow" type="checkbox" />
          ViewAll in new window
        </label>
        <label className="w-ns-own">
          <input checked={isTreeView} data-name="treeView" type="checkbox" />
          <Icon name="tree-conifer" />
          Show Tree View (Ctrl[Command] + B)
        </label>
        {isTreeView ? (
          <label style={{marginLeft: 20}} className="w-ns-own">
            <input
              checked={storage.get('disabledHNR') !== '1'}
              data-name="disabledHNR"
              type="checkbox"
            />
            Highlight new requests
          </label>
        ) : null}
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
          onClick={importSettings}
        >
          Import
        </button>
        <button
          type="button"
          className="btn btn-info"
          onClick={exportSettings}
        >
          Export
        </button>
      </div>
      <Dialog ref={editCustomColumnRef} wstyle="w-ns-edit">
        <div onChange={onNetworkSettingsChange} className="modal-body">
          <CloseBtn />
          <label>
            <span>Column Name:</span>
            <input
              onChange={onNameChange}
              ref={newColumnNameRef}
              value={state.value}
              className="form-control"
              maxLength="16"
              placeholder="Enter custom column name"
            />
          </label>
          <label>
            <span>Data Key:</span>
            <input
              onChange={onKeyChange}
              value={state.key}
              className="form-control"
              maxLength="72"
              placeholder={DATA_KEY_TIPS}
            />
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
          <button
            disabled={!state.nameChanged}
            onClick={changeName}
            type="button"
            className="btn btn-primary"
          >
            Confirm
          </button>
        </div>
      </Dialog>
    </Dialog>
  );
});

module.exports = Settings;
