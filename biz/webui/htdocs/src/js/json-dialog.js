var React = require('react');
var Dialog = require('./dialog');
var JSONView = require('./json-viewer');
var FilterInput = require('./filter-input');
var util = require('./util');
var FbBtn = require('./forward-back-btn');
var CloseBtn = require('./close-btn');

var KV_RE = /^(k|v):/;

var JSONDialog = React.forwardRef(function JSONDialog(_, ref) {
  var dialogRef = React.useRef(null);
  var filterInputRef = React.useRef(null);
  var keywordRef = React.useRef(null);
  var keywordObjRef = React.useRef(null);
  var notRef = React.useRef(false);
  var typeRef = React.useRef(0);
  var filterTimerRef = React.useRef(null);

  var _React$useState = React.useState({
    history: [],
    historyIndex: null,
    data: null,
    curData: null,
    keyPath: null
  }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var stateRef = React.useRef(state);
  stateRef.current = state;

  var filterJson = React.useCallback(function (data) {
    if (!keywordObjRef.current) {
      return;
    }
    var json = util.filterJsonText(data.str, keywordObjRef.current, typeRef.current);
    if (!json) {
      return;
    }
    return {
      json: json,
      str: JSON.stringify(json, null, '  ')
    };
  }, []);

  var focus = React.useCallback(function () {
    setTimeout(function() {
      filterInputRef.current && filterInputRef.current.focus();
    }, 600);
  }, []);

  var _show = React.useCallback(function (text, keyPath) {
    var s = stateRef.current;
    var data = s.data;
    var newKeyPath = Array.isArray(keyPath) ? keyPath : null;
    if (data && data.text === text) {
      focus();
      setState(function (prev) { return Object.assign({}, prev, { keyPath: newKeyPath }); });
      dialogRef.current.show();
      return;
    }
    var json = util.parseJSON(text);
    if (!json && !/[\r\n]/.test(text)) {
      if (!/\s/.test(text) && text.indexOf('&') !== -1) {
        json = util.parseQueryString(text, null, null, decodeURIComponent);
      } else if (text.indexOf(';') !== -1 || text.indexOf('=') !== -1) {
        json = util.parseQueryString(text, ';', null, decodeURIComponent);
      }
    }
    if (json) {
      data = {
        json: json,
        text: text,
        str: JSON.stringify(json, null, '  ')
      };
    } else {
      return util.parseRawJson(text);
    }
    setState(function (prev) {
      return Object.assign({}, prev, { curData: filterJson(data), data: data, keyPath: newKeyPath });
    });
    dialogRef.current.show();
    focus();
  }, []);

  var showHistory = React.useCallback(function (index) {
    setState(function (prev) {
      var item = prev.history[index];
      var newState = Object.assign({}, prev, { historyIndex: index });
      stateRef.current = newState;
      // defer _show to after state is set
      setTimeout(function () {
        _show(item[0], item[1] == null ? null : [item[1]]);
      }, 0);
      return newState;
    });
  }, []);

  var show = React.useCallback(function (text, keyPath) {
    if (!text) {
      return;
    }
    setState(function (prev) {
      var history = prev.history.slice();
      var historyIndex = prev.historyIndex;
      var len = history.length;
      if (historyIndex == null) {
        historyIndex = len - 1;
      }
      var last = historyIndex > -1 && history[historyIndex];
      var keyName = keyPath ? keyPath[0] : null;
      if (!last || last[0] !== text || last[1] !== keyName) {
        ++historyIndex;
        if (historyIndex !== len) {
          history.splice(historyIndex, len - historyIndex);
        }
        history.push([text, keyName]);
        var overLen = historyIndex - 35;
        if (overLen > 0) {
          history.splice(0, overLen);
          historyIndex -= overLen;
        }
      }
      var newState = Object.assign({}, prev, { history: history, historyIndex: historyIndex });
      stateRef.current = newState;
      return newState;
    });
    _show(text, keyPath);
  }, []);

  var onBack = React.useCallback(function () {
    var s = stateRef.current;
    if (s.historyIndex > 0) {
      showHistory(s.historyIndex - 1);
    }
  }, []);

  var onForward = React.useCallback(function () {
    var s = stateRef.current;
    var nextIndex = s.historyIndex + 1;
    if (nextIndex < s.history.length) {
      showHistory(nextIndex);
    }
  }, []);

  var onFilter = React.useCallback(function (keyword) {
    keyword = keyword.trim();
    typeRef.current = 0;
    var not = keyword[0] === '!';
    if (not) {
      keyword = keyword.substring(1).trim();
    }
    if (KV_RE.test(keyword)) {
      typeRef.current = RegExp.$1 === 'k' ? 1 : 2;
      keyword = keyword.substring(2);
    }
    clearTimeout(filterTimerRef.current);
    if (keywordRef.current !== keyword || notRef.current !== not) {
      keywordRef.current = keyword;
      notRef.current = not;
      if (typeRef.current && keyword[0] === '!') {
        not = true;
        keyword = keyword.substring(1).trim();
      }
      if (keyword) {
        keywordObjRef.current = {
          not: not,
          keyword: keyword.toLowerCase(),
          regexp: util.toRegExp(keyword)
        };
      } else {
        keywordObjRef.current = null;
      }
      if (!keywordObjRef.current) {
        setState(function (prev) { return Object.assign({}, prev, { curData: null }); });
        return;
      }
    }
    filterTimerRef.current = setTimeout(function() {
      var s = stateRef.current;
      var data = s.data;
      setState(function (prev) { return Object.assign({}, prev, { curData: data && filterJson(data) }); });
    }, 600);
  }, []);

  React.useImperativeHandle(ref, function () {
    return { show: show };
  }, []);

  var history = state.history;
  var historyIndex = state.historyIndex;

  return (
    <Dialog ref={dialogRef} wstyle="w-json-dialog">
      <div className="modal-body">
        <div className="w-json-dialog-header">
          <FbBtn
            disabledBack={historyIndex <= 0}
            disabledForward={historyIndex >= history.length - 1}
            onBack={onBack}
            onForward={onForward}
          />
          <CloseBtn />
        </div>
        <div
          className="v-box"
          style={{ width: 880, height: 560, marginTop: 10, background: keywordObjRef.current ? 'var(--b-filtered)' : undefined }}
        >
          <JSONView keyPath={state.keyPath} dialog data={state.curData || state.data} viewSource={true} />
        </div>
        <FilterInput ref={filterInputRef} onChange={onFilter} placeholder=" (as: xxx, k:xxx or v:xxx)" />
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

var JSONDialogWrap = React.memo(React.forwardRef(function JSONDialogWrap(_, ref) {
  var jsonDialogRef = React.useRef(null);

  React.useImperativeHandle(ref, function () {
    return {
      show: function (text, keyPath) {
        jsonDialogRef.current.show(text, keyPath);
      }
    };
  }, []);

  return <JSONDialog ref={jsonDialogRef} />;
}));

module.exports = JSONDialogWrap;
