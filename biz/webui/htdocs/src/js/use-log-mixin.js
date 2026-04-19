var $ = require('jquery');
var React = require('react');
var util = require('./util');
var events = require('./events');
var win = require('./win');
var CopyBtn = require('./copy-btn');
var RecordBtn = require('./record-btn');

var MAX_COUNT = 360;
var PAGE_SIZE = 30;
var MAX_FILE_SIZE = 1024 * 1024 * 2;
var LOG_TEXT_KEY = window.Symbol ? window.Symbol('logText') : 'logText';

function useLogMixin(name, props, options) {
  options = options || {};
  var clearListFn = options.clearListFn || function() {};
  var pauseFn = options.pauseFn || function() {};
  var stopFn = options.stopFn || function() {};

  var _React$useState = React.useState({
    scrollToBottom: true,
    logs: [],
    level: ''
  }),
      state = _React$useState[0],
      setState = _React$useState[1];

  var containerRef = React.useRef(null);
  var contentRef = React.useRef(null);
  var keywordRef = React.useRef(null);
  var filterTimerRef = React.useRef(null);
  var scrollTimerRef = React.useRef(null);
  var importBtnRef = React.useRef(null);

  var scrollToBottom = state.scrollToBottom;
  var logs = state.logs;

  function isHide() {
    if (props.hide) {
      return true;
    }
    var btn = importBtnRef.current;
    return !btn || !btn.offsetWidth;
  }

  React.useEffect(function() {
    if (scrollToBottom && !util.getBool(props.hide)) {
      if (containerRef.current) {
        containerRef.current.scrollTop = 10000000;
      }
    }
  });

  function selectFile() {
    events.trigger('showImportDialog', name);
  }

  function changeLevel(option) {
    setState(function(prev) { return Object.assign({}, prev, { level: option.value }); });
  }

  function stopAutoRefresh() {
    if (util.scrollAtBottom(containerRef.current, contentRef.current)) {
      containerRef.current.scrollTop = containerRef.current.scrollTop - 10;
    }
  }

  function scrollTop() {
    containerRef.current.scrollTop = 0;
  }

  function autoRefresh() {
    containerRef.current.scrollTop = 10000000;
  }

  function handleScroll() {
    var atBottom = util.scrollAtBottom(containerRef.current, contentRef.current);
    clearTimeout(scrollTimerRef.current);
    if (logs && scrollToBottom) {
      scrollTimerRef.current = setTimeout(trimLogs, 2000);
    }
    setState(function(prev) { return Object.assign({}, prev, { scrollToBottom: atBottom }); });
  }

  function importData(importLogs) {
    importLogs = util.parseLogs(importLogs);
    importLogs && events.trigger('uploadLogs', { logs: importLogs });
  }

  function importFile(file) {
    if (!file || !/\.log$/i.test(file.name)) {
      return win.alert('Only .log files are supported');
    }
    if (file.size > MAX_FILE_SIZE) {
      return win.alert('Maximum file size: 2MB');
    }
    util.readFileAsText(file, importData);
  }

  function handleFilterChange(keyword) {
    keyword = keyword.trim();
    var keys = util.parseKeyword(keyword);
    keywordRef.current = keyword && keys;
    var filteredLogs = util.filterLogList(logs.slice(), keys);
    trimLogsWithLogs(filteredLogs);
    clearTimeout(filterTimerRef.current);
    filterTimerRef.current = setTimeout(function () {
      filterTimerRef.current = null;
      setState(function(prev) { return Object.assign({}, prev, { logs: filteredLogs }); });
    }, 500);
  }

  function exportLogs() {
    var exportLogsList = [];
    logs.forEach(function (log) {
      if (!log.hide) {
        exportLogsList.push({
          id: log.id,
          text: log.text,
          level: log.level,
          date: log.date
        });
      }
    });
    events.trigger('showExportDialog', [name, exportLogsList]);
  }

  function getLogText(text, log) {
    log = log && (log[LOG_TEXT_KEY] || log.text);
    return log ? text + '\n' + log : text;
  }

  function trimLogs() {
    var len = logs.length - MAX_COUNT;
    len > 9 && util.trimLogList(logs, len, keywordRef.current);
  }

  function trimLogsWithLogs(logList) {
    var len = logList.length - MAX_COUNT;
    len > 9 && util.trimLogList(logList, len, keywordRef.current);
  }

  function updateLogs(newLogs) {
    var len = logs.length;
    if (!newLogs.length || isHide() || len > MAX_COUNT) {
      return;
    }
    var pageSize = Math.max(PAGE_SIZE, Math.floor((MAX_COUNT - len) * 2 / 3));
    newLogs = newLogs.splice(0, pageSize);
    var filteredLogs = util.filterLogList(logs.concat(newLogs), keywordRef.current, true);
    var atBottom = util.scrollAtBottom(containerRef.current, contentRef.current);
    atBottom && trimLogsWithLogs(filteredLogs);
    setState(function(prev) { return Object.assign({}, prev, { logs: filteredLogs }); });
  }

  function handleImport(_, result) {
    if (isHide()) {
      return;
    }
    var newLogs = logs.concat(result.logs);
    trimLogsWithLogs(newLogs);
    setState(function(prev) { return Object.assign({}, prev, { logs: newLogs }); });
  }

  function renderCopy(text, log) {
    return <CopyBtn title="Copy log text" value={function() {
      return getLogText(text, log);
    }} />;
  }

  function renderActionBar(disabled) {
    return (<div className="w-textarea-bar">
      <RecordBtn onClick={handleAction} />
      <a ref={importBtnRef} onClick={selectFile} draggable="false">
        Import
      </a>
      <a
        className={disabled ? 'w-disabled' : ''}
        onClick={disabled ? undefined : exportLogs}
        draggable="false"
      >
        Export
      </a>
      <a
        className={'w-clear' + (disabled ? ' w-disabled' : '')}
        onClick={disabled ? undefined : clearLogs}
        draggable="false"
      >
        Clear
      </a>
    </div>);
  }

  function clearLogs() {
    clearListFn();
    setState(function(prev) { return Object.assign({}, prev, { logs: [] }); });
  }

  function handleAction(type) {
    if (type === 'top') {
      return scrollTop();
    }
    if (type === 'bottom') {
      return autoRefresh();
    }
    if (type === 'pause') {
      pauseFn();
      return;
    }
    var refresh = type === 'refresh';
    stopFn(!refresh);
    if (refresh) {
      return autoRefresh();
    }
  }

  return {
    state: state,
    setState: setState,
    containerRef: containerRef,
    contentRef: contentRef,
    handleScroll: handleScroll,
    changeLevel: changeLevel,
    handleFilterChange: handleFilterChange,
    handleAction: handleAction,
    handleImport: handleImport,
    updateLogs: updateLogs,
    importFile: importFile,
    renderCopy: renderCopy,
    renderActionBar: renderActionBar,
    clearLogs: clearLogs,
    autoRefresh: autoRefresh
  };
}

module.exports = {
  useLogMixin: useLogMixin,
  LOG_TEXT_KEY: LOG_TEXT_KEY
};
