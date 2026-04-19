require('../css/kv.css');
var React = require('react');
var Dialog = require('./dialog');
var util = require('./util');
var events = require('./events');
var win = require('./win');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var KVDialog = React.forwardRef(function KVDialog(props, ref) {
  var dialogRef = React.useRef(null);
  var hideDialogRef = React.useRef(true);
  var isValuesRef = React.useRef(false);
  var _React$useState = React.useState({ list: [], history: [] }),
      state = _React$useState[0],
      setState = _React$useState[1];

  function hide() {
    dialogRef.current.hide();
    hideDialogRef.current = true;
  }

  function doExport() {
    var data = {};
    var list = [];
    state.list.forEach(function (item) {
      if (item.checked) {
        data[item.name] = item.value;
        list.push(item.name);
      }
    });
    data[''] = list;
    util.download(data, (isValuesRef.current ? 'values_' : 'rules_') + util.formatDate() + '.txt');
  }

  function confirm() {
    var data = {};
    var list = [];
    var hasConflict;
    state.list.forEach(function (item) {
      if (item.checked) {
        hasConflict = hasConflict || item.isConflict;
        data[item.name] = item.value;
        list.push(item.name);
      }
    });
    data[''] = list;
    var save = function() {
      hide();
      return events.trigger(isValuesRef.current ? 'uploadValues' : 'uploadRules', data);
    };
    if (!hasConflict) {
      return save();
    }
    win.confirm(
      'Content conflict detected. Overwrite existing content?',
      function (sure) {
        if (sure) {
          save();
        }
      }
    );
  }

  function checkAll(e) {
    var list = state.list;
    if (!list || !list.length) {
      return;
    }
    var checked = e.target.checked;
    list.forEach(function (item) {
      item.checked = checked;
    });
    setState({ list: list, history: state.history, modal: state.modal, selectedHistory: state.selectedHistory, hideDefaultOption: state.hideDefaultOption });
  }

  function checkItem(e, item) {
    item.checked = e.target.checked;
    setState({ list: state.list, history: state.history, modal: state.modal, selectedHistory: state.selectedHistory, hideDefaultOption: state.hideDefaultOption });
  }

  function selectHistory(e) {
    var onHistoryChange = props.onHistoryChange;
    onHistoryChange && onHistoryChange(e.target.value, isValuesRef.current);
  }

  function viewContent(e) {
    util.openEditor(e.target.title);
  }

  React.useImperativeHandle(ref, function () {
    return {
      show: function (data, rulesModal, valuesModal, isValues, selectedHistory) {
        isValuesRef.current = isValues;
        dialogRef.current.show();
        hideDialogRef.current = false;
        var history = [];
        var hideDefaultOption = data && data.hideDefaultOption;
        if (data && Array.isArray(data.list) && typeof data.data === 'object') {
          var count = 0;
          data.list.forEach(function(name) {
            if (name && count < 360 && typeof name === 'string' && name.length <= 256) {
              ++count;
              history.push(name);
            }
          });
          if (data.selected) {
            selectedHistory = history.indexOf(data.selected) === -1 ? '' : data.selected;
          }
          data = data.data;
        }
        var modal = isValues ? valuesModal : rulesModal;
        setState({
          hideDefaultOption: hideDefaultOption,
          selectedHistory: history.indexOf(selectedHistory) === -1 ? (hideDefaultOption ? history[0] : '') : selectedHistory,
          history: history,
          modal: modal,
          list: util.parseImportData(
            data || '',
            modal,
            isValues
          )
        });
      },
      hide: hide
    };
  }, []);

  var list = state.list || [];
  var history = state.history;
  var selectedHistory = state.selectedHistory || '';
  var len = list.length;
  var noData = !len;
  var checkedCount = 0;
  var modal = state.modal;
  var hideDefaultOption = state.hideDefaultOption;
  var checkedAll = !noData && list.every(function (item) {
    return item.checked;
  });
  var title = isValuesRef.current ? 'Values' : 'Rules';

  return (
    <Dialog ref={dialogRef} wstyle="w-kv-dialog">
      <div className="modal-header">
        <h4>Select {title}</h4>
        <CloseBtn onClick={hide} />
      </div>
      <div className="modal-body">
        {history.length ? <label>
          History:
          <select
            value={selectedHistory}
            onChange={selectHistory}
            className="form-control w-history-record-list"
          >
            {hideDefaultOption ? null : <option value="">
              Select history
            </option>}
            {
              history.map(function(item, i) {
                return (
                  <option key={i} value={item}>
                    {item}
                  </option>
                );
              })
            }
          </select>
        </label> : undefined}
        <table className="table">
          <thead>
            <th className="w-kv-box"><input type="checkbox" checked={checkedAll} onChange={checkAll} disabled={noData} /></th>
            <th className="w-kv-name">
              Name
            </th>
            <th className="w-kv-operation">Content</th>
          </thead>
          <tbody className="w-hover-body">
            {noData ? (
              <tr>
                <td colSpan="3" className="w-empty">
                  Empty
                </td>
              </tr>
            ) : (
              list.map(function (item, i) {
                var isGroup = util.isGroup(item.name);
                var value = typeof item.value === 'string' ? item.value : '';
                var exceed = value.length > 128;
                if (item.checked) {
                  ++checkedCount;
                }
                var curValue;
                var showConflict = item.isConflict && !isGroup;
                if (showConflict) {
                  var oldItem = modal && modal.get(item.name);
                  curValue = oldItem && oldItem.value;
                  if (curValue) {
                    curValue = '<<<<<<<<<<< <<<<<<<<<<< <<<<<<<<<<< OLD <<<<<<<<<<< <<<<<<<<<<< <<<<<<<<<<<\n\n' +
                    curValue + '\n\n=========== ========== ========== BOUNDARY ========== ========== ==========\n\n' +
                    value + '\n\n>>>>>>>>>>> >>>>>>>>>>> >>>>>>>>>>> NEW >>>>>>>>>>> >>>>>>>>>>> >>>>>>>>>>>';
                  }
                }

                return (
                  <tr
                    key={i}
                    className={item.isConflict ? 'w-kv-conflict' : undefined}
                  >
                    <th className="w-kv-box"><input type="checkbox" checked={item.checked} onChange={function(e) {
                      checkItem(e, item);
                    }} /></th>
                    <td title={item.name} className="w-kv-name">
                      {isGroup ? <Icon name="triangle-right" className="w-list-group-icon" /> : null}{item.name}
                      {showConflict ? <strong onClick={viewContent} title={curValue}>[Conflict]</strong> : null}
                    </td>
                    <td className="w-kv-operation">
                      <pre>
                        {exceed ? value.substring(0, 100) + '...' : value}
                      </pre>
                      {exceed ? <a title={value} onClick={viewContent}>
                          View all
                      </a> : null }
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="modal-footer">
        <label className="w-kv-check-all">
          <input type="checkbox" checked={checkedAll} onChange={checkAll} disabled={noData} />
          Select all
        </label>
        <button
          type="button"
          className="btn btn-secondary"
          data-bs-dismiss="modal"
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!checkedCount}
          onClick={doExport}
        >
          Export Selected
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!checkedCount}
          onClick={confirm}
        >
          Add To {title} {len ? ' (' + checkedCount + ' / ' + len + ')' : null}
        </button>
      </div>
    </Dialog>
  );
});

module.exports = KVDialog;
