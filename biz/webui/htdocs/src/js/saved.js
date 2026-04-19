var React = require('react');
var OrderTable = require('./order-table');
var dataCenter = require('./data-center');
var util = require('./util');
var events = require('./events');
var message = require('./message');
var win = require('./win');

var COLS = [
  { name: 'date', title: 'Date', width: 200 },
  { name: 'displayName', title: 'Filename (Count)' },
  { name: 'operation', title: 'Operation', width: 170 }
];

var descSorter = function(a, b) {
  var flag = b.time - a.time;
  if (flag === 0) {
    return 0;
  }
  return flag > 0 ? 1 : -1;
};

var Saved = React.memo(function Saved(props) {
  var orderTableRef = React.useRef(null);
  var loadTimerRef = React.useRef(null);
  var propsRef = React.useRef(props);
  propsRef.current = props;

  var _React$useState = React.useState({
        rows: [],
        loading: true
      }),
      state = _React$useState[0],
      setState = _React$useState[1];

  function loadSessions(item, callback) {
    item && dataCenter.getSavedSessions({
      filename: item.filename,
      time: item.time,
      count: item.count
    }, function (data, xhr) {
      if (!data) {
        return util.showSystemError(xhr);
      }
      if (!Array.isArray(data)) {
        return message.error('Error occurred when loading saved sessions');
      }
      callback(data);
    });
  }

  function loadDebounce() {
    clearTimeout(loadTimerRef.current);
    loadTimerRef.current = setTimeout(function() {
      loadData(true);
    }, 600);
  }

  function onImport(e) {
    var index = e.target.parentNode.getAttribute('data-index');
    // Need to use the latest state at call time
    loadSessions(stateRef.current.rows[index], function(sessions) {
      dataCenter.addNetworkList(sessions);
      message.success('Sessions imported successfully');
    });
  }

  function onExport(e) {
    var index = e.target.parentNode.getAttribute('data-index');
    var item = stateRef.current.rows[index];
    item && loadSessions(item, function(sessions) {
      events.trigger('exportSessions', [sessions, item.filename]);
    });
  }

  function onRemove(e) {
    var index = e.target.parentNode.getAttribute('data-index');
    var rows = stateRef.current.rows;
    var item = rows[index];
    item && win.confirm('Do you confirm the deletion of the saved sessions' +
      (item.filename ? ' \'' + item.filename + '\'' : '') + '?', function(sure) {
      if (!sure) {
        return;
      }
      dataCenter.removeSavedSessions(JSON.stringify({
        filename: item.filename,
        time: item.time,
        count: item.count
      }), function (data, xhr) {
        if (!data) {
          return util.showSystemError(xhr);
        }
        if (data.ec) {
          return message.error(data.em || 'Error occurred when removing saved sessions');
        }
        message.success('Saved sessions removed successfully');
        index = rows.indexOf(item);
        if (index !== -1) {
          rows.splice(index, 1);
        }
        setState({ rows: rows, loading: false });
        loadDebounce();
      });
    });
  }

  var stateRef = React.useRef(state);
  stateRef.current = state;

  function loadData(debounce) {
    dataCenter.getSavedListSafe(function(list) {
      var newRows = list.sort(descSorter).map(function(item, i) {
        var filename = item.filename || '';
        item.date = util.toLocaleString(new Date(item.time));
        item.key = filename + '_' + item.count + '_' + item.time;
        item.displayName = (filename ? filename + ' ' : '') + '(' + item.count + ')';
        item.operation = (<div className="w-order-table-operation" data-index={i}>
          <a onClick={onImport}>Import</a>
          <a onClick={onExport}>Export</a>
          <a onClick={onRemove} className="w-delete">Delete</a>
        </div>);
        return item;
      });
      setState({ rows: newRows, loading: false });
      if (debounce !== true && orderTableRef.current && orderTableRef.current.scrollToTop) {
        orderTableRef.current.scrollToTop();
      }
    });
  }

  React.useEffect(function () {
    loadData();
    events.on('savedSessionsChanged', loadData);
  }, []);

  return <OrderTable ref={orderTableRef} cols={COLS} rows={state.rows} hide={props.hide} loading={state.loading} />;
}, function(prevProps, nextProps) {
  var hide = util.getBool(prevProps.hide);
  if (hide != util.getBool(nextProps.hide)) {
    return false;
  }
  return hide;
});

module.exports = Saved;
