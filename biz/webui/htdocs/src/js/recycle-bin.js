var React = require('react');
var $ = require('jquery');
var Dialog = require('./dialog');
var dataCenter = require('./data-center');
var util = require('./util');
var message = require('./message');
var events = require('./events');
var win = require('./win');
var Icon = require('./icon');
var CloseBtn = require('./close-btn');

var TIMESTAMP_RE = /^(\d+)\.([\s\S]+)$/;

function decode(name) {
  try {
    return decodeURIComponent(name);
  } catch (e) {}
  return name;
}

var RecycleBinDialog = React.forwardRef(function RecycleBinDialog(props, ref) {
  var _React$useState = React.useState({}),
      state = _React$useState[0],
      setState = _React$useState[1];

  var recycleBinDialogRef = React.useRef(null);
  var recycleBinBodyRef = React.useRef(null);
  var stateRef = React.useRef(state);
  stateRef.current = state;

  function show(options, quiet) {
    if (options.list) {
      options.list = options.list
        .map(function (name) {
          if (!TIMESTAMP_RE.test(name)) {
            return;
          }
          return {
            filename: decode(RegExp.$2),
            date: util.toLocaleString(new Date(parseInt(RegExp.$1, 10))),
            name: name
          };
        })
        .filter(util.noop);
    }
    setState(function (s) {
      return Object.assign({}, s, options);
    });
    if (!quiet) {
      setTimeout(function () {
        recycleBinDialogRef.current && recycleBinDialogRef.current.show();
      }, 0);
    }
  }

  function hide() {
    recycleBinDialogRef.current && recycleBinDialogRef.current.hide();
  }

  function isVisible() {
    return $(recycleBinBodyRef.current).is(':visible');
  }

  React.useImperativeHandle(ref, function () {
    return { show: show, hide: hide, isVisible: isVisible };
  });

  React.useEffect(function () {
    function onRulesRecycleList(_, data) {
      if (stateRef.current.name === 'Rules') {
        show(data, true);
      }
    }
    function onValuesRecycleList(_, data) {
      if (stateRef.current.name === 'Values') {
        show(data, true);
      }
    }
    events.on('rulesRecycleList', onRulesRecycleList);
    events.on('valuesRecycleList', onValuesRecycleList);
    return function () {
      events.off('rulesRecycleList', onRulesRecycleList);
      events.off('valuesRecycleList', onValuesRecycleList);
    };
  }, []);

  function checkFile(data, xhr) {
    if (!data) {
      util.showSystemError(xhr);
      return;
    }
    if (data.ec === 3) {
      message.error('File not found');
      dataCenter[stateRef.current.name.toLowerCase()].recycleList(function (
        result,
        xhr
      ) {
        if (!result) {
          util.showSystemError(xhr);
          return;
        }
        show(result);
      });
      return;
    }
    return true;
  }

  function view(e) {
    var name = e.target.getAttribute('data-name');
    dataCenter[stateRef.current.name.toLowerCase()].recycleView(
      { name: name },
      function (data, xhr) {
        if (!checkFile(data, xhr)) {
          return;
        }
        if (!data.data) {
          return message.info('Empty content');
        }
        util.openEditor(data.data);
      }
    );
  }

  function recover(item) {
    dataCenter[stateRef.current.name.toLowerCase()].recycleView(
      { name: item.name },
      function (data, xhr) {
        if (!checkFile(data, xhr)) {
          return;
        }
        item.data = data.data;
        events.trigger('recover' + stateRef.current.name, item);
      }
    );
  }

  function remove(e) {
    var name = e.target.getAttribute('data-name');
    var origName = decode(name.substring(name.indexOf('.') + 1));
    win.confirm(
      'Do you confirm the deletion of \'' + origName + '\' completely?',
      function (sure) {
        if (sure) {
          dataCenter[stateRef.current.name.toLowerCase()].recycleRemove(
            { name: name },
            function (data, xhr) {
              if (!data) {
                util.showSystemError(xhr);
                return;
              }
              show(data);
            }
          );
        }
      }
    );
  }

  var list = state.list || [];
  return (
    <Dialog ref={recycleBinDialogRef} wstyle="w-files-dialog">
      <div className="modal-header">
        <h4>{state.name} Trash</h4>
        <CloseBtn />
      </div>
      <div className="modal-body" ref={recycleBinBodyRef}>
        <table className="table">
          <thead>
            <th className="w-files-order">#</th>
            <th className="w-files-date">Date</th>
            <th className="w-files-path">Filename</th>
            <th className="w-files-operation">Operation</th>
          </thead>
          <tbody className="w-hover-body">
            {list.length ? (
              list.map(function (item, i) {
                return (
                  <tr key={item.name}>
                    <th className="w-files-order">{i + 1}</th>
                    <td className="w-files-date">{item.date}</td>
                    <td className="w-files-path" title={item.filename}>
                      {util.isGroup(item.filename) ? <Icon name="triangle-right" className="w-list-group-icon" /> : null}
                      {item.filename}
                    </td>
                    <td className="w-files-operation">
                      <a data-name={item.name} onClick={view}>
                        View
                      </a>
                      <a
                        onClick={function () {
                          recover(item);
                        }}
                      >
                        Restore
                      </a>
                      <a data-name={item.name} onClick={remove}>
                        Delete
                      </a>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="4" style={{ textAlign: 'center' }}>
                  Empty
                </td>
              </tr>
            )}
          </tbody>
        </table>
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

var RecycleBinDialogWrap = React.memo(React.forwardRef(function RecycleBinDialogWrap(props, ref) {
  var recycleBinDialogRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (options) {
        recycleBinDialogRef.current && recycleBinDialogRef.current.show(options);
      },
      hide: function () {
        recycleBinDialogRef.current && recycleBinDialogRef.current.hide();
      },
      isVisible: function () {
        return recycleBinDialogRef.current && recycleBinDialogRef.current.isVisible();
      }
    };
  });

  return <RecycleBinDialog ref={recycleBinDialogRef} />;
}), function () {
  return true;
});

module.exports = RecycleBinDialogWrap;
